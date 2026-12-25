import { DEFAULT_TTL_MS, normalizeOfflineTtl, offlineRecordKey, serializeOfflineValue, snapshotOfflineScope, validateOfflineStoreName, validateOfflineRecordId, isOfflineRecordExpired, type OfflineScope, type OfflineStoreName } from "./offline-store-policy.mjs";

type StoredRecord = {
  key: string; tenantId: string; subjectId: string; storeName: OfflineStoreName;
  recordId: string; valueJson: string; updatedAt: number; expiresAt: number;
};
export type OfflineRecord = { recordId: string; value: unknown; updatedAt: number; expiresAt: number };
const DATABASE_NAME = "ulms-offline-data";
const DATABASE_VERSION = 1;
const OBJECT_STORE = "records";

export class OfflineRecordStore {
  constructor(private readonly factory: IDBFactory, private readonly now: () => number = Date.now) {}

  async put(scope: OfflineScope, storeName: OfflineStoreName, recordId: string, value: unknown, ttlMs = DEFAULT_TTL_MS): Promise<void> {
    const safeScope = this.assertInput(scope, storeName, recordId);
    const ttl = normalizeOfflineTtl(ttlMs);
    const valueJson = serializeOfflineValue(value);
    const now = this.now();
    const record: StoredRecord = {
      key: offlineRecordKey(safeScope, storeName, recordId), tenantId: safeScope.tenantId,
      subjectId: safeScope.subjectId, storeName, recordId, valueJson, updatedAt: now, expiresAt: now + ttl
    };
    const db = await this.open();
    try { await this.writeTransaction(db, store => store.put(record)); }
    finally { db.close(); }
  }

  async get(scope: OfflineScope, storeName: OfflineStoreName, recordId: string): Promise<OfflineRecord | null> {
    const safeScope = this.assertInput(scope, storeName, recordId);
    const db = await this.open();
    try {
      const row = await this.readTransaction<StoredRecord | undefined>(db, store => store.get(offlineRecordKey(safeScope, storeName, recordId)));
      if (!row || row.tenantId !== safeScope.tenantId || row.subjectId !== safeScope.subjectId || row.storeName !== storeName) return null;
      if (isOfflineRecordExpired(row.expiresAt, this.now())) {
        await this.writeTransaction(db, store => store.delete(row.key));
        return null;
      }
      return { recordId: row.recordId, value: JSON.parse(row.valueJson) as unknown, updatedAt: row.updatedAt, expiresAt: row.expiresAt };
    } finally { db.close(); }
  }

  async list(scope: OfflineScope, storeName: OfflineStoreName): Promise<OfflineRecord[]> {
    const safeScope = snapshotOfflineScope(scope);
    if (!validateOfflineStoreName(storeName)) throw new TypeError("A valid tenant, subject and approved offline store are required.");
    await this.purgeExpired(safeScope);
    const db = await this.open();
    try {
      const rows = await this.readTransaction<StoredRecord[]>(db, store => store.index("scope-store").getAll([safeScope.tenantId, safeScope.subjectId, storeName]));
      const now = this.now();
      return rows.filter(row => row.tenantId === safeScope.tenantId && row.subjectId === safeScope.subjectId &&
        row.storeName === storeName && row.expiresAt > now)
        .map(row => ({ recordId: row.recordId, value: JSON.parse(row.valueJson) as unknown, updatedAt: row.updatedAt, expiresAt: row.expiresAt }));
    } finally { db.close(); }
  }


  async purgeExpired(scope: OfflineScope): Promise<number> {
    const safeScope = snapshotOfflineScope(scope);
    const now = this.now();
    const db = await this.open();
    try {
      return await new Promise<number>((resolve, reject) => {
        const tx = db.transaction(OBJECT_STORE, "readwrite");
        const index = tx.objectStore(OBJECT_STORE).index("scope");
        const request = index.openCursor([safeScope.tenantId, safeScope.subjectId]);
        let deleted = 0;
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          const row = cursor.value as StoredRecord;
          if (row.tenantId === safeScope.tenantId && row.subjectId === safeScope.subjectId &&
              isOfflineRecordExpired(row.expiresAt, now)) {
            cursor.delete();
            deleted += 1;
          }
          cursor.continue();
        };
        request.onerror = () => reject(request.error ?? new Error("Offline expiry scan failed."));
        tx.oncomplete = () => resolve(deleted);
        tx.onerror = () => reject(tx.error ?? new Error("Offline expiry cleanup failed."));
        tx.onabort = () => reject(tx.error ?? new Error("Offline expiry cleanup was aborted."));
      });
    } finally { db.close(); }
  }

  async delete(scope: OfflineScope, storeName: OfflineStoreName, recordId: string): Promise<void> {
    const safeScope = this.assertInput(scope, storeName, recordId);
    const db = await this.open();
    try { await this.writeTransaction(db, store => store.delete(offlineRecordKey(safeScope, storeName, recordId))); }
    finally { db.close(); }
  }

  async clearScope(scope: OfflineScope): Promise<void> {
    const safeScope = snapshotOfflineScope(scope);
    const db = await this.open();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(OBJECT_STORE, "readwrite");
        const cursorRequest = tx.objectStore(OBJECT_STORE).index("scope").openCursor([safeScope.tenantId, safeScope.subjectId]);
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) return;
          cursor.delete(); cursor.continue();
        };
        cursorRequest.onerror = () => reject(cursorRequest.error ?? new Error("Unable to clear the offline scope."));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("Offline scope clear failed."));
        tx.onabort = () => reject(tx.error ?? new Error("Offline scope clear was aborted."));
      });
    } finally { db.close(); }
  }

  private assertInput(scope: OfflineScope, storeName: OfflineStoreName, recordId: string) {
    const safeScope = snapshotOfflineScope(scope);
    if (!validateOfflineStoreName(storeName) || !validateOfflineRecordId(recordId)) {
      throw new TypeError("A valid tenant, subject, approved offline store and record identifier are required.");
    }
    return safeScope;
  }

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = this.factory.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        const records = db.objectStoreNames.contains(OBJECT_STORE)
          ? request.transaction!.objectStore(OBJECT_STORE)
          : db.createObjectStore(OBJECT_STORE, { keyPath: "key" });
        if (!records.indexNames.contains("scope")) records.createIndex("scope", ["tenantId", "subjectId"], { unique: false });
        if (!records.indexNames.contains("scope-store")) records.createIndex("scope-store", ["tenantId", "subjectId", "storeName"], { unique: false });
        if (!records.indexNames.contains("expires-at")) records.createIndex("expires-at", "expiresAt", { unique: false });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Unable to open the ULMS offline database."));
      request.onblocked = () => reject(new Error("ULMS offline database upgrade is blocked by another open tab."));
    });
  }

  private readTransaction<T>(db: IDBDatabase, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(OBJECT_STORE, "readonly");
      const request = operation(tx.objectStore(OBJECT_STORE));
      let result: T;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error ?? new Error("Offline record read failed."));
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? new Error("Offline record read transaction failed."));
      tx.onabort = () => reject(tx.error ?? new Error("Offline record read transaction aborted."));
    });
  }

  private writeTransaction(db: IDBDatabase, operation: (store: IDBObjectStore) => IDBRequest): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(OBJECT_STORE, "readwrite");
      operation(tx.objectStore(OBJECT_STORE));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Offline record write transaction failed."));
      tx.onabort = () => reject(tx.error ?? new Error("Offline record write transaction aborted."));
    });
  }
}
