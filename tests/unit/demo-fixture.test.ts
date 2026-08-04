import { describe, expect, it } from "vitest";
import demo from "../../packages/test-fixtures/demo-prescription-2026-08.json";
import type { RegimenRule } from "../../packages/domain/src";
import { generateOccurrences } from "../../packages/schedule-engine/src";

describe("built-in demonstration plan", () => {
  it("generates the confirmed rules from 2026-08-05 through 2026-09-15", () => {
    const confirmed = demo.rules
      .filter((item) => item.reminderTimes.length === item.timesPerDay)
      .map((item): RegimenRule => ({
        ...item,
        planId: "demo-plan",
        isActive: true,
        cycle: "cycle" in item ? item.cycle : undefined,
      }));
    const items = generateOccurrences({
      planId: "demo-plan",
      userId: "demo-user",
      planVersion: 1,
      timezone: demo.timezone,
      rules: confirmed,
      rangeStart: demo.rangeStart,
      rangeEnd: demo.rangeEnd,
      generatedAt: "2026-08-04T12:00:00.000Z",
    });
    const dydrogesterone = items.filter((item) => item.medicationId === "med-dydrogesterone");
    expect(dydrogesterone).toHaveLength(14);
    expect(dydrogesterone[0]?.localDate).toBe("2026-08-19");
    expect(dydrogesterone[dydrogesterone.length - 1]?.localDate).toBe("2026-09-01");
    expect(items.some((item) => item.localDate === "2026-09-15")).toBe(true);
  });

  it("keeps unconfirmed reminder times blocked", () => {
    expect(demo.rules.filter((item) => item.requiresTimeConfirmation)).toHaveLength(2);
    expect(
      demo.rules
        .filter((item) => item.requiresTimeConfirmation)
        .every((item) => item.reminderTimes.length === 0),
    ).toBe(true);
  });
});
