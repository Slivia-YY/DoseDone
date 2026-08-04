export type PlanStatus = "draft" | "active" | "paused" | "completed" | "archived";
export type MedicationRoute = "oral" | "topical" | "injection" | "other";
export type OccurrenceStatus =
  "pending" | "due" | "overdue" | "taken" | "skipped" | "paused_by_doctor" | "missed" | "cancelled";

export interface MedicationPlan {
  id: string;
  userId: string;
  title: string;
  timezone: string;
  status: PlanStatus;
  currentVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface Medication {
  id: string;
  planId: string;
  displayName: string;
  genericName?: string;
  specification?: string;
  route: MedicationRoute;
  notes?: string;
}

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface RegimenRule {
  id: string;
  planId: string;
  medicationId: string;
  phaseOrder: number;
  startDate: string;
  endDate?: string;
  doseAmount: number;
  doseUnit: string;
  timesPerDay: number;
  reminderTimes: string[];
  daysOfWeek?: number[];
  cycle?: {
    onDays: number;
    offDays: number;
    repeatUntil?: string;
    repeatCount?: number;
  };
  dependsOnRuleId?: string;
  offsetDays?: number;
  pausedRanges?: DateRange[];
  stoppedFrom?: string;
  isActive: boolean;
}

export interface DoseOccurrence {
  id: string;
  idempotencyKey: string;
  userId: string;
  planId: string;
  planVersion: number;
  medicationId: string;
  ruleId: string;
  localDate: string;
  scheduledAt: string;
  scheduledLocalTime: string;
  status: OccurrenceStatus;
  takenAt?: string;
  skippedReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DoseConfirmation {
  id: string;
  occurrenceId: string;
  userId: string;
  action: "taken" | "skipped" | "paused_by_doctor";
  confirmedAt: string;
  scheduledAt: string;
  latenessMinutes: number;
  note?: string;
  createdAt: string;
}

export interface ApiErrorShape {
  code: string;
  message: string;
  userMessage: string;
  retryable: boolean;
  requestId: string;
}
