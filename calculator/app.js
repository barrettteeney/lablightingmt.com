import {
  BOX_PRICE,
  blankState,
  formatMoney,
  formatPct,
  materialsFlag,
  profitFlag,
  quote,
} from "./margin.js";

const OPEN_KEY = "lab-margin-open-2";
const STATE_KEY = "lab-margin-inputs";
const PASS_HASH = "315801915e7670f4284358659a56a8bcafbbe302f559f1208aed89776b1a51e4";

const NAMES = {
  materials: "Materials",
  power: "Power",
  shipping: "Shipping",
  labor: "Labor",
  rental: "Rental",
  cac: "CAC",
  overhead: "Overhead",
  warranty: "Warranty",
  other: "Other",
  profit: "Profit",
};

const $ = (id) => document.getElementById(id);

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
}
function storageDel(key) {
  try { localStorage.removeItem(key); } catch { /* private mode */ }
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function showGate() {
  document.documentElement.classList.add("gate");
  document.documentElement.classList.remove("ready");
}
function showApp() {
  document.documentElement.classList.add("ready");
  document.documentElement.classList.remove("gate");
}

function loadState() {
  const base = blankState();
  let raw = null;
  try { raw = JSON.parse(storageGet(STATE_KEY) || "null"); } catch { raw = null; }
  if (!raw || typeof raw !== "object") return base;
  const next = { ...base, ...raw };
  next.supplies = Array.isArray(raw.supplies)
    ? raw.supplies.map((row, i) => normalizeRow(row, i))
    : base.supplies;
  if (next.shippingMode !== "flat") next.shippingMode = "perFoot";
  if (next.rentalMode !== "perFoot") next.rentalMode = "flat";
  next.rentalOn = raw.rentalOn === undefined ? base.rentalOn : !!raw.rentalOn;
  return next;
}

function normalizeRow(row, i) {
  const type = row && (row.type === "single" || row.type === "dual" || row.type === "other") ? row.type : "dual";
  return {
    id: row && row.id ? String(row.id) : `row-${i + 1}`,
    type,
    qty: row && row.qty != null ? String(row.qty) : "1",
    unitPrice: row && row.unitPrice != null ? String(row.unitPrice) : (BOX_PRICE[type] || ""),
    name: row && row.name ? String(row.name) : "",
  };
}

function readState() {
  const base = loadState();
  const mode = (id) => $(id).getAttribute("aria-pressed") === "true";
  return {
    ...base,
    feet: $("feet").value,
    pricePerFoot: $("price-per-foot").value,
    materialsPerFoot: $("materials-per-foot").value,
    supplies: readSupplies(),
    shippingMode: mode("ship-flat-btn") ? "flat" : "perFoot",
    shippingPerFoot: $("shipping-per-foot").value,
    shippingFlat: $("shipping-flat").value,
    rentalOn: mode("rent-yes"),
    rentalMode: mode("rent-ft-btn") ? "perFoot" : "flat",
    rentalFlat: $("rental-flat").value,
    rentalPerFoot: $("rental-per-foot").value,
    laborPerFoot: $("labor-per-foot").value,
    techs: $("techs").value,
    cac: $("cac").value,
    overheadPct: $("overhead-pct").value,
    warrantyPct: $("warranty-pct").value,
    otherCosts: $("other-costs").value,
    materialsGreen: $("materials-green").value,
    materialsYellow: $("materials-yellow").value,
    profitGreen: $("profit-green").value,
    profitYellow: $("profit-yellow").value,
  };
}

function readSupplies() {
  return [...document.querySelectorAll(".supply")].map((row) => ({
    id: row.dataset.id,
    type: row.querySelector("[data-field=type]").value,
    qty: row.querySelector("[data-field=qty]").value,
    unitPrice: row.querySelector("[data-field=unitPrice]").value,
    name: row.querySelector("[data-field=name]").value,
  }));
}

function save(state) {
  storageSet(STATE_KEY, JSON.stringify(state));
}

function setPressed(id, on) {
  $(id).setAttribute("aria-pressed", on ? "true" : "false");
}

function fill(state) {
  $("feet").value = state.feet;
  $("price-per-foot").value = state.pricePerFoot;
  $("materials-per-foot").value = state.materialsPerFoot;
  $("shipping-per-foot").value = state.shippingPerFoot;
  $("shipping-flat").value = state.shippingFlat;
  $("rental-flat").value = state.rentalFlat;
  $("rental-per-foot").value = state.rentalPerFoot;
  $("labor-per-foot").value = state.laborPerFoot;
  $("techs").value = state.techs;
  $("cac").value = state.cac;
  $("overhead-pct").value = state.overheadPct;
  $("warranty-pct").value = state.warrantyPct;
  $("other-costs").value = state.otherCosts;
  $("materials-green").value = state.materialsGreen;
  $("materials-yellow").value = state.materialsYellow;
  $("profit-green").value = state.profitGreen;
  $("profit-yellow").value = state.profitYellow;
  applyShipMode(state.shippingMode);
  applyRent(state.rentalOn, state.rentalMode);
}

function applyShipMode(mode) {
  const flat = mode === "flat";
  setPressed("ship-flat-btn", flat);
  setPressed("ship-per-btn", !flat);
  $("ship-flat-field").hidden = !flat;
  $("ship-per-field").hidden = flat;
}

function applyRent(on, mode) {
  setPressed("rent-yes", !!on);
  setPressed("rent-no", !on);
  $("rental-fields").hidden = !on;
  const per = mode === "perFoot";
  setPressed("rent-ft-btn", per);
  setPressed("rent-flat-btn", !per);
  $("rent-ft-field").hidden = !per;
  $("rent-flat-field").hidden = per;
}

function field(label, control) {
  const wrap = document.createElement("label");
  wrap.className = "field";
  const span = document.createElement("span");
  span.className = "lbl";
  span.textContent = label;
  wrap.append(span, control);
  return wrap;
}

function numInput(fieldName, value, mode) {
  const input = document.createElement("input");
  input.dataset.field = fieldName;
  input.inputMode = mode;
  input.autocomplete = "off";
  input.enterKeyHint = "done";
  input.value = value ?? "";
  return input;
}

function renderSupplies(rows) {
  const host = $("supplies");
  host.replaceChildren();
  rows.forEach((row) => host.append(supplyRow(row)));
}

function supplyRow(row) {
  const box = document.createElement("div");
  box.className = "supply";
  box.dataset.id = row.id;

  const select = document.createElement("select");
  select.dataset.field = "type";
  for (const [value, label] of [["single", "Single box"], ["dual", "Dual box"], ["other", "Other"]]) {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label;
    if (row.type === value) opt.selected = true;
    select.append(opt);
  }
  const typeWrap = field("Type", select);
  typeWrap.classList.add("type");

  const name = numInput("name", row.name, "text");
  name.type = "text";
  name.placeholder = "Name";
  const nameWrap = field("Name", name);
  nameWrap.classList.add("name");
  nameWrap.hidden = row.type !== "other";

  const qtyWrap = field("Qty", numInput("qty", row.qty, "decimal"));
  const priceWrap = field("Unit price", numInput("unitPrice", row.unitPrice, "decimal"));

  const ext = document.createElement("p");
  ext.className = "ext";
  ext.dataset.ext = "";

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove";
  remove.textContent = "Remove";
  remove.addEventListener("click", () => {
    box.remove();
    refresh();
  });

  select.addEventListener("change", () => {
    const type = select.value;
    box.querySelector("[data-field=unitPrice]").value = BOX_PRICE[type] ?? "";
    nameWrap.hidden = type !== "other";
    refresh();
  });

  box.append(typeWrap, nameWrap, qtyWrap, priceWrap, ext, remove);
  return box;
}

function flagWord(kind, flag) {
  if (flag === "none") return "";
  if (kind === "materials") return flag === "green" ? "OK" : flag === "yellow" ? "Watch" : "High";
  return flag === "green" ? "OK" : flag === "yellow" ? "Tight" : "Low";
}

function paintOutputs(state) {
  const q = quote(state);
  const matFlag = materialsFlag(q.materialsPct, state.materialsGreen, state.materialsYellow);
  const pFlag = profitFlag(q.profitPct, state.profitGreen, state.profitYellow);

  $("sum-price").textContent = formatMoney(q.priceCents);
  $("sum-rate").textContent = q.pricePerFootCents == null ? "— / ft" : `${formatMoney(q.pricePerFootCents)} / ft`;
  $("sum-profit").textContent = formatMoney(q.profitCents);
  const profitMeta = $("sum-profit-meta");
  const per = q.profitPerFootCents == null ? "" : ` · ${formatMoney(q.profitPerFootCents)} / ft`;
  profitMeta.innerHTML = "";
  const flag = document.createElement("span");
  flag.id = "sum-profit-flag";
  flag.dataset.flag = pFlag;
  flag.textContent = `${formatPct(q.profitPct)} ${flagWord("profit", pFlag)}`.trim();
  profitMeta.append(flag, document.createTextNode(per));

  const mat = $("sum-mat");
  mat.dataset.flag = matFlag;
  mat.textContent = `${formatPct(q.materialsPct)} ${flagWord("materials", matFlag)}`.trim();

  const coverage = $("coverage");
  if (q.coverageShort) {
    const covered = Math.round(q.coverageFt * 10) / 10;
    coverage.hidden = false;
    coverage.textContent = `Boxes cover ${covered} ft. This job is ${q.feet} ft.`;
  } else {
    coverage.hidden = true;
    coverage.textContent = "";
  }

  for (const row of document.querySelectorAll(".supply")) {
    const qty = Number(String(row.querySelector("[data-field=qty]").value).replace(/[$,\s]/g, "")) || 0;
    const unit = Math.round((Number(String(row.querySelector("[data-field=unitPrice]").value).replace(/[$,\s]/g, "")) || 0) * 100);
    row.querySelector("[data-ext]").textContent = formatMoney(Math.round(Math.max(0, qty) * Math.max(0, unit)), "always");
  }

  const lines = $("lines");
  lines.replaceChildren();
  for (const line of q.lines) {
    const el = document.createElement("div");
    el.className = "line" + (line.sub ? " sub" : "");
    el.dataset.line = line.key;
    const name = document.createElement("span");
    name.className = "line-name";
    name.textContent = line.label;
    if (line.detail) {
      const detail = document.createElement("span");
      detail.className = "detail";
      detail.textContent = line.detail;
      name.append(detail);
    }
    const amt = document.createElement("span");
    amt.className = "line-amt";
    amt.dataset.amt = "";
    amt.textContent = formatMoney(line.cents, "always");
    const pct = document.createElement("span");
    pct.className = "line-pct";
    pct.dataset.pct = "";
    pct.textContent = formatPct(line.pct);
    if (line.key === "totalMaterials") pct.dataset.flag = matFlag;
    el.append(name, amt, pct);
    lines.append(el);
  }

  $("total-costs").textContent = formatMoney(q.totalCostsCents, "always");
  $("total-costs-pct").textContent = formatPct(q.totalCostsPct);
  $("profit").textContent = formatMoney(q.profitCents, "always");
  const profitPct = $("profit-pct");
  profitPct.textContent = formatPct(q.profitPct);
  profitPct.dataset.flag = pFlag;
  $("profit-detail").textContent = q.profitPerFootCents == null
    ? ""
    : `${formatMoney(q.profitPerFootCents, "always")} per foot`;
  $("gross").textContent = formatMoney(q.grossCents, "always");
  $("gross-pct").textContent = formatPct(q.grossPct);

  paintBar(q);
}

function paintBar(q) {
  const parts = [
    ["materials", q.materialsCents],
    ["power", q.powerCents],
    ["shipping", q.shippingCents],
    ["labor", q.laborCents],
    ["rental", q.rentalCents],
    ["cac", q.cacCents],
    ["overhead", q.overheadCents],
    ["warranty", q.warrantyCents],
    ["other", q.otherCents],
  ];
  if (q.profitCents > 0) parts.push(["profit", q.profitCents]);
  const shown = parts.filter(([, cents]) => cents > 0);
  const bar = $("bar");
  const legend = $("legend");
  bar.replaceChildren();
  legend.replaceChildren();
  const bits = [];
  for (const [key, cents] of shown) {
    const slice = document.createElement("i");
    slice.dataset.k = key;
    slice.style.flex = `${cents} 1 0`;
    bar.append(slice);
    const item = document.createElement("span");
    const swatch = document.createElement("b");
    swatch.dataset.k = key;
    const share = q.priceCents ? Math.round((cents / q.priceCents) * 1000) / 10 : null;
    item.append(swatch, document.createTextNode(`${NAMES[key]} ${formatPct(share)}`));
    legend.append(item);
    bits.push(`${NAMES[key]} ${formatMoney(cents)}`);
  }
  bar.setAttribute("aria-label", bits.length ? `Price split. ${bits.join(", ")}.` : "Price split.");

  const short = $("shortfall");
  if (q.priceCents > 0 && q.profitCents < 0) {
    short.hidden = false;
    short.textContent = `Costs are ${formatMoney(-q.profitCents, "always")} over the price.`;
  } else {
    short.hidden = true;
    short.textContent = "";
  }
}

function refresh() {
  const state = readState();
  save(state);
  paintOutputs(state);
}

function paint() {
  const state = loadState();
  fill(state);
  renderSupplies(state.supplies);
  paintOutputs(state);
}

function bind() {
  $("calc").addEventListener("input", refresh);
  for (const id of ["materials-green", "materials-yellow", "profit-green", "profit-yellow"]) {
    $(id).addEventListener("input", refresh);
  }
  $("calc").addEventListener("submit", (e) => e.preventDefault());
  $("add-row").addEventListener("click", () => {
    const state = readState();
    state.supplies.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `row-${Date.now()}`,
      type: "dual",
      qty: "1",
      unitPrice: BOX_PRICE.dual,
      name: "",
    });
    save(state);
    renderSupplies(state.supplies);
    paintOutputs(state);
  });
  $("ship-per-btn").addEventListener("click", () => { applyShipMode("perFoot"); refresh(); });
  $("ship-flat-btn").addEventListener("click", () => { applyShipMode("flat"); refresh(); });
  $("rent-yes").addEventListener("click", () => { applyRent(true, readState().rentalMode); refresh(); });
  $("rent-no").addEventListener("click", () => { applyRent(false, readState().rentalMode); refresh(); });
  $("rent-flat-btn").addEventListener("click", () => { applyRent(true, "flat"); refresh(); });
  $("rent-ft-btn").addEventListener("click", () => { applyRent(true, "perFoot"); refresh(); });
  $("reset").addEventListener("click", () => {
    if (!confirm("Reset every rate and this job to the defaults?")) return;
    const state = blankState();
    save(state);
    fill(state);
    renderSupplies(state.supplies);
    paintOutputs(state);
    $("feet").focus();
  });
  $("see-split").addEventListener("click", () => {
    $("split").scrollIntoView({ behavior: "smooth" });
  });
  $("lock").addEventListener("click", () => {
    storageDel(OPEN_KEY);
    showGate();
    $("pass").value = "";
    $("gate-error").hidden = true;
    $("pass").focus();
  });
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.inputMode === "decimal" && t.id !== "pass") t.select();
  });

  $("gate-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const typed = $("pass").value.normalize("NFKC").trim().toLowerCase();
    let hash = "";
    try { hash = await sha256(typed); } catch { hash = ""; }
    if (!typed || hash !== PASS_HASH) {
      $("gate-error").hidden = false;
      $("pass").focus();
      return;
    }
    storageSet(OPEN_KEY, "1");
    $("gate-error").hidden = true;
    $("pass").value = "";
    paint();
    showApp();
    $("feet").focus();
  });
}

bind();
if (storageGet(OPEN_KEY) === "1") {
  paint();
  showApp();
} else {
  showGate();
}
