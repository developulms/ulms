import { Module } from "@nestjs/common";
import { AgentModelConfigurationService } from "./agent-model-configuration.service";
import { AGENT_MODEL_PROVIDER } from "./agent-model.types";
import { AgentModelGateway } from "./agent-model-gateway.service";
import { OpenAiCompatibleAgentProvider } from "./openai-compatible-agent.provider";

@Module({
  providers: [
    AgentModelConfigurationService,
    OpenAiCompatibleAgentProvider,
    {
      provide: "ULMS_AGENT_FETCH",
      useValue: fetch
    },
    {
      provide: AGENT_MODEL_PROVIDER,
      useExisting: OpenAiCompatibleAgentProvider
    },
    AgentModelGateway
  ],
  exports: [AGENT_MODEL_PROVIDER, AgentModelGateway, AgentModelConfigurationService, "ULMS_AGENT_FETCH"]
})
export class AgentModelModule {}
