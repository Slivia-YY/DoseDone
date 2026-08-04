import type { DoseOccurrence, RegimenRule } from "../../packages/domain/src";

export interface GenerateOccurrencesInput {
  planId: string;
  userId: string;
  planVersion: number;
  timezone: string;
  rules: RegimenRule[];
  rangeStart: string;
  rangeEnd: string;
  generatedAt?: string;
}

export interface RegenerateFutureInput extends GenerateOccurrencesInput {
  existingOccurrences: DoseOccurrence[];
  effectiveFrom: string;
}

export function addDays(value: string, amount: number): string;
export function generateOccurrences(input: GenerateOccurrencesInput): DoseOccurrence[];
export function regenerateFutureOccurrences(input: RegenerateFutureInput): DoseOccurrence[];
