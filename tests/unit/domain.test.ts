import { describe, expect, it } from "vitest";
import {
  ORIGINAL_PRESET,
  computeBatchContribution,
  computeUnitContribution,
  escapeCsvCell,
  formatInr,
  formatIstMinutes,
  toCsvRow,
  validateEventOrdering
} from "@katori/shared";

describe("Economics model (Section 09 exact verification)", () => {
  const base = {
    foodPriceInr: 44,
    dropFeeInr: 5,
    partnerPayoutInr: 38,
    variableCostInr: 2,
    fixedBatchCostInr: 90
  };

  it("computes student price, partner payout, unit contribution and break-even of 10", () => {
    const unit = computeUnitContribution(base);
    expect(unit.totalStudentPriceInr).toBe(49);
    expect(unit.platformFoodRetainInr).toBe(6);
    expect(unit.unitContributionBeforeFixedInr).toBe(9);
    expect(unit.breakEvenBowls).toBe(10);
  });

  it("matches exact contribution values at 10, 12, 15 and cancelled", () => {
    expect(computeBatchContribution(base, 0, 0).netContributionInr).toBe(0);
    expect(computeBatchContribution(base, 0, 0).isDispatched).toBe(false);
    expect(computeBatchContribution(base, 10, 10).netContributionInr).toBe(0);
    expect(computeBatchContribution(base, 12, 12).netContributionInr).toBe(18);
    expect(computeBatchContribution(base, 15, 15).netContributionInr).toBe(45);
  });

  it("raises break-even to 14 when fixed batch cost rises to ₹120", () => {
    const unit = computeUnitContribution({ ...base, fixedBatchCostInr: 120 });
    expect(unit.breakEvenBowls).toBe(14);
  });

  it("computes no-show risk: 10 prepared, 9 paid = -₹47", () => {
    const res = computeBatchContribution(base, 10, 9);
    expect(res.netContributionInr).toBe(-47);
    expect(formatInr(res.netContributionInr)).toBe("−₹47");
  });

  it("returns null break-even when unit contribution is zero or negative", () => {
    const res = computeUnitContribution({ ...base, partnerPayoutInr: 47 });
    expect(res.breakEvenBowls).toBeNull();
  });
});

describe("Timing & formatting helpers", () => {
  it("validates event ordering for original preset", () => {
    expect(validateEventOrdering(ORIGINAL_PRESET)).toEqual({ ok: true });
  });

  it("rejects inverted cutoff / prep deadline", () => {
    const res = validateEventOrdering({
      ...ORIGINAL_PRESET,
      cutoffMin: 19 * 60 + 20,
      prepDeadlineMin: 19 * 60 + 10
    });
    expect(res.ok).toBe(false);
  });

  it("formats IST minutes cleanly", () => {
    expect(formatIstMinutes(18 * 60 + 44)).toBe("6:44 pm");
    expect(formatIstMinutes(18 * 60 + 45)).toBe("6:45 pm");
    expect(formatIstMinutes(19 * 60 + 20)).toBe("7:20 pm");
  });
});

describe("Spreadsheet-safe CSV escaping", () => {
  it("neutralises formula injection characters", () => {
    expect(escapeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell("-10")).toBe("'-10");
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("quotes commas and embedded quotes properly", () => {
    expect(toCsvRow(["a,b", 'say "hi"', "plain"])).toBe('"a,b","say ""hi""",plain');
  });
});

