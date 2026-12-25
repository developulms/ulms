import {
  AdmissionDecisionInput,
  AdmissionApplicationLifecycleInput,
  AdmissionApplicationWithdrawalInput,
  CreateAdmissionsIntakeInput,
  IntakeLifecycleInput,
  SubmitAdmissionApplicationInput
} from "./admissions.types";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const CODE = /^[A-Z0-9][A-Z0-9_-]{1,31}$/;
const QUALIFICATION = /^[A-Z0-9][A-Z0-9._-]{1,31}$/;
const EMAIL = /^[^\s@]{1,128}@[^\s@]{1,190}\.[^\s@]{2,63}$/;
const DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

function strictInput<T extends object>(value: unknown, allowed: readonly string[], required: readonly string[], label: string): T {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(label + " must be a plain object.");
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new Error(label + " must be a plain object.");
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowed.includes(key)) throw new Error(label + " contains unsupported fields.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new Error(label + " cannot contain accessors or hidden properties.");
      snapshot[key] = descriptor.value;
    }
    for (const key of required) if (!Object.prototype.hasOwnProperty.call(snapshot, key)) throw new Error(label + "." + key + " is required.");
    return snapshot as T;
  } catch (error) {
    if (error instanceof Error && !/reflection trap|proxy trap/i.test(error.message)) throw error;
    throw new Error(label + " must be safely readable.");
  }
}
function strictCodes(value: unknown): string[] {
  if (!Array.isArray(value)) throw new Error("Accepted qualification codes must be a dense array.");
  try {
    const length = Object.getOwnPropertyDescriptor(value, "length");
    if (!length || !("value" in length) || !Number.isSafeInteger(length.value) || length.value < 1 || length.value > 30) throw new Error("Provide 1–30 unique, valid accepted qualification codes.");
    const keys = Reflect.ownKeys(value).filter(key => key !== "length");
    if (keys.length !== length.value || keys.some(key => typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key))) throw new Error("Accepted qualification codes must be a dense array without extra properties.");
    const result: string[] = [];
    for (let index = 0; index < length.value; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true || typeof descriptor.value !== "string") throw new Error("Accepted qualification codes must contain only enumerable string values.");
      result.push(descriptor.value);
    }
    return result;
  } catch (error) {
    if (error instanceof Error && !/reflection trap|proxy trap/i.test(error.message)) throw error;
    throw new Error("Accepted qualification codes must be safely readable.");
  }
}


export function validateCreateAdmissionsIntake(input: CreateAdmissionsIntakeInput): void {
  const value = strictInput<CreateAdmissionsIntakeInput>(input, ["programId","code","name","opensAt","closesAt","minimumQualificationScore","acceptedQualificationCodes"], ["programId","code","name","opensAt","closesAt","minimumQualificationScore","acceptedQualificationCodes"], "Admissions intake");
  const codes = strictCodes(value.acceptedQualificationCodes);
  if (!IDENTIFIER.test(value.programId)) throw new Error("A valid active academic programme identifier is required.");
  if (typeof value.code !== "string" || !CODE.test(value.code)) throw new Error("Intake code must be 2–32 uppercase letters, digits, underscores or hyphens.");
  if (typeof value.name !== "string" || value.name.trim().length < 3 || value.name.trim().length > 160) throw new Error("Intake name must contain 3–160 characters.");
  if (typeof value.opensAt !== "string" || !DATE.test(value.opensAt) || !Number.isFinite(Date.parse(value.opensAt))) throw new Error("A valid UTC intake opening timestamp is required.");
  if (typeof value.closesAt !== "string" || !DATE.test(value.closesAt) || !Number.isFinite(Date.parse(value.closesAt)) || Date.parse(value.closesAt) <= Date.parse(value.opensAt)) throw new Error("The intake closing timestamp must be after its opening timestamp.");
  if (typeof value.minimumQualificationScore !== "number" || !Number.isFinite(value.minimumQualificationScore) || value.minimumQualificationScore < 0 || value.minimumQualificationScore > 100) throw new Error("Minimum qualification score must be from 0 to 100.");
  if (codes.some(code => !QUALIFICATION.test(code)) || new Set(codes).size !== codes.length) throw new Error("Provide 1–30 unique, valid accepted qualification codes.");
}

export function validateIntakeLifecycle(input: IntakeLifecycleInput): void {
  const value = strictInput<IntakeLifecycleInput>(input, ["expectedUpdatedAt"], ["expectedUpdatedAt"], "Intake lifecycle input");
  if (typeof value.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(value.expectedUpdatedAt)) || new Date(value.expectedUpdatedAt).toISOString() !== value.expectedUpdatedAt) throw new Error("The current intake update timestamp is required.");
}

export function validateSubmitAdmissionApplication(input: SubmitAdmissionApplicationInput): void {
  const value = strictInput<SubmitAdmissionApplicationInput>(input, ["intakeId","applicantName","contactEmail","qualificationCode","qualificationScore","applicantSubjectId"], ["intakeId","applicantName","contactEmail","qualificationCode","qualificationScore"], "Admission application");
  if (!IDENTIFIER.test(value.intakeId)) throw new Error("A valid admissions intake identifier is required.");
  if (typeof value.applicantName !== "string" || value.applicantName.trim().length < 2 || value.applicantName.trim().length > 120) throw new Error("Applicant name must contain 2–120 characters.");
  if (typeof value.contactEmail !== "string" || value.contactEmail.trim().length > 255 || !EMAIL.test(value.contactEmail.trim())) throw new Error("A valid contact email address is required.");
  if (typeof value.qualificationCode !== "string" || !QUALIFICATION.test(value.qualificationCode)) throw new Error("A valid prior qualification code is required.");
  if (typeof value.qualificationScore !== "number" || !Number.isFinite(value.qualificationScore) || value.qualificationScore < 0 || value.qualificationScore > 100) throw new Error("Qualification score must be from 0 to 100.");
}

export function validateApplicationLifecycle(input: AdmissionApplicationLifecycleInput): void {
  const value = strictInput<AdmissionApplicationLifecycleInput>(input, ["expectedUpdatedAt","reason"], ["expectedUpdatedAt"], "Application lifecycle input");
  if (typeof value.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(value.expectedUpdatedAt)) || new Date(value.expectedUpdatedAt).toISOString() !== value.expectedUpdatedAt) throw new Error("The current application update timestamp is required.");
  if (value.reason !== undefined && (typeof value.reason !== "string" || value.reason.trim().length < 5 || value.reason.trim().length > 500)) throw new Error("The reason must contain 5–500 characters.");
}

export function validateApplicationWithdrawal(input: AdmissionApplicationWithdrawalInput): void {
  const value = strictInput<AdmissionApplicationWithdrawalInput>(input, ["expectedUpdatedAt","reason"], ["expectedUpdatedAt","reason"], "Application withdrawal");
  validateApplicationLifecycle({ expectedUpdatedAt: value.expectedUpdatedAt });
  if (typeof value.reason !== "string" || value.reason.trim().length < 5 || value.reason.trim().length > 500) throw new Error("A withdrawal reason of 5–500 characters is required.");
}

export function validateAdmissionDecision(input: AdmissionDecisionInput): void {
  const value = strictInput<AdmissionDecisionInput>(input, ["expectedUpdatedAt","reason","decision"], ["expectedUpdatedAt","reason","decision"], "Admission decision");
  validateApplicationLifecycle({ expectedUpdatedAt: value.expectedUpdatedAt });
  if (value.decision !== "accepted" && value.decision !== "rejected") throw new Error("A supported admission decision is required.");
  if (typeof value.reason !== "string" || value.reason.trim().length < 5 || value.reason.trim().length > 500) throw new Error("A decision reason of 5–500 characters is required.");
}
