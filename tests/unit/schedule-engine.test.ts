import { describe, expect, it } from "vitest";
import type { DoseOccurrence, RegimenRule } from "../../packages/domain/src";
import {
  generateOccurrences,
  localDateTimeToIso,
  regenerateFutureOccurrences,
} from "../../packages/schedule-engine/src";

function rule(overrides: Partial<RegimenRule> = {}): RegimenRule {
  return {
    id: "rule-a",
    planId: "plan-1",
    medicationId: "med-a",
    phaseOrder: 1,
    startDate: "2026-08-05",
    doseAmount: 1,
    doseUnit: "片",
    timesPerDay: 1,
    reminderTimes: ["09:00"],
    isActive: true,
    ...overrides,
  };
}

function generate(rules: RegimenRule[], rangeStart = "2026-08-05", rangeEnd = "2026-08-11") {
  return generateOccurrences({
    planId: "plan-1",
    userId: "user-1",
    planVersion: 1,
    timezone: "Asia/Shanghai",
    rules,
    rangeStart,
    rangeEnd,
    generatedAt: "2026-08-04T12:00:00.000Z",
  });
}

describe("generateOccurrences", () => {
  it("generates a daily occurrence", () => {
    expect(generate([rule()])).toHaveLength(7);
  });

  it("generates multiple confirmed times per day", () => {
    const items = generate([rule({ timesPerDay: 2, reminderTimes: ["08:00", "20:00"] })]);
    expect(items).toHaveLength(14);
    expect(items.slice(0, 2).map((item) => item.scheduledLocalTime)).toEqual(["08:00", "20:00"]);
  });

  it("supports a fixed seven-day range", () => {
    expect(generate([rule({ endDate: "2026-08-11" })], "2026-08-01", "2026-08-31")).toHaveLength(7);
  });

  it("applies a 14-day on and 14-day off cycle", () => {
    const items = generate(
      [rule({ startDate: "2026-08-19", cycle: { onDays: 14, offDays: 14 } })],
      "2026-08-05",
      "2026-09-15",
    );
    expect(items).toHaveLength(14);
    expect(items[items.length - 1]?.localDate).toBe("2026-09-01");
    expect(items.some((item) => item.localDate === "2026-09-02")).toBe(false);
  });

  it("applies phase dependency before scheduling", () => {
    const first = rule({ id: "first", startDate: "2026-08-05" });
    const second = rule({
      id: "second",
      medicationId: "med-b",
      phaseOrder: 2,
      dependsOnRuleId: "first",
      offsetDays: 14,
      startDate: "2026-08-05",
    });
    const items = generate([second, first], "2026-08-05", "2026-08-20");
    expect(items.filter((item) => item.ruleId === "second")[0]?.localDate).toBe("2026-08-19");
  });

  it("crosses August into September", () => {
    const items = generate([rule()], "2026-08-30", "2026-09-02");
    expect(items.map((item) => item.localDate)).toEqual([
      "2026-08-30",
      "2026-08-31",
      "2026-09-01",
      "2026-09-02",
    ]);
  });

  it("crosses into the next year", () => {
    const items = generate([rule({ startDate: "2026-12-30" })], "2026-12-30", "2027-01-02");
    expect(items).toHaveLength(4);
    expect(items[items.length - 1]?.localDate).toBe("2027-01-02");
  });

  it("includes leap day without correcting dates", () => {
    const items = generate([rule({ startDate: "2028-02-28" })], "2028-02-28", "2028-03-01");
    expect(items.map((item) => item.localDate)).toContain("2028-02-29");
    expect(() => generate([rule({ startDate: "2026-02-29" })])).toThrow("INVALID_DATE");
  });

  it("requires users to confirm every reminder time", () => {
    expect(() => generate([rule({ timesPerDay: 1, reminderTimes: [] })])).toThrow(
      "REMINDER_TIME_CONFIRMATION_REQUIRED",
    );
  });

  it("supports paused date ranges", () => {
    const items = generate([
      rule({ pausedRanges: [{ startDate: "2026-08-07", endDate: "2026-08-09" }] }),
    ]);
    expect(items.map((item) => item.localDate)).toEqual([
      "2026-08-05",
      "2026-08-06",
      "2026-08-10",
      "2026-08-11",
    ]);
  });

  it("supports permanent stop", () => {
    const items = generate([rule({ stoppedFrom: "2026-08-08" })]);
    expect(items[items.length - 1]?.localDate).toBe("2026-08-07");
  });

  it("deduplicates duplicate local times in one rule", () => {
    const items = generate([rule({ timesPerDay: 2, reminderTimes: ["09:00", "09:00"] })]);
    expect(items).toHaveLength(7);
    expect(new Set(items.map((item) => item.idempotencyKey)).size).toBe(7);
  });

  it("converts local calendar time with the configured timezone", () => {
    expect(localDateTimeToIso("2026-08-05", "09:00", "Asia/Shanghai")).toBe(
      "2026-08-05T01:00:00.000Z",
    );
  });
});

describe("regenerateFutureOccurrences", () => {
  it("recalculates a changed start date while preserving completed history", () => {
    const existing = generate([rule()], "2026-08-05", "2026-08-11");
    const completed: DoseOccurrence = {
      ...existing[0]!,
      status: "taken",
      takenAt: "2026-08-05T01:05:00.000Z",
    };
    const updated = regenerateFutureOccurrences({
      planId: "plan-1",
      userId: "user-1",
      planVersion: 2,
      timezone: "Asia/Shanghai",
      rules: [rule({ startDate: "2026-08-08" })],
      rangeStart: "2026-08-05",
      rangeEnd: "2026-08-11",
      effectiveFrom: "2026-08-06",
      existingOccurrences: [completed, ...existing.slice(1)],
      generatedAt: "2026-08-06T00:00:00.000Z",
    });
    expect(updated.find((item) => item.id === completed.id)?.status).toBe("taken");
    expect(updated.filter((item) => item.planVersion === 2)[0]?.localDate).toBe("2026-08-08");
    expect(
      updated
        .filter((item) => item.planVersion === 1 && item.localDate >= "2026-08-06")
        .every((item) => item.status === "cancelled"),
    ).toBe(true);
  });

  it("recalculates a changed reminder time", () => {
    const existing = generate([rule()], "2026-08-05", "2026-08-06");
    const updated = regenerateFutureOccurrences({
      planId: "plan-1",
      userId: "user-1",
      planVersion: 2,
      timezone: "Asia/Shanghai",
      rules: [rule({ reminderTimes: ["10:30"] })],
      rangeStart: "2026-08-05",
      rangeEnd: "2026-08-06",
      effectiveFrom: "2026-08-05",
      existingOccurrences: existing,
      generatedAt: "2026-08-04T12:00:00.000Z",
    });
    expect(
      updated
        .filter((item) => item.planVersion === 2)
        .every((item) => item.scheduledLocalTime === "10:30"),
    ).toBe(true);
  });
});
