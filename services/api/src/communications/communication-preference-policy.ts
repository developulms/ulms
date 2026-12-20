export const COMMUNICATION_CATEGORIES = ["academic", "finance", "service", "system"] as const;
export const COMMUNICATION_CHANNELS = ["inApp", "email", "push"] as const;

export type CommunicationCategory = typeof COMMUNICATION_CATEGORIES[number];
export type CommunicationChannel = typeof COMMUNICATION_CHANNELS[number];

export interface CommunicationPreferences {
  readonly academic: Readonly<Record<CommunicationChannel, boolean>>;
  readonly finance: Readonly<Record<CommunicationChannel, boolean>>;
  readonly service: Readonly<Record<CommunicationChannel, boolean>>;
  readonly system: Readonly<Record<CommunicationChannel, boolean>>;
}

export type CommunicationPreferenceInput = Partial<{
  [Category in CommunicationCategory]: Partial<Record<CommunicationChannel, boolean>>;
}>;

const CHANNEL_SET = new Set<string>(COMMUNICATION_CHANNELS);
const CATEGORY_SET = new Set<string>(COMMUNICATION_CATEGORIES);

const DEFAULTS: CommunicationPreferences = Object.freeze({
  academic: Object.freeze({ inApp: true, email: true, push: false }),
  finance: Object.freeze({ inApp: true, email: true, push: false }),
  service: Object.freeze({ inApp: true, email: false, push: false }),
  system: Object.freeze({ inApp: true, email: true, push: false })
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Normalize untrusted preference input into a complete, immutable delivery matrix. */
export function normalizeCommunicationPreferences(input?: unknown): CommunicationPreferences {
  if (input === undefined) return DEFAULTS;
  if (!isRecord(input)) throw new Error("Communication preferences must be an object.");

  for (const key of Object.keys(input)) {
    if (!CATEGORY_SET.has(key)) throw new Error("Unsupported communication category: " + key);
    const category = input[key];
    if (!isRecord(category)) throw new Error("Preferences for " + key + " must be an object.");
    for (const channel of Object.keys(category)) {
      if (!CHANNEL_SET.has(channel)) throw new Error("Unsupported communication channel: " + channel);
      if (typeof category[channel] !== "boolean") throw new Error("Communication channel preferences must be boolean.");
    }
  }

  const result = {} as Record<CommunicationCategory, Readonly<Record<CommunicationChannel, boolean>>>;
  for (const category of COMMUNICATION_CATEGORIES) {
    const supplied = (input[category] ?? {}) as Partial<Record<CommunicationChannel, boolean>>;
    result[category] = Object.freeze({
      inApp: supplied.inApp ?? DEFAULTS[category].inApp,
      email: supplied.email ?? DEFAULTS[category].email,
      push: supplied.push ?? DEFAULTS[category].push
    });
  }

  // Platform/security notices are always retained in the authenticated in-app inbox.
  result.system = Object.freeze({ ...result.system, inApp: true });
  return Object.freeze(result);
}

/** Apply preferences only to optional delivery channels; system in-app delivery cannot be suppressed. */
export function isCommunicationChannelEnabled(
  category: CommunicationCategory,
  channel: CommunicationChannel,
  preferences?: unknown
): boolean {
  if (!CATEGORY_SET.has(category) || !CHANNEL_SET.has(channel)) {
    throw new Error("Unsupported communication category or channel.");
  }
  if (category === "system" && channel === "inApp") return true;
  return normalizeCommunicationPreferences(preferences)[category][channel];
}
