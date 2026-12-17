import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { AGENT_MODEL_PROVIDER, AgentModelDeltaHandler, AgentModelProvider, AgentModelRequest, AgentModelResult } from "./agent-model.types";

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

  async generateStream(request: AgentModelRequest, onDelta: AgentModelDeltaHandler): Promise<AgentModelResult> {
    if (!this.provider.isConfigured()) {
      throw new ServiceUnavailableException("The ULMS agent model gateway is not configured.");
    }
    if (this.provider.generateStream) return this.provider.generateStream(request, onDelta);
    const result = await this.provider.generate(request);
    if (result.content) await onDelta(result.content);
    return result;
  }
}
