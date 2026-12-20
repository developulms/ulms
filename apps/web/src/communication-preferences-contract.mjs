export const COMMUNICATION_PREFERENCE_CATEGORIES = Object.freeze(["academic", "finance", "service", "system"]);
export const COMMUNICATION_PREFERENCE_CHANNELS = Object.freeze(["inApp", "email", "push"]);

const categorySet = new Set(COMMUNICATION_PREFERENCE_CATEGORIES);
const channelSet = new Set(COMMUNICATION_PREFERENCE_CHANNELS);
const defaults = Object.freeze({
  academic: Object.freeze({ inApp: true, email: true, push: false }),
  finance: Object.freeze({ inApp: true, email: true, push: false }),
  service: Object.freeze({ inApp: true, email: false, push: false }),
  system: Object.freeze({ inApp: true, email: true, push: false })
});

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

function validatePreferenceInput(value, allowPartial) {
  if (!isRecord(value)) return false;
  if (!allowPartial && Object.keys(value).length !== COMMUNICATION_PREFERENCE_CATEGORIES.length) return false;
  for (const category of Object.keys(value)) {
    if (!categorySet.has(category) || !isRecord(value[category])) return false;
    const channels = value[category];
    if (!allowPartial && Object.keys(channels).length !== COMMUNICATION_PREFERENCE_CHANNELS.length) return false;
    for (const channel of Object.keys(channels)) {
      if (!channelSet.has(channel) || typeof channels[channel] !== "boolean") return false;
    }
  }
  return true;
}

/** Validate a complete preference matrix returned by the authenticated API. */
export function isCommunicationPreferenceMatrix(value) {
  if (!validatePreferenceInput(value, false)) return false;
  return COMMUNICATION_PREFERENCE_CATEGORIES.every(category =>
    COMMUNICATION_PREFERENCE_CHANNELS.every(channel =>
      Object.hasOwn(value[category], channel)
    )
  );
}

/** Normalize a complete server matrix; malformed or incomplete data is rejected. */
export function normalizeCommunicationPreferenceMatrix(value) {
  if (!isCommunicationPreferenceMatrix(value)) {
    throw new TypeError("COMMUNICATION_PREFERENCE_MATRIX_INVALID");
  }
  const normalized = {};
  for (const category of COMMUNICATION_PREFERENCE_CATEGORIES) {
    normalized[category] = Object.freeze({
      inApp: category === "system" ? true : value[category].inApp,
      email: value[category].email,
      push: value[category].push
    });
  }
  return Object.freeze(normalized);
}

/** Build a safe partial update; system in-app delivery is always retained. */
export function normalizeCommunicationPreferencePatch(value) {
  if (!validatePreferenceInput(value, true)) {
    throw new TypeError("COMMUNICATION_PREFERENCE_PATCH_INVALID");
  }
  const patch = {};
  for (const category of Object.keys(value)) {
    const next = { ...value[category] };
    if (category === "system" && Object.hasOwn(next, "inApp")) next.inApp = true;
    patch[category] = Object.freeze(next);
  }
  return Object.freeze(patch);
}

export function defaultCommunicationPreferenceMatrix() {
  return defaults;
}
