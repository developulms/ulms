export type OfflineDataCategory = "published-course-material" | "public-notice";
export type OfflineIdentity = { tenantId: string; subjectId: string };
export type OfflineDataRecord<T extends Record<string, unknown> = Record<string, unknown>> = {
  category: OfflineDataCategory; key: string; payload: T; createdAt: number; expiresAt: number;
};
export type OfflineDataStore = {
  put<T extends Record<string, unknown>>(category: OfflineDataCategory, key: string, payload: T, ttlMs?: number): Promise<{category:OfflineDataCategory;key:string;createdAt:number;expiresAt:number}>;
  get<T extends Record<string, unknown>>(category: OfflineDataCategory, key: string): Promise<OfflineDataRecord<T> | null>;
  list<T extends Record<string, unknown>>(category: OfflineDataCategory): Promise<OfflineDataRecord<T>[]>;
  remove(category: OfflineDataCategory, key: string): Promise<void>;
  clear(category?: OfflineDataCategory): Promise<number>;
  close(): Promise<void>;
};
export function createOfflineDataStore(identity: OfflineIdentity, options?: { indexedDB?: IDBFactory; now?: () => number }): OfflineDataStore;
export const offlineDataPolicy: Readonly<{categories: readonly OfflineDataCategory[];maxRecordBytes:number;maxTtlMs:number}>;
