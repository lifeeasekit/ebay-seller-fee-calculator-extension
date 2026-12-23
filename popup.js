const $ = id => document.getElementById(id);
const usd = c => (c < 0 ? "-" : "") + "$" + (Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MONEY = ["price", "shipping", "cost", "postage", "tax"];

function cents(id) {
  const t = $(id).value.trim().replace(/[$,\s]/g, "");
  if (t === "") return 0;
  if (!/^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(t)) return NaN;
  const n = Math.round(Number(t) * 100);
  return n <= 100000000 ? n : NaN;
}
function adRate() {
  const t = $("ad").value.trim().replace("%", "");
  if (t === "") return 0;
  return /^(\d+\.?\d*|\.\d+)$/.test(t) && Number(t) <= 100 ? Math.round(Number(t) * 10000) : NaN;
}
function note(text, bad) { $("note").textContent = text; $("note").hidden = !text; $("note").classList.toggle("bad", !!bad); }

function fillCategories(keep) {
  const sel = $("category");
  const list = LekFees.categories($("store").value === "1");
  sel.replaceChildren(...list.map(c => new Option(c.label, c.id)));
  sel.value = list.some(c => c.id === keep) ? keep : "most";
}

let hint = "";
function update() {
  const v = Object.fromEntries(MONEY.map(id => [id, cents(id)]));
  v.adRate = adRate(); v.store = $("store").value === "1"; v.category = $("category").value; v.international = $("intl").checked;
  let ok = true;
  for (const id of [...MONEY, "ad"]) {
    const bad = Number.isNaN(id === "ad" ? v.adRate : v[id]);
    $(id).setAttribute("aria-invalid", bad); if (bad) ok = false;
  }
  if (!ok) {
    for (const id of ["profit", "fees", "breakEven", "margin", "fvf", "perOrder", "intlFee", "adFee"]) $(id).textContent = "–";
    return note("Check the marked field: numbers only, for example 24.99.", true);
  }
  const r = LekFees.calculate(v), be = LekFees.breakEven(v), income = v.price + v.shipping;
  $("profit").textContent = usd(r.profit); $("profit").classList.toggle("loss", r.profit < 0);
  $("profitLabel").textContent = r.profit < 0 ? "Your loss" : "Your profit";
  $("fees").textContent = usd(r.fees);
  $("breakEven").textContent = be === null ? "None" : usd(be);
  $("margin").textContent = income > 0 ? (r.profit / income * 100).toFixed(1) + "%" : "–";
  $("fvf").textContent = usd(r.finalValue); $("perOrder").textContent = usd(r.perOrder);
  $("intlFee").textContent = usd(r.international); $("adFee").textContent = usd(r.ads);
  note(hint);
  try { localStorage.setItem("lek", JSON.stringify({ store: $("store").value, category: v.category })); } catch (e) { /* settings are optional */ }
}

async function readPage() {
  if (typeof chrome === "undefined" || !chrome.tabs) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let url; try { url = new URL(tab.url); } catch (e) { return; }
  if (!/^(www\.)?ebay\.com$/.test(url.hostname) || !url.pathname.startsWith("/itm/")) return;
  const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readListing });
  const p = res && res.result;
  if (!p || !p.price || p.currency !== "USD") return;
  $("price").value = p.price.toFixed(2);
  hint = "Price taken from this listing. Add your costs.";
  update();
}

const saved = (() => { try { return JSON.parse(localStorage.getItem("lek")) || {}; } catch (e) { return {}; } })();
$("store").value = saved.store === "1" ? "1" : "";
fillCategories(saved.category);
$("checked").textContent = LekFees.CHECKED;
$("form").addEventListener("submit", e => e.preventDefault());
$("price").addEventListener("input", () => { hint = ""; });
$("form").addEventListener("input", update);
$("store").addEventListener("change", () => { fillCategories($("category").value); update(); });
$("form").addEventListener("focusin", e => { if (e.target.matches("input:not([type=checkbox])")) e.target.select(); });
update();
readPage().catch(() => { /* the calculator still works by hand */ });
