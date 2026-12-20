export interface AcademicCalendarSettings {
  readonly yearStartMonth: number;
  readonly yearStartDay: number;
  readonly weekStartsOn: number;
}

export interface LocalizationSettings {
  readonly locale: string;
  readonly timeZone: string;
  readonly currency: string;
  readonly academicCalendar: AcademicCalendarSettings;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validate and freeze the explicit tenant regional settings used by date and money boundaries. */
export function normalizeLocalizationSettings(input: unknown): LocalizationSettings {
  if (!isRecord(input)) throw new Error("Localization settings must be an object.");
  const { locale, timeZone, currency, academicCalendar } = input;

  if (typeof locale !== "string" || locale.trim() === "") {
    throw new Error("A non-empty BCP 47 locale is required.");
  }
  let canonicalLocale: string;
  try {
    const canonical = Intl.getCanonicalLocales(locale);
    if (canonical.length !== 1) throw new Error("Invalid locale.");
    canonicalLocale = canonical[0];
  } catch {
    throw new Error("Locale must be a valid BCP 47 language tag.");
  }

  if (typeof timeZone !== "string" || timeZone.trim() === "") {
    throw new Error("A time zone is required.");
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone }).format(0);
  } catch {
    throw new Error("Time zone must be a supported IANA time zone.");
  }

  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) {
    throw new Error("Currency must be a three-letter uppercase ISO 4217 code.");
  }
  try {
    const supportedValuesOf = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
    if (supportedValuesOf && !supportedValuesOf("currency").includes(currency)) throw new Error("Unsupported currency.");
    new Intl.NumberFormat("en", { style: "currency", currency }).format(0);
  } catch {
    throw new Error("Currency must be supported by the runtime.");
  }

  if (!isRecord(academicCalendar)) {
    throw new Error("Academic calendar settings must be an object.");
  }
  const { yearStartMonth, yearStartDay, weekStartsOn } = academicCalendar;
  if (typeof yearStartMonth !== "number" || !Number.isInteger(yearStartMonth) || yearStartMonth < 1 || yearStartMonth > 12) {
    throw new Error("Academic year start month must be an integer from 1 to 12.");
  }
  if (typeof yearStartDay !== "number" || !Number.isInteger(yearStartDay) || yearStartDay < 1 ||
      yearStartDay > new Date(Date.UTC(2000, yearStartMonth as number, 0)).getUTCDate()) {
    throw new Error("Academic year start day is invalid for the selected month.");
  }
  if (typeof weekStartsOn !== "number" || !Number.isInteger(weekStartsOn) || weekStartsOn < 0 || weekStartsOn > 6) {
    throw new Error("Week start must be an integer from 0 (Sunday) to 6 (Saturday).");
  }

  return Object.freeze({
    locale: canonicalLocale,
    timeZone,
    currency,
    academicCalendar: Object.freeze({
      yearStartMonth: yearStartMonth as number,
      yearStartDay: yearStartDay as number,
      weekStartsOn: weekStartsOn as number
    })
  });
}
