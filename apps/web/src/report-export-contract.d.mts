export type ReportExportStatus = "QUEUED" | "PROCESSING" | "READY" | "FAILED" | "EXPIRED";
export type ReportExportJob = {
  exportId: string;
  reportId: string;
  status: ReportExportStatus;
  createdAt: string;
  expiresAt: string;
  rowCount: number;
  downloadPath?: string;
  failureCode?: string;
};
export function validateReportExportJob(value: unknown, expected?: {
  exportId?: string;
  reportId?: string;
}): Readonly<ReportExportJob>;
