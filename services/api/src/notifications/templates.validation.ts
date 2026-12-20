import { BadRequestException } from "@nestjs/common";
import {
  CreateCommunicationTemplateInput,
  CreateCommunicationTemplateVersionInput,
  PublishCommunicationTemplateVersionInput
} from "./templates.types";

function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
    throw new BadRequestException("A communication template payload is required.");
  }
  return input as Record<string, unknown>;
}

function exactKeys(input: Record<string, unknown>, expected: string[]) {
  const keys = Object.keys(input).sort();
  const allowed = [...expected].sort();
  if (keys.length !== allowed.length || keys.some((key, index) => key !== allowed[index])) {
    throw new BadRequestException("Template payload contains missing or unsupported fields.");
  }
}

function timestamp(value: unknown): asserts value is string {
  if (typeof value !== "string") throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  }
}

function validateContent(subject: unknown, body: unknown, variables: unknown) {
  if (typeof subject !== "string" || subject.trim().length < 1 || subject.trim().length > 200 ||
      typeof body !== "string" || body.trim().length < 1 || body.trim().length > 8000) {
    throw new BadRequestException("Template subject must be 1–200 characters and body 1–8000 characters.");
  }
  if (!Array.isArray(variables) || variables.length > 50 ||
      variables.some(value => typeof value !== "string" || !/^[a-z][a-zA-Z0-9_]{0,63}$/.test(value))) {
    throw new BadRequestException("Template variables must contain at most 50 valid variable names.");
  }
  const unique = [...new Set(variables as string[])];
  if (unique.length !== variables.length) throw new BadRequestException("Template variables must not contain duplicates.");
  const placeholders = new Set<string>();
  for (const match of (subject + "\n" + body).matchAll(/\{\{\s*([a-z][a-zA-Z0-9_]*)\s*\}\}/g)) placeholders.add(match[1]);
  if ([...placeholders].some(name => !unique.includes(name))) {
    throw new BadRequestException("Every template placeholder must be declared in variables.");
  }
  const stripped = (subject + "\n" + body).replace(/\{\{\s*[a-z][a-zA-Z0-9_]*\s*\}\}/g, "");
  if (stripped.includes("{{") || stripped.includes("}}")) {
    throw new BadRequestException("Template placeholders must use {{variableName}} syntax.");
  }
}

export function validateCreateCommunicationTemplate(input: unknown): asserts input is CreateCommunicationTemplateInput {
  const value = record(input);
  exactKeys(value, ["code", "name", "locale", "subject", "body", "variables"]);
  if (typeof value.code !== "string" || !/^[a-z][a-z0-9._-]{1,63}$/.test(value.code.trim()) ||
      typeof value.name !== "string" || value.name.trim().length < 1 || value.name.trim().length > 120 ||
      typeof value.locale !== "string" || !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(value.locale)) {
    throw new BadRequestException("Template code, name or locale is invalid.");
  }
  validateContent(value.subject, value.body, value.variables);
}

export function validateCreateCommunicationTemplateVersion(input: unknown): asserts input is CreateCommunicationTemplateVersionInput {
  const value = record(input);
  exactKeys(value, ["subject", "body", "variables", "expectedUpdatedAt"]);
  timestamp(value.expectedUpdatedAt);
  validateContent(value.subject, value.body, value.variables);
}

export function validatePublishCommunicationTemplateVersion(input: unknown): asserts input is PublishCommunicationTemplateVersionInput {
  const value = record(input);
  exactKeys(value, ["expectedUpdatedAt"]);
  timestamp(value.expectedUpdatedAt);
}
