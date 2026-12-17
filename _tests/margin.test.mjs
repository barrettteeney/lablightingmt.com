/**
 * Owner margin checks. Run from the repo root:
 *   node _tests/margin.test.mjs
 */
import assert from "node:assert/strict";
import { quote, materialsFlag, profitFlag, DEFAULTS } from "../calculator/margin.js";

function at(feet, extra = {}) {
  return quote({ ...DEFAULTS, ...extra, feet, supplies: extra.supplies || DEFAULTS.supplies });
}

const job = at(150);
assert.equal(job.priceCents, 450000, "price");
assert.equal(job.materialsCents, 165000, "materials");
assert.equal(job.powerCents, 22059, "power");
assert.equal(job.shippingCents, 15000, "shipping");
assert.equal(job.totalMaterialsCents, 202059, "total materials");
assert.equal(job.materialsPct, 44.9, "materials percent");
assert.equal(job.laborCents, 60000, "labor");
assert.equal(job.rentalCents, 40000, "rental");
assert.equal(job.cacCents, 25000, "cac");
assert.equal(job.overheadCents, 0);
assert.equal(job.warrantyCents, 0);
assert.equal(job.otherCents, 0);
assert.equal(job.totalCostsCents, 327059, "total costs");
assert.equal(job.profitCents, 122941, "profit");
assert.equal(job.profitPct, 27.3, "profit percent");
assert.equal(job.profitPerFootCents, 820, "profit per foot");
assert.equal(job.pricePerFootCents, 3000);
assert.equal(job.grossCents, 147941, "gross = price − materials − power − shipping − labor − rental");
assert.equal(job.grossPct, 32.9);
assert.equal(job.coverageFt, 240);
assert.equal(job.coverageShort, false);
assert.equal(materialsFlag(job.materialsPct, 25, 40), "red");
assert.equal(profitFlag(job.profitPct, 20, 15), "green");

const odd = at(137);
assert.equal(odd.feet, 137);
assert.equal(odd.priceCents, 411000, "137 ft is not rounded");
assert.equal(odd.priceCents, 137 * 3000);
assert.equal(odd.materialsCents, 150700, "materials");
assert.equal(odd.shippingCents, 13700, "shipping");
assert.equal(odd.powerCents, 22059);
assert.equal(odd.totalMaterialsCents, 186459, "total materials");
assert.equal(odd.laborCents, 54800, "labor");
assert.equal(odd.totalCostsCents, 306259, "total costs");
assert.equal(odd.profitCents, 104741, "profit");
assert.equal(odd.profitPct, 25.5, "profit percent");
assert.equal(odd.profitPerFootCents, 765);
assert.equal(profitFlag(odd.profitPct, 20, 15), "green");

assert.equal(at(141).priceCents, 423000, "141 ft stays 141 × $30");

const flatShip = at(150, { shippingMode: "flat", shippingFlat: "80" });
assert.equal(flatShip.shippingCents, 8000);
assert.equal(flatShip.totalMaterialsCents, 165000 + 22059 + 8000);

const noRental = at(150, { rentalOn: false });
assert.equal(noRental.rentalCents, 0);
assert.equal(noRental.totalCostsCents, 327059 - 40000);
assert.equal(noRental.grossCents, 147941 + 40000);

const overhead = at(150, { overheadPct: "10" });
assert.equal(overhead.overheadCents, 45000);
assert.equal(overhead.grossCents, 147941, "overhead is below gross margin");
assert.equal(overhead.profitCents, 122941 - 45000);

const empty = quote(DEFAULTS);
assert.equal(empty.priceCents, 0);
assert.equal(empty.materialsPct, null);
assert.equal(empty.profitPct, null);
assert.equal(empty.coverageShort, false);

assert.equal(at(241).coverageShort, true);
const mixed = at(300, {
  supplies: [
    { type: "single", qty: 1, unitPrice: "189.83" },
    { type: "other", qty: 2, unitPrice: "50", name: "Spare" },
  ],
});
assert.equal(mixed.coverageFt, 120, "other rows do not add coverage");
assert.equal(mixed.powerCents, 18983 + 10000);

assert.equal(materialsFlag(25, 25, 40), "green");
assert.equal(materialsFlag(25.1, 25, 40), "yellow");
assert.equal(materialsFlag(40, 25, 40), "yellow");
assert.equal(materialsFlag(40.1, 25, 40), "red");
assert.equal(profitFlag(20, 20, 15), "green");
assert.equal(profitFlag(19.9, 20, 15), "yellow");
assert.equal(profitFlag(15, 20, 15), "yellow");
assert.equal(profitFlag(14.9, 20, 15), "red");
assert.equal(materialsFlag(null, 25, 40), "none");

console.log("margin checks ok");
