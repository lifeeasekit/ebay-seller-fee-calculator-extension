// eBay US final value fees. Rates are in millionths (136000 = 13.6%), money in cents.
// Same schedule as lifeeasekit.com/tools/ebay-fee-calculator/. Source: eBay Help, "Selling fees" and "Store selling fees".
(function (root) {
  const CHECKED = "December 23, 2026";
  const PER_ORDER = { low: 30, high: 40, threshold: 1000 };
  const INTL = 16500;
  // [id, label, mode, [[up to (cents), rate], ...]]. "marginal": each rate applies to its own slice. "whole": one rate for the full amount.
  const NO_STORE = [
    ["most", "Most categories", "marginal", [[750000, 136000], [null, 23500]]],
    ["books_media", "Books, movies & music (not vinyl)", "marginal", [[750000, 153000], [null, 23500]]],
    ["cards_comics", "Trading cards & comics", "marginal", [[750000, 132500], [null, 23500]]],
    ["coins", "Coins & paper money (not bullion)", "marginal", [[750000, 132500], [null, 23500]]],
    ["bullion", "Bullion", "whole", [[750000, 136000], [null, 70000]]],
    ["handbags", "Women's bags & handbags", "whole", [[200000, 150000], [null, 90000]]],
    ["jewelry", "Jewelry (not watches)", "whole", [[500000, 150000], [null, 90000]]],
    ["watches", "Watches, parts & accessories", "marginal", [[100000, 150000], [750000, 65000], [null, 30000]]],
    ["guitars", "Guitars & basses", "marginal", [[750000, 67000], [null, 23500]]],
    ["athletic_shoes", "Men's & women's athletic shoes", "whole", [[14999, 136000], [null, 80000, "no_per_order"]]]
  ];
  const STORE = [
    ["most", "Most categories", "marginal", [[250000, 127000], [null, 23500]]],
    ["books_media", "Books, movies & music (not vinyl)", "marginal", [[250000, 153000], [null, 23500]]],
    ["cards_comics", "Trading cards & comics", "marginal", [[250000, 123500], [null, 23500]]],
    ["electronics", "Cameras, phones & electronics", "marginal", [[250000, 93500], [null, 23500]]],
    ["computers", "Laptops, tablets & computer parts", "marginal", [[250000, 73500], [null, 23500]]],
    ["networking", "Other computer & networking gear", "marginal", [[250000, 93500], [null, 23500]]],
    ["consoles", "Video game consoles", "marginal", [[250000, 73500], [null, 23500]]],
    ["accessories", "Tech accessories & video games", "marginal", [[250000, 127000], [null, 23500]]],
    ["handbags", "Women's bags & handbags", "whole", [[200000, 130000], [null, 70000]]],
    ["athletic_shoes", "Men's & women's athletic shoes", "whole", [[14999, 127000], [null, 70000, "no_per_order"]]],
    ["jewelry", "Jewelry (not watches)", "whole", [[500000, 130000], [null, 70000]]],
    ["watches", "Watches, parts & accessories", "marginal", [[100000, 125000], [500000, 40000], [null, 30000]]],
    ["coins", "Coins & paper money (not bullion)", "marginal", [[400000, 90000], [null, 23500]]],
    ["bullion", "Bullion", "whole", [[150000, 75000], [1000000, 50000], [null, 45000]]],
    ["stamps", "Stamps", "marginal", [[250000, 97000], [null, 23500]]],
    ["instruments", "Musical instruments & gear", "marginal", [[250000, 103500], [null, 23500]]],
    ["dj_audio", "DJ & pro audio", "marginal", [[250000, 93500], [null, 23500]]],
    ["guitars", "Guitars & basses", "marginal", [[250000, 67000], [null, 23500]]],
    ["motors_parts", "Motors parts, tools & safety", "marginal", [[100000, 115000], [null, 23500]]],
    ["motors_tires", "Motors tires", "marginal", [[100000, 95000], [null, 23500]]],
    ["motors_apparel", "Motors apparel & protective gear", "marginal", [[100000, 127000], [null, 23500]]],
    ["motors_tech", "Motors in-car tech & GPS", "marginal", [[100000, 93500], [null, 23500]]]
  ];
  const round = (cents, rate) => Math.floor((cents * rate + 500000) / 1000000);

  function categories(store) {
    return (store ? STORE : NO_STORE).map(([id, label]) => ({ id, label }));
  }

  function finalValueFee(total, cat) {
    const [, , mode, tiers] = cat;
    const i = tiers.findIndex(([upTo]) => upTo === null || total <= upTo);
    if (mode === "whole") return { fee: round(total, tiers[i][1]), tier: tiers[i] };
    let raw = 0, from = 0;
    for (let k = 0; k <= i; k++) {
      const to = k === i ? total : tiers[k][0];
      raw += (to - from) * tiers[k][1];
      from = to;
    }
    return { fee: Math.floor((raw + 500000) / 1000000), tier: tiers[i] };
  }

  function calculate(v) {
    const list = v.store ? STORE : NO_STORE;
    const cat = list.find(c => c[0] === v.category) || list[0];
    const total = v.price + v.shipping + v.tax;
    const f = finalValueFee(total, cat);
    const waived = f.tier[2] === "no_per_order";
    const perOrder = total <= 0 || waived ? 0 : total <= PER_ORDER.threshold ? PER_ORDER.low : PER_ORDER.high;
    const intl = v.international ? round(total, INTL) : 0;
    const ads = round(total, v.adRate);
    const fees = f.fee + perOrder + intl + ads;
    const profit = v.price + v.shipping - fees - v.postage - v.cost;
    return { total, finalValue: f.fee, perOrder, international: intl, ads, fees, profit };
  }

  // Lowest item price from which the sale makes no loss. Fee steps make profit dip at some
  // thresholds, so each stretch between thresholds is searched on its own, from the top down.
  function breakEven(v) {
    const MAX = 100000000;
    const list = v.store ? STORE : NO_STORE;
    const cat = list.find(c => c[0] === v.category) || list[0];
    const extra = v.shipping + v.tax;
    const at = p => calculate({ ...v, price: p }).profit;
    const cuts = [1 - extra, PER_ORDER.threshold + 1 - extra, ...cat[3].filter(t => t[0] !== null).map(t => t[0] + 1 - extra)]
      .filter(p => p > 0 && p <= MAX);
    const starts = [0, ...new Set(cuts)].sort((a, b) => a - b);
    for (let i = starts.length - 1; i >= 0; i--) {
      let lo = starts[i], hi = i + 1 < starts.length ? starts[i + 1] - 1 : MAX;
      if (at(hi) < at(lo)) return null;
      if (at(hi) < 0) return i === starts.length - 1 ? null : hi + 1;
      if (at(lo) >= 0) continue;
      while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (at(m) >= 0) hi = m; else lo = m; }
      return hi;
    }
    return 0;
  }

  root.LekFees = { CHECKED, categories, calculate, breakEven };
})(typeof globalThis !== "undefined" ? globalThis : this);
