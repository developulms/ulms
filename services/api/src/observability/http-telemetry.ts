import { HttpException, Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { finalize, tap } from "rxjs/operators";

type TelemetryInput = Readonly<{
  correlationId?: unknown;
  traceparent?: unknown;
  method?: unknown;
  routeTemplate?: unknown;
  statusCode?: unknown;
  durationMs?: unknown;
  failed?: unknown;
  observedAt?: unknown;
}>;

export type HttpTelemetryRecord = Readonly<{
  schemaVersion: 1;
  eventName: "ulms.http.request.completed";
  observedAt: string;
  correlationId: string;
  traceId?: string;
  method: string;
  routeTemplate: string;
  statusCode: number;
  durationMs: number;
  outcome: "success" | "error";
}>;

const METHOD = /^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/;
const CORRELATION_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const ROUTE_TEMPLATE = /^\/[A-Za-z0-9/_:.*{}-]{0,199}$/;
const TRACEPARENT = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;
const ZERO_TRACE_ID = /^0{32}$/;

function traceId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = TRACEPARENT.exec(value);
  if (!match || ZERO_TRACE_ID.test(match[1]) || /^0{16}$/i.test(match[2])) return undefined;
  return match[1].toLowerCase();
}

/**
 * Creates a strict telemetry allowlist. It deliberately excludes request
 * bodies, query strings, cookies, authorization headers, IP addresses,
 * user/tenant identifiers and exception messages.
 */
export function createHttpTelemetryRecord(input: TelemetryInput): HttpTelemetryRecord {
  const correlationId = typeof input.correlationId === "string" && CORRELATION_ID.test(input.correlationId)
    ? input.correlationId
    : randomUUID();
  const method = typeof input.method === "string" && METHOD.test(input.method)
    ? input.method
    : "UNKNOWN";
  const routeTemplate = typeof input.routeTemplate === "string" &&
    ROUTE_TEMPLATE.test(input.routeTemplate) &&
    !input.routeTemplate.includes("..")
    ? input.routeTemplate
    : "unmatched";
  const statusValue = typeof input.statusCode === "number" ? input.statusCode : Number.NaN;
  const statusCode = Number.isInteger(statusValue) && statusValue >= 100 && statusValue <= 599
    ? statusValue
    : 500;
  const durationValue = typeof input.durationMs === "number" ? input.durationMs : Number.NaN;
  const durationMs = Number.isFinite(durationValue)
    ? Math.max(0, Math.min(2_147_483_647, Math.floor(durationValue)))
    : 0;
  const observedAt = typeof input.observedAt === "string" && Number.isFinite(Date.parse(input.observedAt))
    ? new Date(input.observedAt).toISOString()
    : new Date().toISOString();
  const verifiedTraceId = traceId(input.traceparent);
  return Object.freeze({
    schemaVersion: 1,
    eventName: "ulms.http.request.completed",
    observedAt,
    correlationId,
    ...(verifiedTraceId ? { traceId: verifiedTraceId } : {}),
    method,
    routeTemplate,
    statusCode,
    durationMs,
    outcome: input.failed === true || statusCode >= 400 ? "error" : "success"
  });
}

type TelemetryRequest = {
  id?: string;
  method?: string;
  routeOptions?: { url?: string };
  routerPath?: string;
  headers?: Record<string, string | string[] | undefined>;
};
type TelemetryResponse = { statusCode?: number };

/** Emits one privacy-minimized structured completion event per HTTP handler. */
@Injectable()
export class HttpTelemetryInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() !== "http") return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<TelemetryRequest>();
    const response = http.getResponse<TelemetryResponse>();
    const startedAt = process.hrtime.bigint();
    let failed = false;
    let errorStatusCode: number | undefined;

    return next.handle().pipe(
      tap({ error: (error: unknown) => {
        failed = true;
        if (error instanceof HttpException) errorStatusCode = error.getStatus();
      } }),
      finalize(() => {
        const elapsedMs = Number((process.hrtime.bigint() - startedAt) / 1_000_000n);
        const record = createHttpTelemetryRecord({
          correlationId: request.id,
          traceparent: request.headers?.traceparent,
          method: request.method,
          routeTemplate: request.routeOptions?.url ?? request.routerPath,
          statusCode: errorStatusCode ?? response.statusCode,
          durationMs: elapsedMs,
          failed
        });
        process.stdout.write(JSON.stringify(record) + "\n");
      })
    );
  }
}
