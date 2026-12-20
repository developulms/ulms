import { BadRequestException, Injectable } from "@nestjs/common";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformConfigurationRegistryService, PlatformConfigurationScope } from "./platform-configuration-registry.service";

export interface RegionalSettings {
  locale: string;
  timeZone: string;
  currency: string;
  academicYearStartMonth: number;
}

const SETTINGS_KEY = "regional.defaults";
const supportedCurrencies = new Set(
  (Intl as unknown as { supportedValuesOf?: (key: "currency") => string[] }).supportedValuesOf?.("currency") ?? []
);
const ALLOWED_KEYS = new Set(["locale", "timeZone", "currency", "academicYearStartMonth"]);

export function normalizeRegionalSettings(value: unknown): RegionalSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BadRequestException("Regional settings must be a JSON object.");
  }
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => !ALLOWED_KEYS.has(key)) ||
      [...ALLOWED_KEYS].some((key) => !Object.prototype.hasOwnProperty.call(input, key))) {
    throw new BadRequestException("Regional settings must contain exactly locale, timeZone, currency and academicYearStartMonth.");
  }
  if (typeof input.locale !== "string" || input.locale.length > 64) {
    throw new BadRequestException("A valid BCP 47 locale is required.");
  }
  let locale: string;
  try {
    const canonical = Intl.getCanonicalLocales(input.locale);
    if (canonical.length !== 1) throw new Error("invalid locale");
    locale = canonical[0];
  } catch {
    throw new BadRequestException("A valid BCP 47 locale is required.");
  }
  if (typeof input.timeZone !== "string" || input.timeZone.length > 100) {
    throw new BadRequestException("A valid IANA time zone is required.");
  }
  let timeZone: string;
  try {
    timeZone = new Intl.DateTimeFormat("en", { timeZone: input.timeZone }).resolvedOptions().timeZone;
  } catch {
    throw new BadRequestException("A valid IANA time zone is required.");
  }
  if (typeof input.currency !== "string" || !/^[A-Z]{3}$/.test(input.currency)) {
    throw new BadRequestException("Currency must be a three-letter ISO 4217 code.");
  }
  if (!supportedCurrencies.has(input.currency)) {
    throw new BadRequestException("Currency must be a supported ISO 4217 currency code.");
  }
  try {
    new Intl.NumberFormat(locale, { style: "currency", currency: input.currency }).format(0);
  } catch {
    throw new BadRequestException("Currency must be a supported ISO 4217 currency code.");
  }
  if (!Number.isInteger(input.academicYearStartMonth) ||
      (input.academicYearStartMonth as number) < 1 ||
      (input.academicYearStartMonth as number) > 12) {
    throw new BadRequestException("academicYearStartMonth must be an integer from 1 to 12.");
  }
  return {
    locale,
    timeZone,
    currency: input.currency,
    academicYearStartMonth: input.academicYearStartMonth as number
  };
}

@Injectable()
export class PlatformRegionalSettingsService {
  constructor(private readonly configurations: PlatformConfigurationRegistryService) {}

  async read(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    scope: PlatformConfigurationScope;
    tenantId: string | null;
  }): Promise<RegionalSettings | null> {
    const record = await this.configurations.readCurrent({
      principal: input.principal,
      requestId: input.requestId,
      scope: input.scope,
      tenantId: input.tenantId,
      key: SETTINGS_KEY
    });
    return record ? normalizeRegionalSettings(record.value) : null;
  }

  async publish(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    scope: PlatformConfigurationScope;
    tenantId: string | null;
    value: unknown;
    reason: unknown;
  }): Promise<{ scope: PlatformConfigurationScope; tenantId: string | null; version: number; createdAt: string }> {
    const value = normalizeRegionalSettings(input.value);
    const result = await this.configurations.publish({
      principal: input.principal,
      requestId: input.requestId,
      scope: input.scope,
      tenantId: input.tenantId,
      key: SETTINGS_KEY,
      value,
      reason: input.reason
    });
    return { scope: result.scope, tenantId: result.tenantId, version: result.version, createdAt: result.createdAt };
  }
}
