import { Injectable } from "@nestjs/common";
import { AsyncLocalStorage } from "node:async_hooks";
import { UlmsTenantContextValue } from "./tenant.types";

@Injectable()
export class TenantContextService {
  private readonly storage = new AsyncLocalStorage<UlmsTenantContextValue>();

  run<T>(context: UlmsTenantContextValue, callback: () => T): T {
    return this.storage.run(Object.freeze({ ...context }), callback);
  }

  get current(): UlmsTenantContextValue | undefined {
    return this.storage.getStore();
  }

  require(): UlmsTenantContextValue {
    const context = this.current;
    if (!context) {
      throw new Error("Tenant context is required for this operation.");
    }
    return context;
  }

  get tenantId(): string {
    return this.require().tenantId;
  }
}
