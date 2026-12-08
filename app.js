/* Houston Sneakers — demo storefront. Data: window.CATALOG from data/catalog.js. */
(() => {
  "use strict";

  const DEMO = true;            // the order button only shows the message; it never opens the shop's WhatsApp
  const WA_NUMBER = "";         // set in the real version
  const PAGE = 40;
  const FRESH_MAX = 12;
  const SIZE_RANGE = [36, 37, 38, 39, 40, 41, 42, 43, 44, 45];
  const CLOSE_MS = 200;         // matches the sheet-out animation in styles.css
  // Kaspi 0-0-12: the card shows price / 12 per month from this price up. Confirm the real terms with the shop.
  const KASPI_MONTHS = 12;
  const KASPI_MIN = 5000;
  const ASK_MESSAGE = "Здравствуйте! У меня вопрос по обуви.";
  // Price bands (tenge): a product is in a band when min < price <= max.
  const PRICE_BANDS = [
    { id: "do15", min: 0, max: 15000, label: "до 15 000 ₸" },
    { id: "15-20", min: 15000, max: 20000, label: "15–20 тыс. ₸" },
    { id: "20-25", min: 20000, max: 25000, label: "20–25 тыс. ₸" },
    { id: "ot25", min: 25000, max: Infinity, label: "дороже 25 000 ₸" },
  ];

  const { collections, products } = window.CATALOG;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const money = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
  const fmt = (n) => money.format(n).replace(/\s/g, " ") + " ₸";
  const pct = (p) => (p.o ? Math.round((1 - p.p / p.o) * 100) : 0);
  const newest = products.reduce((m, p) => (p.at > m ? p.at : m), "");
  const newCut = new Date(new Date(newest).getTime() - 7 * 864e5).toISOString().slice(0, 10);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const norm = (s) => s.toLowerCase().replace(/ё/g, "е");
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const brandInName = (p) => norm(p.n).startsWith(norm(p.b));

  /* ---------- state, mirrored in the URL (?c=&b=&pr=&q=&s=) so a filtered view can be shared ---------- */
  const SORTS = ["new", "cheap", "dear", "sale"];
  const colBySlug = new Map(collections.map((c) => [c.slug, c]));
  const params = new URLSearchParams(location.search);
  const state = {
    col: colBySlug.has(params.get("c")) ? colBySlug.get(params.get("c")).id : "all",
    brand: params.get("b") || "all",
    price: PRICE_BANDS.some((b) => b.id === params.get("pr")) ? params.get("pr") : "all",
    q: params.get("q") || "",
    sort: SORTS.includes(params.get("s")) ? params.get("s") : "new",
    shown: PAGE,
  };

  function writeUrl() {
    const p = new URLSearchParams();
    const col = collections.find((c) => c.id === state.col);
    if (col) p.set("c", col.slug);
    if (state.brand !== "all") p.set("b", state.brand);
    if (state.price !== "all") p.set("pr", state.price);
    if (state.q.trim()) p.set("q", state.q.trim());
    if (state.sort !== "new") p.set("s", state.sort);
    if (document.documentElement.dataset.theme === "light") p.set("t", "light");
    const qs = p.toString();
    try { history.replaceState(history.state, "", (qs ? "?" + qs : location.pathname) + location.hash); }
    catch { /* file:// pages may refuse; the page still works */ }
  }

  /* ---------- demo only: dark / light variant toggle (the real site ships one theme) ---------- */
  const themeBtn = $("#themeBtn");
  const syncTheme = () => themeBtn.setAttribute("aria-pressed", String(document.documentElement.dataset.theme === "light"));
  themeBtn.addEventListener("click", () => {
    const light = document.documentElement.dataset.theme !== "light";
    if (light) document.documentElement.dataset.theme = "light"; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem("hs-theme", light ? "light" : "dark"); } catch { /* private mode */ }
    syncTheme(); writeUrl();
  });
  syncTheme();

  /* ---------- hero ---------- */
  $("#statCount").textContent = products.length;
  const pick = (b) => products.filter((p) => p.b === b).sort((x, y) => (x.at < y.at ? 1 : -1))[0];
  $("#heroArt").innerHTML = ["Jordan", "New Balance", "Timberland"].map(pick).filter(Boolean)
    .map((p) => `<img src="${p.t}" alt="" width="400" height="400" decoding="async">`).join("");

  /* ---------- card markup (grid and the "new this week" strip) ---------- */
  function card(p, i, { compact = false } = {}) {
    const d = pct(p);
    const isNew = !compact && p.at >= newCut;          // the strip is all new: no badge needed there
    const badges = [isNew ? `<span class="badge badge--new">NEW</span>` : "", d ? `<span class="badge">−${d}%</span>` : ""].join("");
    const brandLine = !compact;
    const eager = i < 4;
    return `<li><a class="card" href="#p/${encodeURIComponent(p.id)}">
      <div class="card__img"><img src="${p.t}" alt="${esc(p.n)}" width="400" height="400" decoding="async"
        ${eager ? (i < 2 ? 'fetchpriority="high"' : "") : 'loading="lazy"'}>
        <div class="badges">${badges}</div>${p.w && !compact ? `<span class="badge badge--winter" title="Зимняя модель" aria-label="Зимняя модель">❄️</span>` : ""}</div>
      <p class="card__name" translate="no">${esc(p.n)}</p>
      ${brandLine && !brandInName(p) ? `<p class="card__brand" translate="no">${esc(p.b)}</p>` : ""}
      <div class="price"><b>${fmt(p.p)}</b>${p.o ? `<s>${fmt(p.o)}</s>` : ""}</div>
    </a></li>`;
  }

  const fresh = products.filter((p) => p.at >= newCut).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, FRESH_MAX);
  if (fresh.length >= 3) $("#fresh").innerHTML = fresh.map((p, i) => card(p, i + 10, { compact: true })).join("");
  else $(".fresh").hidden = true;

  /* ---------- chips ---------- */
  const COL_ORDER = ["Осень-зима", "-50%", "Jordan and force", "New balance", "On cloud", "Для длительной ходьбы и спорта"];
  const cols = [{ id: "all", name: "Все" }, ...collections.slice().sort((a, b) => COL_ORDER.indexOf(a.name) - COL_ORDER.indexOf(b.name))];
  const colCount = (id) => (id === "all" ? products.length : products.filter((p) => p.c.includes(id)).length);
  $("#cols").innerHTML = cols
    .map((c) => {
      const label = c.name === "Осень-зима" ? "❄️ Осень-зима" : c.name === "Для длительной ходьбы и спорта" ? "Бег и ходьба" : c.name;
      const sale = c.name === "-50%" ? " chip--sale" : "";
      return `<button class="chip${sale}" data-col="${c.id}" aria-pressed="${c.id === state.col}">${esc(label)}<small>${colCount(c.id)}</small></button>`;
    })
    .join("");

  const brandCounts = {};
  products.forEach((p) => (brandCounts[p.b] = (brandCounts[p.b] || 0) + 1));
  const brands = Object.keys(brandCounts).filter((b) => b !== "Другие").sort((a, b) => brandCounts[b] - brandCounts[a]);
  if (brandCounts["Другие"]) brands.push("Другие");
  if (state.brand !== "all" && !brandCounts[state.brand]) state.brand = "all";
  $("#brands").innerHTML = ["all", ...brands]
    .map((b) => `<button class="chip" data-brand="${esc(b)}" aria-pressed="${b === state.brand}" translate="no">${b === "all" ? "Все бренды" : esc(b)}</button>`)
    .join("");
  const inBand = (p, id) => { const b = PRICE_BANDS.find((x) => x.id === id); return p.p > b.min && p.p <= b.max; };
  $("#prices").innerHTML = [{ id: "all", label: "Любая цена" }, ...PRICE_BANDS]
    .map((b) => ({ ...b, n: b.id === "all" ? 0 : products.filter((p) => inBand(p, b.id)).length }))
    .filter((b) => b.id === "all" || b.n > 0)
    .map((b) => `<button class="chip" data-price="${b.id}" aria-pressed="${b.id === state.price}">${b.label}${b.n ? `<small>${b.n}</small>` : ""}</button>`)
    .join("");
  $("#q").value = state.q;
  $("#sort").value = state.sort;

  /* ---------- filtering ---------- */
  const haystack = new Map(products.map((p) => [p, norm(`${p.n} ${p.b} ${p.d} ${(p.s || []).join(" ")}`)]));

  function filtered() {
    const words = norm(state.q).split(/\s+/).filter(Boolean);
    const list = products.filter(
      (p) =>
        (state.col === "all" || p.c.includes(state.col)) &&
        (state.brand === "all" || p.b === state.brand) &&
        (state.price === "all" || inBand(p, state.price)) &&
        words.every((w) => haystack.get(p).includes(w))
    );
    const by = {
      new: (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0),
      cheap: (a, b) => a.p - b.p,
      dear: (a, b) => b.p - a.p,
      sale: (a, b) => pct(b) - pct(a),
    }[state.sort];
    return list.slice().sort(by);
  }

  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
  };

  function render() {
    const list = filtered();
    $("#grid").innerHTML = list.slice(0, state.shown).map((p, i) => card(p, i)).join("");
    $("#empty").hidden = list.length > 0;
    $("#more").hidden = list.length <= state.shown;
    $("#more").textContent = `Показать ещё ${Math.min(PAGE, list.length - state.shown)} из ${list.length - state.shown}`;
    $("#count").textContent = `${list.length} ${plural(list.length, "модель", "модели", "моделей")}`;
  }

  function update() {
    state.shown = PAGE;
    writeUrl();
    render();
  }
  const press = (attr, value) => $$(`[${attr}]`).forEach((x) => x.setAttribute("aria-pressed", x.getAttribute(attr) === value));

  $("#cols").addEventListener("click", (e) => {
    const b = e.target.closest("[data-col]");
    if (!b) return;
    state.col = b.dataset.col;
    press("data-col", state.col);
    update();
  });
  $("#brands").addEventListener("click", (e) => {
    const b = e.target.closest("[data-brand]");
    if (!b) return;
    state.brand = b.dataset.brand;
    press("data-brand", state.brand);
    update();
  });
  $("#prices").addEventListener("click", (e) => {
    const b = e.target.closest("[data-price]");
    if (!b) return;
    state.price = b.dataset.price;
    press("data-price", state.price);
    update();
  });
  let qTimer;
  $("#q").addEventListener("input", (e) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = e.target.value; update(); }, 120);
  });
  $("#q").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.target.blur(); $("#catalog").scrollIntoView({ block: "start" }); }
  });
  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; update(); });
  $("#more").addEventListener("click", () => { state.shown += PAGE; render(); });
  $("#reset").addEventListener("click", () => {
    Object.assign(state, { col: "all", brand: "all", price: "all", q: "", sort: "new" });
    $("#q").value = ""; $("#sort").value = "new";
    press("data-col", "all"); press("data-brand", "all"); press("data-price", "all");
    update();
  });

  /* ---------- product sheet ---------- */
  const byId = new Map(products.map((p) => [p.id, p]));
  const sheet = $("#sheet");
  let current = null, size = null, closeTimer = 0, opener = null;

  function openProduct(id) {
    const p = byId.get(id);
    if (!p) return closeProduct({ instant: true });
    clearTimeout(closeTimer);
    sheet.classList.remove("is-closing");
    if (sheet.hidden) opener = document.activeElement;
    current = p; size = null;

    $("#pBrand").textContent = p.b;
    $("#pName").textContent = p.n;
    const d = pct(p);
    $("#pPrice").innerHTML = `<b>${fmt(p.p)}</b>${p.o ? `<s>${fmt(p.o)}</s><span class="badge">−${d}%</span>` : ""}`;
    const kaspi = $("#pKaspi");
    kaspi.hidden = p.p < KASPI_MIN;
    kaspi.innerHTML = kaspi.hidden ? "" :
      `или <b>${fmt(Math.ceil(p.p / KASPI_MONTHS))}</b> × ${KASPI_MONTHS} мес. <span class="kaspi-tag">Kaspi 0-0-12</span> <span class="muted">условия уточнит менеджер</span>`;
    $("#pDesc").innerHTML = p.d ? p.d.split(/\n+/).map((l) => `<p>${esc(l.trim())}</p>`).join("") : "";
    $("#gal").innerHTML = p.g
      .map((u, i) => `<img src="${u}" alt="${esc(p.n)}, фото ${i + 1} из ${p.g.length}" width="750" height="1000" decoding="async" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>`)
      .join("");
    $("#gal").scrollLeft = 0;
    $("#dots").innerHTML = p.g.length > 1 ? p.g.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("") : "";

    const sizes = p.s || SIZE_RANGE;
    $("#sizesBox").classList.remove("is-missing");
    $("#sizeNote").textContent = p.s ? "Размеры из описания магазина" : "Наличие размера уточнит менеджер";
    $("#sizes").innerHTML =
      sizes.map((s) => `<button class="size" data-size="${s}" aria-pressed="false">${s}</button>`).join("") +
      `<button class="size size--any" data-size="?" aria-pressed="false">Не знаю размер, подскажите</button>`;

    sheet.hidden = false;
    syncGallery();
    document.body.classList.add("lock");
    $("#sheet .sheet__card").scrollTop = 0;
    $("#sheet .x").focus({ preventScroll: true });
  }

  function closeProduct({ instant = false } = {}) {
    if (sheet.hidden) return;
    current = null;
    const finish = () => {
      sheet.hidden = true;
      sheet.classList.remove("is-closing");
      document.body.classList.remove("lock");
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
      opener = null;
    };
    if (instant || reducedMotion()) return finish();
    sheet.classList.add("is-closing");
    clearTimeout(closeTimer);
    closeTimer = setTimeout(finish, CLOSE_MS);
  }

  function clearHash() {
    try { history.pushState(history.state, "", location.pathname + location.search); }
    catch { location.hash = ""; }   // file:// pages may refuse pushState
  }

  function syncGallery() {
    const g = $("#gal"), n = g.children.length, i = Math.round(g.scrollLeft / Math.max(1, g.clientWidth));
    $$("#dots i").forEach((d, k) => d.classList.toggle("on", k === i));
    $(".gal__nav--prev").disabled = i <= 0;
    $(".gal__nav--next").disabled = i >= n - 1;
  }
  const stepGallery = (step) => {
    const g = $("#gal");
    g.scrollBy({ left: step * g.clientWidth, behavior: reducedMotion() ? "auto" : "smooth" });
  };
  $("#gal").addEventListener("scroll", syncGallery, { passive: true });
  $$(".gal__nav").forEach((b) => b.addEventListener("click", () => stepGallery(Number(b.dataset.step))));

  $("#sizes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-size]");
    if (!b) return;
    size = b.dataset.size;
    $$("#sizes .size").forEach((x) => x.setAttribute("aria-pressed", x === b));
    if ($("#sizesBox").classList.contains("is-missing")) {
      $("#sizesBox").classList.remove("is-missing");
      $("#sizeNote").textContent = current && current.s ? "Размеры из описания магазина" : "Наличие размера уточнит менеджер";
    }
  });

  function orderMessage(p) {
    const sizeLine = size === "?" ? "Размер: подскажите, пожалуйста" : `Размер: ${size}`;
    const link = DEMO ? "🔗 ссылка на эту модель на сайте" : `${location.origin}${location.pathname}#p/${encodeURIComponent(p.id)}`;
    return [
      "Здравствуйте! Хочу заказать:",
      brandInName(p) ? p.n : `${p.n} (${p.b})`,
      sizeLine,
      `Цена: ${fmt(p.p).replace(/ /g, " ")}`,
      link,
    ].join("\n");
  }

  $("#order").addEventListener("click", () => {
    if (!current) return;
    if (!size) {                       // say what is missing, next to the sizes, instead of a dead button
      $("#sizesBox").classList.add("is-missing");
      $("#sizeNote").textContent = "Сначала выберите размер";
      $("#sizesBox").scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
      $("#sizes .size").focus({ preventScroll: true });
      return;
    }
    sendWhatsApp(orderMessage(current), $("#order"));
  });

  /* In the real version this opens the shop's WhatsApp; the demo only shows the message. */
  let previewOpener = null;
  function sendWhatsApp(msg, from) {
    if (!DEMO && WA_NUMBER) {
      window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
      return;
    }
    previewOpener = from;
    $("#pvMsg").textContent = msg;
    $("#preview").hidden = false;
    $("#pvOk").focus({ preventScroll: true });
  }
  $$("[data-wa-ask]").forEach((b) => b.addEventListener("click", () => sendWhatsApp(ASK_MESSAGE, b)));

  const closePreview = () => { $("#preview").hidden = true; if (previewOpener) previewOpener.focus({ preventScroll: true }); };
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-preview]")) return closePreview();
    if (e.target.closest("[data-close]")) { clearHash(); closeProduct(); }
  });
  document.addEventListener("keydown", (e) => {
    if (!$("#preview").hidden) { if (e.key === "Escape") closePreview(); return; }
    if (sheet.hidden) return;
    if (e.key === "Escape") { clearHash(); closeProduct({ instant: true }); }   // keyboard actions don't animate
    else if (e.key === "ArrowRight" && !e.target.closest("input, select")) stepGallery(1);
    else if (e.key === "ArrowLeft" && !e.target.closest("input, select")) stepGallery(-1);
  });

  /* ---------- routing: #p/<slug> opens a product ---------- */
  function route() {
    const m = location.hash.match(/^#p\/(.+)$/);
    if (m) openProduct(decodeURIComponent(m[1]));
    else closeProduct();
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);

  render();
  route();
})();
