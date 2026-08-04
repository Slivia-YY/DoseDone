import type {
  DoseConfirmation,
  DoseOccurrence,
  Medication,
  MedicationPlan,
  MedicationRoute,
  RegimenRule,
} from "../../packages/domain/src";
import {
  addDays,
  generateOccurrences,
  regenerateFutureOccurrences,
} from "../vendor/schedule-engine";
import { AppError } from "../services/errors";

export interface ManualPlanInput {
  title: string;
  displayName: string;
  route: MedicationRoute;
  doseAmount: number;
  doseUnit: string;
  timesPerDay: number;
  reminderTimes: string[];
  startDate: string;
  endDate?: string;
  onDays?: number;
  offDays?: number;
  reviewed: boolean;
}

export interface DashboardOccurrence extends DoseOccurrence {
  medicationName: string;
  routeLabel: string;
  doseText: string;
  effectiveStatus: DoseOccurrence["status"];
}

interface StoreState {
  plan?: MedicationPlan;
  medications: Medication[];
  rules: RegimenRule[];
  occurrences: DoseOccurrence[];
  confirmations: DoseConfirmation[];
  reviewAttention: string[];
}

const state: StoreState = {
  medications: [],
  rules: [],
  occurrences: [],
  confirmations: [],
  reviewAttention: [],
};

const ROUTE_LABELS: Record<MedicationRoute, string> = {
  oral: "口服",
  topical: "外用",
  injection: "注射",
  other: "其他",
};

function localToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function validateInput(input: ManualPlanInput): void {
  if (!input.reviewed) {
    throw new AppError(
      "REVIEW_REQUIRED",
      "Final review not checked",
      "请先逐项核对并勾选最终确认。",
      false,
    );
  }
  if (!input.displayName.trim() || !input.doseUnit.trim() || input.doseAmount <= 0) {
    throw new AppError(
      "INVALID_INPUT",
      "Missing medication fields",
      "请完整填写药名、剂量和单位。",
      false,
    );
  }
  if (input.timesPerDay !== input.reminderTimes.length) {
    throw new AppError(
      "REVIEW_REQUIRED",
      "Reminder times are not confirmed",
      "每日次数必须与已确认的具体时间数量一致。",
      false,
    );
  }
}

function decorate(item: DoseOccurrence): DashboardOccurrence {
  const medication = state.medications.find((entry) => entry.id === item.medicationId);
  const rule = state.rules.find((entry) => entry.id === item.ruleId);
  let effectiveStatus = item.status;
  if (item.status === "pending") {
    const now = Date.now();
    const dueAt = new Date(item.scheduledAt).getTime();
    if (now >= dueAt + 90 * 60_000) effectiveStatus = "overdue";
    else if (now >= dueAt) effectiveStatus = "due";
  }
  return {
    ...item,
    medicationName: medication?.displayName ?? "未知药物",
    routeLabel: medication ? ROUTE_LABELS[medication.route] : "",
    doseText: rule ? `${rule.doseAmount}${rule.doseUnit}` : "",
    effectiveStatus,
  };
}

function createFromInput(input: ManualPlanInput): void {
  validateInput(input);
  const createdAt = nowIso();
  const suffix = `${Date.now()}`;
  const planId = `plan-${suffix}`;
  const medicationId = `med-${suffix}`;
  const ruleId = `rule-${suffix}`;
  const plan: MedicationPlan = {
    id: planId,
    userId: "demo-user",
    title: input.title.trim() || `${input.displayName}用药计划`,
    timezone: "Asia/Shanghai",
    status: "active",
    currentVersion: 1,
    createdAt,
    updatedAt: createdAt,
  };
  const medication: Medication = {
    id: medicationId,
    planId,
    displayName: input.displayName.trim(),
    route: input.route,
  };
  const rule: RegimenRule = {
    id: ruleId,
    planId,
    medicationId,
    phaseOrder: 1,
    startDate: input.startDate,
    endDate: input.endDate || undefined,
    doseAmount: input.doseAmount,
    doseUnit: input.doseUnit.trim(),
    timesPerDay: input.timesPerDay,
    reminderTimes: input.reminderTimes,
    cycle:
      input.onDays && input.offDays !== undefined
        ? { onDays: input.onDays, offDays: input.offDays }
        : undefined,
    isActive: true,
  };
  const rangeEnd = input.endDate || addDays(input.startDate, 89);
  state.plan = plan;
  state.medications = [medication];
  state.rules = [rule];
  state.occurrences = generateOccurrences({
    planId,
    userId: plan.userId,
    planVersion: 1,
    timezone: plan.timezone,
    rules: [rule],
    rangeStart: input.startDate,
    rangeEnd,
    generatedAt: createdAt,
  });
  state.confirmations = [];
  state.reviewAttention = [];
}

export const medicationStore = {
  hasPlan: () => Boolean(state.plan),
  getPlan: () => state.plan,
  getRule: () => state.rules[0],
  getMedication: () => state.medications[0],
  getReviewAttention: () => [...state.reviewAttention],
  getAllOccurrences: () => state.occurrences.map(decorate),

  createManualPlan(input: ManualPlanInput) {
    createFromInput(input);
  },

  loadDemo() {
    createFromInput({
      title: "2026年8月用药计划",
      displayName: "雌二醇凝胶",
      route: "topical",
      doseAmount: 1,
      doseUnit: "次",
      timesPerDay: 1,
      reminderTimes: ["09:00"],
      startDate: "2026-08-05",
      reviewed: true,
    });
    const plan = state.plan!;
    const createdAt = plan.createdAt;
    const medication: Medication = {
      id: "med-dydrogesterone",
      planId: plan.id,
      displayName: "地屈孕酮片",
      route: "oral",
    };
    const rule: RegimenRule = {
      id: "rule-dydrogesterone",
      planId: plan.id,
      medicationId: medication.id,
      phaseOrder: 2,
      startDate: "2026-08-19",
      doseAmount: 1,
      doseUnit: "片",
      timesPerDay: 1,
      reminderTimes: ["21:00"],
      cycle: { onDays: 14, offDays: 14 },
      isActive: true,
    };
    state.medications.push(medication);
    state.rules.push(rule);
    state.occurrences = generateOccurrences({
      planId: plan.id,
      userId: plan.userId,
      planVersion: 1,
      timezone: plan.timezone,
      rules: state.rules,
      rangeStart: "2026-08-05",
      rangeEnd: "2026-09-15",
      generatedAt: createdAt,
    });
    state.reviewAttention = [
      "碳酸钙片：请确认每日 2 次的具体时间",
      "维生素D2软胶囊：请确认具体时间",
    ];
  },

  getForDate(date: string) {
    return state.occurrences
      .filter((item) => item.localDate === date && item.status !== "cancelled")
      .map(decorate);
  },

  getToday() {
    return this.getForDate(localToday());
  },

  confirmTaken(occurrenceId: string) {
    const item = state.occurrences.find((entry) => entry.id === occurrenceId);
    if (
      !item ||
      ["taken", "skipped", "paused_by_doctor", "missed", "cancelled"].includes(item.status)
    ) {
      throw new AppError(
        "OCCURRENCE_ALREADY_CLOSED",
        "Occurrence is closed",
        "这次任务已经关闭。",
        false,
      );
    }
    const confirmedAt = nowIso();
    item.status = "taken";
    item.takenAt = confirmedAt;
    item.updatedAt = confirmedAt;
    state.confirmations.push({
      id: `confirmation-${Date.now()}`,
      occurrenceId: item.id,
      userId: item.userId,
      action: "taken",
      confirmedAt,
      scheduledAt: item.scheduledAt,
      latenessMinutes: Math.round((Date.now() - new Date(item.scheduledAt).getTime()) / 60_000),
      createdAt: confirmedAt,
    });
  },

  skip(occurrenceId: string, reason: string, pausedByDoctor = false) {
    if (!reason.trim()) {
      throw new AppError("INVALID_INPUT", "Skip reason required", "跳过时必须选择原因。", false);
    }
    const item = state.occurrences.find((entry) => entry.id === occurrenceId);
    if (
      !item ||
      ["taken", "skipped", "paused_by_doctor", "missed", "cancelled"].includes(item.status)
    ) {
      throw new AppError(
        "OCCURRENCE_ALREADY_CLOSED",
        "Occurrence is closed",
        "这次任务已经关闭。",
        false,
      );
    }
    const confirmedAt = nowIso();
    item.status = pausedByDoctor ? "paused_by_doctor" : "skipped";
    item.skippedReason = reason;
    item.updatedAt = confirmedAt;
    state.confirmations.push({
      id: `confirmation-${Date.now()}`,
      occurrenceId: item.id,
      userId: item.userId,
      action: pausedByDoctor ? "paused_by_doctor" : "skipped",
      confirmedAt,
      scheduledAt: item.scheduledAt,
      latenessMinutes: Math.round((Date.now() - new Date(item.scheduledAt).getTime()) / 60_000),
      note: reason,
      createdAt: confirmedAt,
    });
  },

  getHistory() {
    return state.occurrences
      .filter((item) => ["taken", "skipped", "paused_by_doctor", "missed"].includes(item.status))
      .map(decorate)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  updateCurrentRule(input: { startDate: string; reminderTime: string; changeReason: string }) {
    if (!state.plan || state.rules.length === 0 || !input.changeReason.trim()) {
      throw new AppError("INVALID_INPUT", "Change reason required", "请填写修改原因。", false);
    }
    const current = state.rules[0]!;
    const now = nowIso();
    const nextRule = {
      ...current,
      startDate: input.startDate,
      reminderTimes: [input.reminderTime],
    };
    const nextRules = [nextRule, ...state.rules.slice(1)];
    const nextVersion = state.plan.currentVersion + 1;
    state.occurrences = regenerateFutureOccurrences({
      planId: state.plan.id,
      userId: state.plan.userId,
      planVersion: nextVersion,
      timezone: state.plan.timezone,
      rules: nextRules,
      rangeStart: localToday(),
      rangeEnd: addDays(input.startDate, 89),
      effectiveFrom: localToday(),
      existingOccurrences: state.occurrences,
      generatedAt: now,
    });
    state.rules = nextRules;
    state.plan.currentVersion = nextVersion;
    state.plan.updatedAt = now;
  },
};
