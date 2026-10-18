import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import * as U from "../src/lib/units.js";
import * as LP from "../src/lib/loadProfiles.js";
import { formatPR } from "../src/lib/prRecords.js";
import { calculateDotsScore } from "../src/lib/profile.js";
import { resetEnv, sweep } from "./helpers.mjs";

beforeEach(resetEnv);

describe("formatting", () => {
  test("kg and lb round trips", () => {
    const lb60 = U.fromDisplay(60, "kg");
    assert.equal(U.formatWeight(lb60, "kg"), "60 kg");
    assert.equal(U.toInputValue(lb60, "kg"), "60");
    assert.equal(U.formatWeight(U.fromDisplay(102.5, "kg"), "kg"), "102.5 kg");
    assert.equal(U.formatWeight(135, "kg"), "61.23 kg");
    assert.equal(U.formatWeight(U.fromDisplay(100, "kg"), "lbs"), "220.46 lb");
    assert.equal(U.formatWeight(185, "lbs"), "185 lb");
    assert.equal(U.formatWeight(102.5, "lbs", { unit: false }), "102.5");
    assert.equal(U.formatVolume(U.fromDisplay(12345.4, "kg"), "kg"), "12,345 kg");
  });

  test("unit labels", () => {
    assert.equal(U.unitLabel("lbs"), "lb");
    assert.equal(U.unitLabel("kg"), "kg");
    assert.equal(U.unitLabel(undefined), "lb");
  });

  test("units default to lbs with no profile", () => assert.equal(U.getUnits(), "lbs"));

  test("formatPR", () => {
    assert.equal(formatPR({ weight: U.fromDisplay(100, "kg"), reps: 3 }, "kg"), "PR 100 kg x 3");
    assert.equal(formatPR({ weight: 225, reps: 3 }, "lbs"), "PR 225 lb x 3");
  });
});

describe("input parsing", () => {
  test("empty and invalid input", () => {
    assert.equal(U.fromInputValue("", "kg"), "");
    assert.equal(U.fromInputValue("abc", "kg"), "");
    assert.equal(U.fromInputValue("1e400", "kg"), "");
    assert.equal(U.fromInputValue("-5", "kg"), "");
    assert.equal(U.fromInputValue("1,000", "lbs"), "");
  });

  test("valid input", () => {
    assert.ok(Math.abs(U.fromInputValue("100", "kg") - 220.462262) < 1e-5);
    assert.equal(U.fromInputValue("62,5", "kg"), U.fromDisplay(62.5, "kg"));
    assert.equal(U.fromInputValue("80,25", "lbs"), 80.25);
    assert.equal(U.fromInputValue("0", "kg"), 0);
    assert.equal(U.toInputValue(0, "kg"), "");
  });

  test("fromDisplay clamps and tolerates junk", () => {
    assert.equal(U.fromDisplay(-5, "kg"), 0);
    assert.equal(U.fromDisplay("-5", "kg"), 0);
    assert.equal(U.fromDisplay("", "kg"), 0);
    assert.equal(U.fromDisplay(null, "kg"), 0);
    assert.equal(U.fromDisplay(undefined, "kg"), 0);
    assert.equal(U.fromDisplay("102.5", "lbs"), 102.5);
  });
});

describe("coach weights", () => {
  test("every 0.25 kg step survives the lb round trip", () => {
    const weights = [];
    for (let kg = 0.25; kg <= 400; kg += 0.25) weights.push(kg);
    const count = sweep(
      weights,
      (kg) => `${kg} kg`,
      (kg) => {
        const lb = U.fromDisplay(kg, "kg");
        assert.equal(U.displayNumber(lb, "kg"), kg);
        assert.equal(LP.toCoachWeight(lb, "kg"), kg);
      },
    );
    assert.equal(count, 1600);
  });

  test("lb-logged weights snap to the kg plate step", () => {
    assert.equal(LP.toCoachWeight(185, "kg"), 85);
    assert.equal(LP.toCoachWeight(135, "kg"), 60);
    assert.equal(LP.toCoachWeight(U.fromDisplay(100, "kg"), "lbs"), 220);
    assert.equal(LP.toCoachWeight(102.5, "lbs"), 102.5);
  });
});

describe("DOTS is independent of display units", () => {
  test("male, 80 kg bodyweight, 500 kg total", () => {
    const dots = calculateDotsScore({
      totalLb: U.fromDisplay(500, "kg"),
      bodyweightLb: U.fromDisplay(80, "kg"),
      sex: "male",
    });
    assert.equal(dots, 344.8); // hand-computed: 500 * 500 / 725.11
  });

  test("no total -> null", () => {
    assert.equal(calculateDotsScore({ totalLb: 0, bodyweightLb: 100, sex: "male" }), null);
  });

  test("female, 60 kg bodyweight, 300 kg total is in a plausible range", () => {
    const dots = calculateDotsScore({
      totalLb: U.fromDisplay(300, "kg"),
      bodyweightLb: U.fromDisplay(60, "kg"),
      sex: "female",
    });
    assert.ok(dots > 300 && dots < 360, String(dots));
  });
});
