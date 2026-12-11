import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";

export type PlatformAdminStepUpFailure =
  | "MISSING_POLICY"
  | "MISSING_VERIFIED_CONTEXT"
  | "INVALID_VERIFIED_CONTEXT"
  | "ACR_MISMATCH"
  | "MFA_METHOD_REQUIRED"
  | "AUTHENTICATION_TIME_INVALID"
  | "STEP_UP_EXPIRED";

export type PlatformAdminStepUpDecision =
  | { readonly allowed: true; readonly reason: "VERIFIED" }
  | { readonly allowed: false; readonly reason: PlatformAdminStepUpFailure };

const MAX_STEP_UP_AGE_SECONDS = 900;
const MIN_STEP_UP_AGE_SECONDS = 60;
const MAX_AMR_METHODS = 20;
const ACCEPTED_AMR_METHODS = new Set(["mfa", "otp", "hwk"]);

function ownDataValue(value: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
    return undefined;
  }
  return descriptor.value;
}

function readVerifiedMethods(value: unknown): readonly string[] | null {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      value.length === 0 || value.length > MAX_AMR_METHODS) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) => typeof key !== "string")) return null;
  const methods: string[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        typeof descriptor.value !== "string" || descriptor.value.length === 0 ||
        descriptor.value.length > 64 || descriptor.value !== descriptor.value.trim()) return null;
    methods.push(descriptor.value.toLowerCase());
  }
  return methods;
}

/**
 * Evaluates only the signed OIDC step-up claims preserved on the trusted
 * authenticated principal. It deliberately does not read request headers,
 * request bodies, role names, or the legacy mfaVerified flag.
 */
export function evaluatePlatformAdminStepUp(input: {
  readonly principal: UlmsAuthenticatedPrincipal | undefined;
  readonly requiredAcr: string | undefined;
  readonly maxAgeSeconds: number | undefined;
  readonly now?: Date;
}): PlatformAdminStepUpDecision {
  const { principal, requiredAcr, maxAgeSeconds } = input;
  const now = input.now ?? new Date();

  if (typeof requiredAcr !== "string" || requiredAcr.length === 0 ||
      requiredAcr !== requiredAcr.trim() ||
      !Number.isInteger(maxAgeSeconds) ||
      (maxAgeSeconds as number) < MIN_STEP_UP_AGE_SECONDS ||
      (maxAgeSeconds as number) > MAX_STEP_UP_AGE_SECONDS) {
    return { allowed: false, reason: "MISSING_POLICY" };
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    return { allowed: false, reason: "AUTHENTICATION_TIME_INVALID" };
  }
  if (!principal || typeof principal !== "object") {
    return { allowed: false, reason: "MISSING_VERIFIED_CONTEXT" };
  }

  const context = ownDataValue(principal, "authenticationContext");
  if (!context || typeof context !== "object" || Array.isArray(context)) {
    return { allowed: false, reason: "MISSING_VERIFIED_CONTEXT" };
  }
  if (Object.getPrototypeOf(context) !== Object.prototype && Object.getPrototypeOf(context) !== null) {
    return { allowed: false, reason: "INVALID_VERIFIED_CONTEXT" };
  }
  const keys = Reflect.ownKeys(context);
  if (keys.some((key) => typeof key !== "string" || !["acr", "amr", "authTime"].includes(key))) {
    return { allowed: false, reason: "INVALID_VERIFIED_CONTEXT" };
  }
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(context, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      return { allowed: false, reason: "INVALID_VERIFIED_CONTEXT" };
    }
  }

  const acr = ownDataValue(context, "acr");
  const methods = readVerifiedMethods(ownDataValue(context, "amr"));
  const authTime = ownDataValue(context, "authTime");
  if (typeof acr !== "string" || acr.length === 0 || acr.length > 256 ||
      acr !== acr.trim() || methods === null ||
      typeof authTime !== "number" || !Number.isSafeInteger(authTime) || authTime < 0) {
    return { allowed: false, reason: "INVALID_VERIFIED_CONTEXT" };
  }
  if (acr !== requiredAcr) return { allowed: false, reason: "ACR_MISMATCH" };

  const strongMfa = methods.includes("mfa") ||
    (methods.includes("pwd") && methods.some((method) => ACCEPTED_AMR_METHODS.has(method)));
  if (!strongMfa) return { allowed: false, reason: "MFA_METHOD_REQUIRED" };

  const nowSeconds = Math.floor(now.getTime() / 1000);
  if (authTime > nowSeconds) {
    return { allowed: false, reason: "AUTHENTICATION_TIME_INVALID" };
  }
  if (nowSeconds - authTime > (maxAgeSeconds as number)) {
    return { allowed: false, reason: "STEP_UP_EXPIRED" };
  }
  return { allowed: true, reason: "VERIFIED" };
}
