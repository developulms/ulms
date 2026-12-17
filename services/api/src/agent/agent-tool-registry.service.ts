import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { TenantContextService } from "../tenancy/tenant-context.service";

export type AgentToolScalarType = "string" | "number" | "boolean";
export interface AgentToolProperty {
  readonly type: AgentToolScalarType;
  readonly maxLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly enum?: readonly (string | number | boolean)[];
}
export interface AgentToolInputSchema {
  readonly type: "object";
  readonly properties: Readonly<Record<string, AgentToolProperty>>;
  readonly required?: readonly string[];
  readonly additionalProperties: false;
}
export interface AgentToolContext {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly signal: AbortSignal;
}
export interface AgentToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly permission: string;
  readonly risk: "read" | "side_effect";
  readonly timeoutMs: number;
  readonly input: AgentToolInputSchema;
  execute(input: Readonly<Record<string, unknown>>, context: AgentToolContext): Promise<unknown>;
}
export interface AgentToolResult {
  readonly tool: string;
  readonly output: unknown;
}

const TOOL_NAME = /^[a-z][a-z0-9_]{1,62}$/;
const PERMISSION = /^[a-z][a-z0-9:._-]{2,127}$/;
const MAX_INPUT_PROPERTIES = 32;
const MAX_OUTPUT_CHARACTERS = 16_384;
const FORBIDDEN_OUTPUT_KEY = /(?:password|secret|token|authorization|api.?key|credential)/i;

function plainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function safeInput(
  schema: AgentToolInputSchema,
  value: unknown
): Readonly<Record<string, unknown>> {
  if (!plainRecord(value)) throw new BadRequestException("Tool input must be a JSON object.");
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string") || keys.length > MAX_INPUT_PROPERTIES) {
    throw new BadRequestException("Tool input contains unsupported properties.");
  }
  const properties = schema.properties;
  for (const key of keys as string[]) {
    if (!Object.prototype.hasOwnProperty.call(properties, key)) {
      throw new BadRequestException("Tool input contains an unknown property.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException("Tool input must contain plain JSON values.");
    }
  }
  for (const key of schema.required ?? []) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      throw new BadRequestException("Tool input is missing a required property.");
    }
  }

  const normalized: Record<string, unknown> = Object.create(null);
  for (const [key, rule] of Object.entries(properties)) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
    const item = value[key];
    if (rule.type === "string") {
      if (typeof item !== "string" || item.length > (rule.maxLength ?? 2048)) {
        throw new BadRequestException("Tool input contains an invalid text value.");
      }
    } else if (rule.type === "number") {
      if (typeof item !== "number" || !Number.isFinite(item) ||
          (rule.minimum !== undefined && item < rule.minimum) ||
          (rule.maximum !== undefined && item > rule.maximum)) {
        throw new BadRequestException("Tool input contains an invalid numeric value.");
      }
    } else if (typeof item !== "boolean") {
      throw new BadRequestException("Tool input contains an invalid boolean value.");
    }
    if (rule.enum && !rule.enum.includes(item as string | number | boolean)) {
      throw new BadRequestException("Tool input contains an unsupported value.");
    }
    normalized[key] = item;
  }
  return Object.freeze(normalized);
}

function safeOutput(value: unknown): unknown {
  const seen = new WeakSet<object>();
  function visit(item: unknown, depth: number): unknown {
    if (depth > 8) throw new Error("Tool output exceeded the supported nesting depth.");
    if (item === null || typeof item === "boolean") return item;
    if (typeof item === "string") {
      if (item.length > MAX_OUTPUT_CHARACTERS) throw new Error("Tool output exceeded the size limit.");
      return item;
    }
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw new Error("Tool output contains a non-finite number.");
      return item;
    }
    if (Array.isArray(item)) {
      if (item.length > 100) throw new Error("Tool output contains too many items.");
      if (seen.has(item)) throw new Error("Tool output contains a circular reference.");
      seen.add(item);
      return item.map(entry => visit(entry, depth + 1));
    }
    if (!plainRecord(item)) throw new Error("Tool output must contain JSON-compatible values.");
    if (seen.has(item)) throw new Error("Tool output contains a circular reference.");
    seen.add(item);
    const output: Record<string, unknown> = Object.create(null);
    const entries = Object.entries(Object.getOwnPropertyDescriptors(item));
    if (entries.length > 100) throw new Error("Tool output contains too many properties.");
    for (const [key, descriptor] of entries) {
      if (FORBIDDEN_OUTPUT_KEY.test(key) || !descriptor.enumerable ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new Error("Tool output contains a prohibited or non-JSON property.");
      }
      output[key] = visit(descriptor.value, depth + 1);
    }
    return output;
  }
  const result = visit(value, 0);
  if (JSON.stringify(result).length > MAX_OUTPUT_CHARACTERS) {
    throw new Error("Tool output exceeded the size limit.");
  }
  return result;
}

@Injectable()
export class AgentToolRegistry {
  private readonly definitions = new Map<string, AgentToolDefinition>();

  constructor(private readonly tenantContext: TenantContextService) {}

  register(definition: AgentToolDefinition): void {
    if (!definition || typeof definition.name !== "string" || !TOOL_NAME.test(definition.name) ||
        typeof definition.description !== "string" || !definition.description.trim() ||
        definition.description.length > 512 || typeof definition.permission !== "string" ||
        !PERMISSION.test(definition.permission) ||
        !["read", "side_effect"].includes(definition.risk) ||
        !Number.isSafeInteger(definition.timeoutMs) || definition.timeoutMs < 100 ||
        definition.timeoutMs > 30_000 || !definition.input ||
        definition.input.type !== "object" || definition.input.additionalProperties !== false ||
        !plainRecord(definition.input.properties) ||
        Object.keys(definition.input.properties).length > MAX_INPUT_PROPERTIES ||
        typeof definition.execute !== "function") {
      throw new Error("The agent tool definition is invalid.");
    }
    if (this.definitions.has(definition.name)) {
      throw new Error("An agent tool with this name is already registered.");
    }
    const properties: Record<string, AgentToolProperty> = Object.create(null);
    for (const [key, rule] of Object.entries(definition.input.properties)) {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key) || !plainRecord(rule) ||
          !["string", "number", "boolean"].includes(rule.type)) {
        throw new Error("The agent tool schema contains an invalid property.");
      }
      if ((rule.maxLength !== undefined &&
           (rule.type !== "string" || !Number.isSafeInteger(rule.maxLength) || rule.maxLength < 1 || rule.maxLength > 8192)) ||
          ((rule.minimum !== undefined || rule.maximum !== undefined) &&
           (rule.type !== "number" ||
            (rule.minimum !== undefined && !Number.isFinite(rule.minimum)) ||
            (rule.maximum !== undefined && !Number.isFinite(rule.maximum)) ||
            (rule.minimum !== undefined && rule.maximum !== undefined && rule.minimum > rule.maximum))) ||
          (rule.enum !== undefined &&
           (!Array.isArray(rule.enum) || rule.enum.length === 0 || rule.enum.length > 50 ||
            rule.enum.some(value => typeof value !== rule.type) ||
            new Set(rule.enum).size !== rule.enum.length))) {
        throw new Error("The agent tool schema contains invalid constraints.");
      }
      properties[key] = Object.freeze({ ...rule, ...(rule.enum ? { enum: Object.freeze([...rule.enum]) } : {}) });
    }
    const required = Object.freeze([...(definition.input.required ?? [])]);
    if (required.some(key => typeof key !== "string" ||
        !Object.prototype.hasOwnProperty.call(properties, key)) ||
        new Set(required).size !== required.length) {
      throw new Error("The agent tool schema has an unknown or duplicate required property.");
    }
    Object.freeze(properties);
    this.definitions.set(definition.name, Object.freeze({
      ...definition,
      input: Object.freeze({ type: "object", properties, required, additionalProperties: false })
    }));
  }

  describe(): readonly Omit<AgentToolDefinition, "execute">[] {
    return Object.freeze([...this.definitions.values()].map(({ execute: _execute, ...definition }) =>
      Object.freeze(definition)
    ));
  }

  async execute(name: string, input: unknown, signal?: AbortSignal): Promise<AgentToolResult> {
    const definition = this.definitions.get(name);
    if (!definition) throw new NotFoundException("The requested agent tool is unavailable.");
    if (definition.risk !== "read") {
      throw new ForbiddenException("Side-effecting agent tools remain disabled until the approval workflow is enabled.");
    }
    const context = this.tenantContext.require();
    const principal = context.principal;
    if (!principal || principal.subjectId !== context.subjectId ||
        !principal.tenantIds.includes(context.tenantId) ||
        !principal.permissions?.includes(definition.permission)) {
      throw new ForbiddenException("The authenticated user is not authorized to execute this agent tool.");
    }
    const args = safeInput(definition.input, input);
    const timeout = AbortSignal.timeout(definition.timeoutMs);
    const executionSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    if (executionSignal.aborted) throw new ForbiddenException("The agent tool execution was cancelled.");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abortListener: (() => void) | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("The agent tool execution timed out.")), definition.timeoutMs);
      });
      const abortPromise = new Promise<never>((_, reject) => {
        abortListener = () => reject(timeout.aborted && !signal?.aborted
          ? new Error("The agent tool execution timed out.")
          : new ForbiddenException("The agent tool execution was cancelled."));
        executionSignal.addEventListener("abort", abortListener, { once: true });
      });
      const output = await Promise.race([
        definition.execute(args, Object.freeze({
          tenantId: context.tenantId,
          subjectId: context.subjectId,
          signal: executionSignal
        })),
        timeoutPromise,
        abortPromise
      ]);
      return Object.freeze({ tool: definition.name, output: safeOutput(output) });
    } finally {
      if (timer) clearTimeout(timer);
      if (abortListener) executionSignal.removeEventListener("abort", abortListener);
    }
  }
}
