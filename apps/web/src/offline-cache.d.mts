export type OfflineCollection = "course-content" | "course-outline" | "academic-calendar" | "library-metadata";
export type OfflineScope = Readonly<{ tenantId: string; subjectId: string; scopeKey: string }>;
export type OfflineCachePolicy = Readonly<{
  databaseName: string;
  version: number;
  approvedCollections: OfflineCollection[];
  maxRecordBytes: number;
  maxTtlMs: number;
  userAndTenantScoped: boolean;
}>;
export class OfflineCacheError extends Error {
  constructor(message: string);
}
export function createOfflineScope(tenantId: string, subjectId: string): OfflineScope;
export function openOfflineDatabase(factory?: IDBFactory): Promise<IDBDatabase>;
export function putOfflineRecord(
  scope: OfflineScope,
  collection: OfflineCollection,
  key: string,
  value: unknown,
  options?: { ttlMs?: number }
): Promise<{ stored: true; byteLength: number; expiresAt: number }>;
export function getOfflineRecord<T = unknown>(
  scope: OfflineScope,
  collection: OfflineCollection,
  key: string
): Promise<T | null>;
export function removeOfflineRecord(scope: OfflineScope, collection: OfflineCollection, key: string): Promise<void>;
export function clearOfflineScope(scope: OfflineScope): Promise<void>;
export function purgeExpiredOfflineRecords(): Promise<number>;
export function offlineCachePolicy(): OfflineCachePolicy;
