/**
 * Owner job-margin math.
 * Price is job feet times the price per foot. No footage rounding,
 * no dollar rounding, no front buffer, and no manual price override.
 * Money is integer cents.
 */

export const BOX_COVER_FT = { single: 120, dual: 240 };

export const BOX_PRICE = { single: "189.83", dual: "220.59", other: "" };

export const DEFAULTS = {
  feet: "",
  pricePerFoot: "30",
  materialsPerFoot: "11",
  supplies: [{ id: "row-1", type: "dual", qty: "1", unitPrice: "220.59", name: "" }],
  shippingMode: "perFoot",
  shippingPerFoot: "1",
  shippingFlat: "",
  rentalOn: true,
  rentalMode: "flat",
  rentalFlat: "400",
  rentalPerFoot: "",
  laborPerFoot: "2",
  techs: "2",
  cac: "300",
  overheadPct: "0",
  warrantyPct: "0",
  otherCosts: "0",
  materialsGreen: "25",
  materialsYellow: "40",
  profitGreen: "20",
  profitYellow: "15",
};

export function blankState() {
  return JSON.parse(JSON.stringify(DEFAULTS));
}

function num(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (value == null) return 0;
  const s = String(value).trim().replace(/[$,\s]/g, "");
  if (s === "" || s === "-" || s === "." || s === "-." || s === "+") return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function moneyCents(value) {
  return Math.max(0, Math.round(num(value) * 100));
}

function nonneg(value) {
  return Math.max(0, num(value));
}

export function formatMoney(cents, mode = "auto") {
  const rounded = Math.round(Number(cents) || 0);
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  const body = dollars.toLocaleString("en-US");
  if (mode === "always" || rem !== 0) return `${sign}$${body}.${String(rem).padStart(2, "0")}`;
  return `${sign}$${body}`;
}

export function formatPct(pct) {
  if (pct == null || !Number.isFinite(pct)) return "—";
  return `${pct.toFixed(1)}%`;
}

function pctOf(partCents, priceCents) {
  if (!priceCents) return null;
  return Math.round((partCents / priceCents) * 1000) / 10;
}

function feetText(feet) {
  const n = Math.round(feet * 1000) / 1000;
  return String(n);
}

function qtyText(qty) {
  const n = Math.round(qty * 1000) / 1000;
  return String(n);
}

function powerDetail(supplies) {
  const parts = [];
  for (const row of supplies) {
    const qty = nonneg(row.qty);
    if (qty <= 0) continue;
    let name = "Other";
    if (row.type === "single") name = "single";
    else if (row.type === "dual") name = "dual";
    else name = String(row.name || "").trim() || "Other";
    parts.push(`${qtyText(qty)} ${name}`);
  }
  return parts.join(", ");
}

/**
 * @param {object} input form state. Numbers or numeric strings.
 */
export function quote(input) {
  const src = input || {};
  const feet = nonneg(src.feet);
  const priceRate = moneyCents(src.pricePerFoot);
  const priceCents = Math.round(feet * priceRate);

  const materialsRate = moneyCents(src.materialsPerFoot);
  const materialsCents = Math.round(feet * materialsRate);

  const supplies = Array.isArray(src.supplies) ? src.supplies : [];
  let powerCents = 0;
  let coverageFt = 0;
  for (const row of supplies) {
    const qty = nonneg(row && row.qty);
    powerCents += Math.round(qty * moneyCents(row && row.unitPrice));
    const cover = BOX_COVER_FT[row && row.type] || 0;
    coverageFt += qty * cover;
  }

  const shipRate = moneyCents(src.shippingPerFoot);
  const shippingCents = src.shippingMode === "flat"
    ? moneyCents(src.shippingFlat)
    : Math.round(feet * shipRate);

  const laborRate = moneyCents(src.laborPerFoot);
  const techs = nonneg(src.techs);
  const laborCents = Math.round(feet * laborRate * techs);

  let rentalCents = 0;
  if (src.rentalOn) {
    rentalCents = src.rentalMode === "perFoot"
      ? Math.round(feet * moneyCents(src.rentalPerFoot))
      : moneyCents(src.rentalFlat);
  }

  const cacCents = moneyCents(src.cac);
  const overheadCents = Math.round(priceCents * nonneg(src.overheadPct) / 100);
  const warrantyCents = Math.round(priceCents * nonneg(src.warrantyPct) / 100);
  const otherCents = moneyCents(src.otherCosts);

  const totalMaterialsCents = materialsCents + powerCents + shippingCents;
  const totalCostsCents = totalMaterialsCents + laborCents + rentalCents + cacCents + overheadCents + warrantyCents + otherCents;
  const profitCents = priceCents - totalCostsCents;
  const grossCents = priceCents - totalMaterialsCents - laborCents - rentalCents;

  const line = (key, label, cents, extra = {}) => ({
    key,
    label,
    cents,
    pct: pctOf(cents, priceCents),
    ...extra,
  });

  const ft = feetText(feet);
  const materialsDetail = feet > 0 ? `${ft} ft × ${formatMoney(materialsRate, "always")}` : "";
  const shippingDetail = src.shippingMode === "flat"
    ? "Flat"
    : (feet > 0 ? `${ft} ft × ${formatMoney(shipRate, "always")}` : "");
  const laborDetail = feet > 0 ? `${ft} ft × ${formatMoney(laborRate, "always")} × ${qtyText(techs)}` : "";
  const rentalDetail = !src.rentalOn
    ? "Off"
    : (src.rentalMode === "perFoot"
      ? (feet > 0 ? `${ft} ft × ${formatMoney(moneyCents(src.rentalPerFoot), "always")}` : "")
      : "Flat");

  return {
    feet,
    priceCents,
    pricePerFootCents: feet > 0 ? Math.round(priceCents / feet) : null,
    materialsCents,
    powerCents,
    shippingCents,
    totalMaterialsCents,
    laborCents,
    rentalCents,
    cacCents,
    overheadCents,
    warrantyCents,
    otherCents,
    totalCostsCents,
    profitCents,
    profitPerFootCents: feet > 0 ? Math.round(profitCents / feet) : null,
    grossCents,
    materialsPct: pctOf(totalMaterialsCents, priceCents),
    totalCostsPct: pctOf(totalCostsCents, priceCents),
    profitPct: pctOf(profitCents, priceCents),
    grossPct: pctOf(grossCents, priceCents),
    coverageFt,
    coverageShort: feet > 0 && coverageFt < feet,
    lines: [
      line("materials", "Materials", materialsCents, { detail: materialsDetail }),
      line("power", "Power supplies", powerCents, { detail: powerDetail(supplies) }),
      line("shipping", "Shipping", shippingCents, { detail: shippingDetail }),
      line("totalMaterials", "Total materials", totalMaterialsCents, { detail: "Materials + power + shipping", sub: true }),
      line("labor", "Labor", laborCents, { detail: laborDetail }),
      line("rental", "Equipment rental", rentalCents, { detail: rentalDetail }),
      line("cac", "CAC", cacCents, { detail: "Cost to acquire the customer" }),
      line("overhead", "Overhead", overheadCents, { detail: "Percent of price" }),
      line("warranty", "Warranty reserve", warrantyCents, { detail: "Percent of price" }),
      line("other", "Other", otherCents),
    ],
  };
}

/** Total materials: at or under greenMax is green, through yellowMax is yellow, over that is red. */
export function materialsFlag(pct, greenMax = 25, yellowMax = 40) {
  if (pct == null || !Number.isFinite(pct)) return "none";
  const green = num(greenMax);
  const yellow = num(yellowMax);
  if (pct <= green) return "green";
  if (pct <= yellow) return "yellow";
  return "red";
}

/** Profit: at or over greenMin is green, down through yellowMin is yellow, under that is red. */
export function profitFlag(pct, greenMin = 20, yellowMin = 15) {
  if (pct == null || !Number.isFinite(pct)) return "none";
  const green = num(greenMin);
  const yellow = num(yellowMin);
  if (pct >= green) return "green";
  if (pct >= yellow) return "yellow";
  return "red";
}
