export function readPort(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return 3001;

  // Validate ASCII decimal digits explicitly; avoid permissive Number() parsing
  // and keep the accepted input grammar independent of locale/regex transforms.
  const isDecimal = value.length > 0 && Array.from(value).every(
    (character) => character >= "0" && character <= "9",
  );
  if (!isDecimal) {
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
