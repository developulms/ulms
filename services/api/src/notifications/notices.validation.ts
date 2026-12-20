import { BadRequestException } from "@nestjs/common";
import { CreateNoticeInput, NoticeConcurrencyInput, ScheduleNoticeInput, UpdateNoticeInput } from "./notices.types";

function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
    throw new BadRequestException("A notice payload is required.");
  }
  return input as Record<string, unknown>;
}

function exactKeys(input: Record<string, unknown>, expected: string[]) {
  const keys = Object.keys(input).sort();
  if (keys.length !== expected.length || keys.some((key, index) => key !== [...expected].sort()[index])) {
    throw new BadRequestException("Notice payload contains missing or unsupported fields.");
  }
}

function timestamp(value: unknown): asserts value is string {
  if (typeof value !== "string") throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  }
}

function content(title: unknown, body: unknown) {
  if (typeof title !== "string" || title.trim().length < 3 || title.trim().length > 160 ||
      typeof body !== "string" || body.trim().length < 1 || body.trim().length > 8000) {
    throw new BadRequestException("Notice title must be 3–160 characters and body 1–8000 characters.");
  }
}

export function validateCreateNotice(input: unknown): asserts input is CreateNoticeInput {
  const value = record(input);
  exactKeys(value, ["title", "body"]);
  content(value.title, value.body);
}

export function validateUpdateNotice(input: unknown): asserts input is UpdateNoticeInput {
  const value = record(input);
  exactKeys(value, ["title", "body", "expectedUpdatedAt"]);
  content(value.title, value.body);
  timestamp(value.expectedUpdatedAt);
}

export function validateScheduleNotice(input: unknown): asserts input is ScheduleNoticeInput {
  const value = record(input);
  exactKeys(value, ["scheduledAt", "expectedUpdatedAt"]);
  timestamp(value.expectedUpdatedAt);
  timestamp(value.scheduledAt);
  const scheduledAt = new Date(value.scheduledAt as string);
  if (scheduledAt.getTime() <= Date.now() || scheduledAt.getTime() > Date.now() + 366 * 24 * 60 * 60 * 1000) {
    throw new BadRequestException("Notice scheduling must be in the future and within 366 days.");
  }
}

export function validateNoticeConcurrency(input: unknown): asserts input is NoticeConcurrencyInput {
  const value = record(input);
  exactKeys(value, ["expectedUpdatedAt"]);
  timestamp(value.expectedUpdatedAt);
}
