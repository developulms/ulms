import { types as utilTypes } from "node:util";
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
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return Reflect.ownKeys(value).every(key => {
    if (typeof key !== "string") return false;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return Boolean(descriptor && descriptor.enumerable && Object.prototype.hasOwnProperty.call(descriptor, "value"));
  });
}

function snapshotArray(value: unknown, maximum: number): unknown[] | null {
  if (!Array.isArray(value) || utilTypes.isProxy(value) || value.length < 1 || value.length > maximum) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
  const snapshot: unknown[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
    snapshot.push(descriptor.value);
  }
  return snapshot;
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
  const regions = snapshotArray(raw.regions, 100);
  const resourceTypes = snapshotArray(raw.resourceTypes, 10);
  const capabilities = snapshotArray(raw.capabilities, 22);
  if (!regions || !resourceTypes || !capabilities) throw new TypeError("Provider manifest arrays must be dense, bounded data arrays.");
  raw.regions = regions;
  raw.resourceTypes = resourceTypes;
  raw.capabilities = capabilities;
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
  const providerRows = snapshotArray(providerInputs, MAX_PROVIDERS);
  if (!providerRows) throw new TypeError("A bounded provider inventory is required.");
  const providers = providerRows.map(normalizeProvider).sort((a, b) => a.providerId.localeCompare(b.providerId));
  if (new Set(providers.map(provider => provider.providerId)).size !== providers.length) {
    throw new TypeError("Provider inventory contains duplicate provider identities.");
  }
  if (!plainRecord(request) || !exactKeys(request, ["environment", "components"]) ||
      typeof request.environment !== "string" || !ENVIRONMENTS.has(request.environment) ||
      !snapshotArray(request.components, MAX_COMPONENTS)) {
    throw new TypeError("Topology request is invalid.");
  }

  const componentRows = snapshotArray(request.components, MAX_COMPONENTS)!;
  const components: WorkloadComponent[] = componentRows.map((value: unknown) => {
    const requiredCapabilities = plainRecord(value) ? snapshotArray(value.requiredCapabilities, 22) : null;
    if (!plainRecord(value) || !exactKeys(value, ["componentId", "resourceType", "region", "requiredCapabilities"]) ||
        !identifier(value.componentId) ||
        typeof value.resourceType !== "string" ||
        !/^[a-z][a-z0-9-]{0,31}$/.test(value.resourceType) ||
        typeof value.region !== "string" ||
        !/^[a-z0-9][a-z0-9-]{0,31}$/.test(value.region) ||
        !requiredCapabilities ||
        requiredCapabilities.some((item: unknown) => typeof item !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(item)) ||
        new Set(requiredCapabilities).size !== requiredCapabilities.length) {
      throw new TypeError("Topology workload component is invalid.");
    }
    return {
      componentId: value.componentId,
      resourceType: value.resourceType,
      region: value.region,
      requiredCapabilities: [...requiredCapabilities].sort()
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
