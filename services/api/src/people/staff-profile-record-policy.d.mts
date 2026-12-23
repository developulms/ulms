export interface StaffProfileCommand { staffId: string; displayName: string; preferredName: string | null; workEmail: string | null; workPhone: string | null; jobTitle: string | null; requestId: string; expectedVersion?: number; }
export declare function normalizeStaffProfileCommand(input: unknown, staffId: string): StaffProfileCommand;
