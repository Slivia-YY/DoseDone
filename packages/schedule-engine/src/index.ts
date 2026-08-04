import type { DoseOccurrence, RegimenRule } from "../../domain/src";

export type DoseOccurrenceDraft = DoseOccurrence;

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

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const CLOSED_STATUSES = new Set(["taken", "skipped", "paused_by_doctor", "missed"]);

function parseDate(value: string): Date {
  if (!DATE_PATTERN.test(value)) throw new Error(`INVALID_DATE: ${value}`);
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`INVALID_DATE: ${value}`);
  }
  return date;
}

function formatDate(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function addDays(value: string, amount: number): string {
  const date = parseDate(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatDate(date);
}

export function daysBetween(start: string, end: string): number {
  return Math.floor((parseDate(end).getTime() - parseDate(start).getTime()) / 86_400_000);
}

function assertTime(value: string): void {
  if (!TIME_PATTERN.test(value)) throw new Error(`INVALID_TIME: ${value}`);
}

function assertTimezone(timezone: string): void {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date());
  } catch {
    throw new Error(`INVALID_TIMEZONE: ${timezone}`);
  }
}

function timezoneParts(timestamp: number, timezone: string): Record<string, number> {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  return Object.fromEntries(
    parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]),
  );
}

export function localDateTimeToIso(date: string, time: string, timezone: string): string {
  const localDate = parseDate(date);
  assertTime(time);
  assertTimezone(timezone);
  const [hour, minute] = time.split(":").map(Number) as [number, number];
  const wantedUtc = Date.UTC(
    localDate.getUTCFullYear(),
    localDate.getUTCMonth(),
    localDate.getUTCDate(),
    hour,
    minute,
  );
  let candidate = wantedUtc;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = timezoneParts(candidate, timezone);
    const represented = Date.UTC(
      parts.year!,
      parts.month! - 1,
      parts.day!,
      parts.hour!,
      parts.minute!,
    );
    const delta = wantedUtc - represented;
    candidate += delta;
    if (delta === 0) break;
  }
  const finalParts = timezoneParts(candidate, timezone);
  if (
    finalParts.year !== localDate.getUTCFullYear() ||
    finalParts.month !== localDate.getUTCMonth() + 1 ||
    finalParts.day !== localDate.getUTCDate() ||
    finalParts.hour !== hour ||
    finalParts.minute !== minute
  ) {
    throw new Error(`INVALID_LOCAL_TIME: ${date} ${time} in ${timezone}`);
  }
  return new Date(candidate).toISOString();
}

function effectiveStart(rule: RegimenRule, ruleMap: Map<string, RegimenRule>): string {
  if (!rule.dependsOnRuleId) return rule.startDate;
  const dependency = ruleMap.get(rule.dependsOnRuleId);
  if (!dependency) throw new Error(`MISSING_DEPENDENCY: ${rule.dependsOnRuleId}`);
  const dependencyStart = effectiveStart(dependency, ruleMap);
  const offsetStart = addDays(dependencyStart, rule.offsetDays ?? 0);
  return offsetStart > rule.startDate ? offsetStart : rule.startDate;
}

function isWithinPause(rule: RegimenRule, date: string): boolean {
  return Boolean(
    rule.pausedRanges?.some((range) => {
      parseDate(range.startDate);
      parseDate(range.endDate);
      if (range.endDate < range.startDate) throw new Error("INVALID_PAUSE_RANGE");
      return date >= range.startDate && date <= range.endDate;
    }),
  );
}

function isRuleActiveOn(rule: RegimenRule, date: string, startDate: string): boolean {
  if (!rule.isActive || date < startDate || (rule.endDate && date > rule.endDate)) return false;
  if (rule.stoppedFrom && date >= rule.stoppedFrom) return false;
  if (isWithinPause(rule, date)) return false;
  if (rule.daysOfWeek && !rule.daysOfWeek.includes(parseDate(date).getUTCDay())) return false;
  if (!rule.cycle) return true;
  const { onDays, offDays, repeatUntil, repeatCount } = rule.cycle;
  if (!Number.isInteger(onDays) || onDays <= 0 || !Number.isInteger(offDays) || offDays < 0) {
    throw new Error("INVALID_CYCLE");
  }
  if (repeatUntil && date > repeatUntil) return false;
  const elapsed = daysBetween(startDate, date);
  const cycleLength = onDays + offDays;
  if (repeatCount !== undefined && Math.floor(elapsed / cycleLength) >= repeatCount) return false;
  return elapsed % cycleLength < onDays;
}

function validateRule(rule: RegimenRule): void {
  parseDate(rule.startDate);
  if (rule.endDate) {
    parseDate(rule.endDate);
    if (rule.endDate < rule.startDate) throw new Error(`INVALID_RULE_RANGE: ${rule.id}`);
  }
  if (rule.stoppedFrom) parseDate(rule.stoppedFrom);
  if (!Number.isFinite(rule.doseAmount) || rule.doseAmount <= 0) throw new Error("INVALID_DOSE");
  if (!rule.doseUnit.trim()) throw new Error("INVALID_DOSE_UNIT");
  if (rule.timesPerDay !== rule.reminderTimes.length || rule.timesPerDay < 1) {
    throw new Error(`REMINDER_TIME_CONFIRMATION_REQUIRED: ${rule.id}`);
  }
  rule.reminderTimes.forEach(assertTime);
}

export function generateOccurrences(input: GenerateOccurrencesInput): DoseOccurrenceDraft[] {
  parseDate(input.rangeStart);
  parseDate(input.rangeEnd);
  assertTimezone(input.timezone);
  if (input.rangeEnd < input.rangeStart) throw new Error("INVALID_GENERATION_RANGE");
  const now = input.generatedAt ?? new Date().toISOString();
  const ruleMap = new Map(input.rules.map((rule) => [rule.id, rule]));
  const occurrences = new Map<string, DoseOccurrenceDraft>();

  for (const rule of [...input.rules].sort((a, b) => a.phaseOrder - b.phaseOrder)) {
    validateRule(rule);
    const startDate = effectiveStart(rule, ruleMap);
    for (let date = input.rangeStart; date <= input.rangeEnd; date = addDays(date, 1)) {
      if (!isRuleActiveOn(rule, date, startDate)) continue;
      for (const time of [...new Set(rule.reminderTimes)].sort()) {
        const key = `${input.userId}|${input.planVersion}|${rule.id}|${date}|${time}`;
        if (occurrences.has(key)) continue;
        occurrences.set(key, {
          id: key,
          idempotencyKey: key,
          userId: input.userId,
          planId: input.planId,
          planVersion: input.planVersion,
          medicationId: rule.medicationId,
          ruleId: rule.id,
          localDate: date,
          scheduledAt: localDateTimeToIso(date, time, input.timezone),
          scheduledLocalTime: time,
          status: "pending",
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }
  return [...occurrences.values()].sort(
    (a, b) => a.scheduledAt.localeCompare(b.scheduledAt) || a.id.localeCompare(b.id),
  );
}

export function regenerateFutureOccurrences(input: RegenerateFutureInput): DoseOccurrence[] {
  parseDate(input.effectiveFrom);
  const now = input.generatedAt ?? new Date().toISOString();
  const preserved = input.existingOccurrences.filter(
    (item) => item.localDate < input.effectiveFrom || CLOSED_STATUSES.has(item.status),
  );
  const cancelled = input.existingOccurrences
    .filter((item) => item.localDate >= input.effectiveFrom && !CLOSED_STATUSES.has(item.status))
    .map((item) => ({ ...item, status: "cancelled" as const, updatedAt: now }));
  const generated = generateOccurrences({
    ...input,
    rangeStart: input.effectiveFrom,
    generatedAt: now,
  });
  const byId = new Map<string, DoseOccurrence>();
  for (const occurrence of [...preserved, ...cancelled, ...generated])
    byId.set(occurrence.id, occurrence);
  return [...byId.values()].sort(
    (a, b) => a.scheduledAt.localeCompare(b.scheduledAt) || a.id.localeCompare(b.id),
  );
}
