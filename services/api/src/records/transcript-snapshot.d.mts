export interface TranscriptResultInput {
  sourceResultId: string;
  courseOfferingId: string;
  courseCode: string;
  courseTitle: string;
  attempt: number;
  credits: number;
  gradeCode: string;
  gradeLabel: string;
  finalizedAt: string;
}
export interface TranscriptSnapshotInput {
  studentId: string;
  transcriptRevision: number;
  issuedAt: string;
  records: TranscriptResultInput[];
}
export interface TranscriptSnapshot {
  schemaVersion: 1;
  tenantId: string;
  studentId: string;
  transcriptRevision: number;
  issuedAt: string;
  records: ReadonlyArray<Readonly<TranscriptResultInput>>;
  digestAlgorithm: "sha256";
  digest: string;
}
export function createTranscriptSnapshot(input: TranscriptSnapshotInput, trustedTenantId: string): Readonly<TranscriptSnapshot>;
export function verifyTranscriptSnapshot(snapshot: unknown): boolean;
