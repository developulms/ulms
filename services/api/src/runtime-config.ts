export function readPort(value: string | undefined): number {
  if (value === undefined || value === "") return 3001;

  // Accept only an unpadded ASCII decimal integer. Number() alone accepts
  // whitespace, signs, exponents and other forms that are not valid PORT syntax.
  if (!/^[0-9]+$/.test(value)) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  const port = Number(value);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  return port;
}

export function readHost(value: string | undefined): string {
  const host = value?.trim() ?? "";
  return host || "0.0.0.0";
}
