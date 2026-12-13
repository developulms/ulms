export function validateIssuerUrl(value) {
  if (typeof value !== "string" || value.trim() !== value || value.length === 0 || value.length > 2048) {
    throw new Error("Invalid OIDC issuer URL.");
  }
  const url = new URL(value);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error("Untrusted OIDC issuer URL.");
  }
  return url.toString();
}

export function validateRedirectUri(value, applicationOrigin) {
  if (typeof value !== "string" || typeof applicationOrigin !== "string") {
    throw new Error("Invalid OIDC redirect URI.");
  }
  const url = new URL(value);
  const app = new URL(applicationOrigin);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) ||
      url.username || url.password || url.hash || url.origin !== app.origin) {
    throw new Error("OIDC redirect URI must remain on the application origin.");
  }
  return url.toString();
}

export function validateOidcScope(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) {
    throw new Error("Invalid OIDC scope.");
  }
  const scopes = value.trim().split(/\s+/);
  if (!scopes.includes("openid") || scopes.some(scope => !/^[\x21\x23-\x5B\x5D-\x7E]+$/.test(scope))) {
    throw new Error("OIDC scopes must contain openid and valid scope tokens.");
  }
  return scopes.join(" ");
}
