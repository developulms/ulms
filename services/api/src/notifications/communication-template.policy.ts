import { BadRequestException } from "@nestjs/common";
import { types as utilTypes } from "node:util";

const VARIABLE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const TEMPLATE_ID = /^[a-z][a-z0-9-]{2,79}$/;
const MAX_VARIABLES = 40;
const MAX_TEMPLATE_LENGTH = 12000;

export interface CommunicationTemplateInput {
  templateId: string;
  locale: string;
  version: number;
  subject: string;
  body: string;
  variables: string[];
  requiredVariables?: string[];
}

export interface NormalizedCommunicationTemplate {
  templateId: string;
  locale: string;
  version: number;
  subject: string;
  body: string;
  variables: readonly string[];
  requiredVariables: readonly string[];
}

function boundedText(value: unknown, field: string, maximum: number): string {
  if (typeof value !== "string" || value.trim() !== value || value.length === 0 || value.length > maximum) {
    throw new BadRequestException(`${field} must be a non-empty trimmed string of at most ${maximum} characters.`);
  }
  return value;
}

function normalizeLocale(value: unknown): string {
  if (typeof value !== "string" || value.length > 64) {
    throw new BadRequestException("Template locale is invalid.");
  }
  try {
    const locales = Intl.getCanonicalLocales(value);
    if (locales.length !== 1) throw new Error("one locale required");
    return locales[0];
  } catch {
    throw new BadRequestException("Template locale must be a valid BCP 47 language tag.");
  }
}

function snapshotTemplateRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || utilTypes.isProxy(input) || Array.isArray(input)) {
    throw new BadRequestException("Template must be an ordinary data object.");
  }
  try {
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new BadRequestException("Template must be a plain data object.");
    }
    const keys = Reflect.ownKeys(input);
    const descriptors = Object.getOwnPropertyDescriptors(input);
    const snapshot: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
      if (typeof key !== "string") throw new BadRequestException("Template contains unsupported fields.");
      const descriptor = descriptors[key];
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
        throw new BadRequestException("Template must contain only enumerable own data fields.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Template could not be safely inspected.");
  }
}

function snapshotTemplateArray(input: unknown, field: string): unknown[] {
  if (typeof input !== "object" || input === null || utilTypes.isProxy(input) || !Array.isArray(input)) {
    throw new BadRequestException(`${field} must be an ordinary array.`);
  }
  try {
    if (Object.getPrototypeOf(input) !== Array.prototype || input.length > MAX_VARIABLES) {
      throw new BadRequestException(`${field} must be a bounded ordinary array.`);
    }
    const keys = Reflect.ownKeys(input);
    if (keys.length !== input.length + 1 || keys.some(key => key !== "length" &&
        (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= input.length))) {
      throw new BadRequestException(`${field} must not contain sparse or decorated entries.`);
    }
    const descriptors = Object.getOwnPropertyDescriptors(input);
    const result: unknown[] = [];
    for (let index = 0; index < input.length; index += 1) {
      const descriptor = descriptors[String(index)];
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
        throw new BadRequestException(`${field} must contain only dense data entries.`);
      }
      result.push(descriptor.value);
    }
    return result;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(`${field} could not be safely inspected.`);
  }
}

function normalizeVariableList(value: unknown, field: string): string[] {
  const values = snapshotTemplateArray(value, field);
  if (values.some(item => typeof item !== "string" || !VARIABLE_NAME.test(item)) ||
      new Set(values).size !== values.length) {
    throw new BadRequestException(`${field} must be a unique list of valid variable names (maximum ${MAX_VARIABLES}).`);
  }
  return (values as string[]).sort();
}

function placeholders(source: string): string[] {
  const found: string[] = [];
  const expression = /{{\s*([^{}\s]+)\s*}}/g;
  let match: RegExpExecArray | null;
  while ((match = expression.exec(source)) !== null) found.push(match[1]);
  const residue = source.replace(expression, "");
  if (/[{}]/.test(residue)) throw new BadRequestException("Template contains malformed variable placeholders.");
  return found;
}

/** Validates a plain-text, versioned localized message template without evaluating code or HTML. */
export function normalizeCommunicationTemplate(input: unknown): NormalizedCommunicationTemplate {
  const value = snapshotTemplateRecord(input);
  const allowed = new Set(["templateId", "locale", "version", "subject", "body", "variables", "requiredVariables"]);
  if (Object.keys(value).some(key => !allowed.has(key))) {
    throw new BadRequestException("Template contains unsupported fields.");
  }
  if (typeof value.templateId !== "string" || !TEMPLATE_ID.test(value.templateId)) {
    throw new BadRequestException("Template identifier is invalid.");
  }
  if (typeof value.version !== "number" || !Number.isSafeInteger(value.version) || value.version < 1) {
    throw new BadRequestException("Template version must be a positive safe integer.");
  }
  const subject = boundedText(value.subject, "Template subject", 240);
  const body = boundedText(value.body, "Template body", MAX_TEMPLATE_LENGTH);
  const variables = normalizeVariableList(value.variables, "Template variables");
  const requiredVariables = normalizeVariableList(value.requiredVariables ?? [], "Required variables");
  if (requiredVariables.some(name => !variables.includes(name))) {
    throw new BadRequestException("Required variables must be declared by the template.");
  }
  const used = new Set([...placeholders(subject), ...placeholders(body)]);
  if ([...used].some(name => !VARIABLE_NAME.test(name) || !variables.includes(name))) {
    throw new BadRequestException("Template uses an undeclared variable.");
  }
  return Object.freeze({
    templateId: value.templateId,
    locale: normalizeLocale(value.locale),
    version: value.version as number,
    subject,
    body,
    variables: Object.freeze(variables),
    requiredVariables: Object.freeze(requiredVariables)
  });
}

/** Renders plain text only; values are never interpreted as markup or executable expressions. */
export function renderCommunicationTemplate(
  template: NormalizedCommunicationTemplate,
  values: Record<string, string | number>
): { subject: string; body: string } {
  let snapshot: Record<string, unknown>;
  try {
    if (!values || typeof values !== "object" || Array.isArray(values) || utilTypes.isProxy(values)) {
      throw new Error("not a plain data record");
    }
    const prototype = Object.getPrototypeOf(values);
    if (prototype !== Object.prototype && prototype !== null) throw new Error("unsupported prototype");
    snapshot = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(values)) {
      if (typeof key !== "string") throw new Error("symbol keys are not supported");
      const descriptor = Object.getOwnPropertyDescriptor(values, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new Error("only enumerable data properties are supported");
      }
      Object.defineProperty(snapshot, key, {
        value: descriptor.value, enumerable: true, configurable: false, writable: false
      });
    }
  } catch {
    throw new BadRequestException("Template values must be a plain data-only object.");
  }
  // Revalidate at the render boundary: callers may pass persisted, deserialized,
  // or otherwise forged objects despite the compile-time NormalizedCommunicationTemplate type.
  const safeTemplate = normalizeCommunicationTemplate(template);
  const declared = new Set(safeTemplate.variables);
  if (Object.keys(snapshot).some(key => !declared.has(key))) {
    throw new BadRequestException("Template values contain an undeclared variable.");
  }
  for (const name of safeTemplate.requiredVariables) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, name)) {
      throw new BadRequestException(`Required template value is missing: ${name}.`);
    }
  }
  for (const [name, value] of Object.entries(snapshot)) {
    if ((typeof value !== "string" && typeof value !== "number") ||
        (typeof value === "number" && !Number.isFinite(value)) ||
        (typeof value === "string" && value.length > 2000)) {
      throw new BadRequestException(`Template value is invalid: ${name}.`);
    }
  }
  const render = (source: string) => source.replace(/{{\s*([A-Za-z][A-Za-z0-9_]{0,63})\s*}}/g,
    (_match, name: string) => String(snapshot[name] ?? ""));
  return { subject: render(safeTemplate.subject), body: render(safeTemplate.body) };
}
