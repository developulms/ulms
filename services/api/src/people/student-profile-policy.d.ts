export type StudentLifecycleStatus = "prospective" | "active" | "suspended" | "withdrawn" | "graduated" | "alumni";
export type StudentProfileInput = {
  studentRecordId: string; institutionalId: string; givenName: string; familyName: string;
  preferredName?: string; status: StudentLifecycleStatus; effectiveAt: string; revision: number;
};
export type StudentProfile = Readonly<StudentProfileInput & { schemaVersion: 1 }>;
export function createStudentProfilePolicy(input: StudentProfileInput): StudentProfile;
