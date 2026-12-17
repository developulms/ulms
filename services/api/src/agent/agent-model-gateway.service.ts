import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { AGENT_MODEL_PROVIDER, AgentModelProvider, AgentModelRequest, AgentModelResult } from "./agent-model.types";

@Injectable()
export class AgentModelGateway {
  constructor(@Inject(AGENT_MODEL_PROVIDER) private readonly provider: AgentModelProvider) {}

  get isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  generate(request: AgentModelRequest): Promise<AgentModelResult> {
    if (!this.provider.isConfigured()) {
      throw new ServiceUnavailableException("The ULMS agent model gateway is not configured.");
    }
    return this.provider.generate(request);
  }
}
