import type { GradeBand } from "./gradebook-results-contract.mjs";
export interface GradingScheme { gradingSchemeId: string; courseOfferingId: string; version: number; name: string; bands: GradeBand[]; status: "draft" | "active" | "retired"; createdAt: string; updatedAt: string; activatedAt?: string; retiredAt?: string }
export function isGradingSchemeList(value: unknown, expectedOffering: string): value is { items: GradingScheme[]; limit: 100 };
export function isGradingScheme(value: unknown, expectedOffering: string): value is GradingScheme;
