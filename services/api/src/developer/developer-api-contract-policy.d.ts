export type ApiContractStatus = "active" | "deprecated" | "sunset";
export type DeveloperApiContractInput = {
  contractId: string; version: string; method: "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";
  route: string; requiredScopes: readonly string[];
  rateLimit: { requests: number; windowSeconds: number };
  requestSchemaRef: string; responseSchemaRef: string; status: ApiContractStatus;
  deprecatedAt?: string; sunsetAt?: string; idempotencyRequired: boolean;
};
export type DeveloperApiContract = Readonly<Omit<DeveloperApiContractInput, "requiredScopes" | "rateLimit"> & {
  schemaVersion: 1; requiredScopes: readonly string[]; rateLimit: Readonly<{ requests: number; windowSeconds: number }>;
}>;
export function createDeveloperApiContract(input: DeveloperApiContractInput): DeveloperApiContract;
