import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor
} from "@nestjs/common";
import { Observable } from "rxjs";
import { TenantContextService } from "./tenant-context.service";
import { UlmsTenantRequest } from "./tenant.types";

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  constructor(private readonly tenantContext: TenantContextService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<UlmsTenantRequest>();
    const principal = request.user;
    const tenantId = request.ulmsTenantId;

    // Public infrastructure routes have no tenant context by design.
    if (!principal || !tenantId) return next.handle();

    return new Observable((subscriber) =>
      this.tenantContext.run(
        { tenantId, subjectId: principal.subjectId, principal },
        () => next.handle().subscribe(subscriber)
      )
    );
  }
}
