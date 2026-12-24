import { createHostingProviderManifest } from "./hosting-orchestration-policy";

const ENVIRONMENTS = new Set(["development", "preview", "staging", "production"]);
const MAX_PROVIDERS = 12;
const MAX_COMPONENTS = 9;

type ProviderManifest = {
  schemaVersion: 1;
  providerId: string;
  version: string;
  status: "active" | "suspended";
  regions: readonly string[];
  resourceTypes: readonly string[];
  capabilities: readonly string[];
  credentialRef: string;
  publishedAt: string;
};

type WorkloadComponent = {
  componentId: string;
  resourceType: string;
  region: string;
  requiredCapabilities: string[];
};

function plainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function exactKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}

function identifier(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(value);
}

function normalizeProvider(value: unknown): ProviderManifest {
  if (!plainRecord(value) || value.schemaVersion !== 1) {
    throw new TypeError("A versioned provider manifest is required.");
  }
  const raw = Object.fromEntries(Object.entries(value).filter(([key]) => key !== "schemaVersion"));
  return { schemaVersion: 1, ...createHostingProviderManifest(raw) };
}

function covers(provider: ProviderManifest, component: WorkloadComponent): boolean {
  return provider.status === "active" &&
    provider.regions.includes(component.region) &&
    provider.resourceTypes.includes(component.resourceType) &&
    component.requiredCapabilities.every(capability => provider.capabilities.includes(capability));
}

/**
 * Deterministic metadata-based set-cover selection. It chooses the smallest
 * provider set that covers every workload component; ties are broken by
 * sorted provider IDs. It never treats registry metadata as live account
 * discovery, certification, credential validation, or deployment approval.
 */
export function selectHostingTopology(providerInputs: unknown, request: unknown) {
  if (!Array.isArray(providerInputs) || providerInputs.length < 1 || providerInputs.length > MAX_PROVIDERS) {
    throw new TypeError("A bounded provider inventory is required.");
  }
  const providers = providerInputs.map(normalizeProvider).sort((a, b) => a.providerId.localeCompare(b.providerId));
  if (new Set(providers.map(provider => provider.providerId)).size !== providers.length) {
    throw new TypeError("Provider inventory contains duplicate provider identities.");
  }
  if (!plainRecord(request) || !exactKeys(request, ["environment", "components"]) ||
      typeof request.environment !== "string" || !ENVIRONMENTS.has(request.environment) ||
      !Array.isArray(request.components) || request.components.length < 1 ||
      request.components.length > MAX_COMPONENTS) {
    throw new TypeError("Topology request is invalid.");
  }

  const components: WorkloadComponent[] = request.components.map((value: unknown) => {
    if (!plainRecord(value) || !exactKeys(value, ["componentId", "resourceType", "region", "requiredCapabilities"]) ||
        !identifier(value.componentId) ||
        typeof value.resourceType !== "string" ||
        !/^[a-z][a-z0-9-]{0,31}$/.test(value.resourceType) ||
        typeof value.region !== "string" ||
        !/^[a-z0-9][a-z0-9-]{0,31}$/.test(value.region) ||
        !Array.isArray(value.requiredCapabilities) ||
        value.requiredCapabilities.length < 1 || value.requiredCapabilities.length > 22 ||
        value.requiredCapabilities.some((item: unknown) => typeof item !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(item)) ||
        new Set(value.requiredCapabilities).size !== value.requiredCapabilities.length) {
      throw new TypeError("Topology workload component is invalid.");
    }
    return {
      componentId: value.componentId,
      resourceType: value.resourceType,
      region: value.region,
      requiredCapabilities: [...value.requiredCapabilities].sort()
    };
  });
  if (new Set(components.map(component => component.componentId)).size !== components.length) {
    throw new TypeError("Topology component identifiers must be unique.");
  }

  const candidates = providers.filter(provider => provider.status === "active");
  let best: ProviderManifest[] | null = null;
  const subsetCount = 1 << candidates.length;
  for (let mask = 1; mask < subsetCount; mask += 1) {
    const selected = candidates.filter((_, index) => (mask & (1 << index)) !== 0);
    if (best && selected.length > best.length) continue;
    const complete = components.every(component => selected.some(provider => covers(provider, component)));
    if (!complete) continue;
    if (!best || selected.length < best.length ||
        selected.map(provider => provider.providerId).join("|") <
        best.map(provider => provider.providerId).join("|")) {
      best = selected;
    }
  }

  if (!best) {
    const uncovered = components.filter(component => !candidates.some(provider => covers(provider, component)))
      .map(component => component.componentId);
    return Object.freeze({
      selected: false as const,
      reason: "NO_COMPLETE_PROVIDER_TOPOLOGY" as const,
      environment: request.environment,
      uncoveredComponentIds: Object.freeze(uncovered),
      executionAuthorized: false as const
    });
  }

  const assignments = components.map(component => {
    const provider = best!.filter(candidate => covers(candidate, component))
      .sort((a, b) => a.providerId.localeCompare(b.providerId))[0];
    return Object.freeze({
      componentId: component.componentId,
      providerId: provider.providerId,
      manifestVersion: provider.version,
      resourceType: component.resourceType,
      region: component.region,
      requiredCapabilities: Object.freeze([...component.requiredCapabilities])
    });
  });

  return Object.freeze({
    selected: true as const,
    reason: "METADATA_TOPOLOGY_SELECTED" as const,
    environment: request.environment,
    providerIds: Object.freeze(best.map(provider => provider.providerId)),
    assignments: Object.freeze(assignments),
    executionAuthorized: false as const,
    limitations: Object.freeze([
      "Registry metadata is not live provider-account discovery.",
      "Provider connectivity, service-plan limits, certification and credential scope remain unverified.",
      "An independently approved deployment operation and verified provider adapter are required before execution."
    ])
  });
}
