/* lloverllover — station.js (v3.5→v4.0, Phases 17-23): the page per place.
   One file for all 294 places, reached three equivalent ways (v6.13): the clean
   name-URL /<slug>/ (build.py writes a copy of station.html there), the older
   station.html?e=<name>, and the older still ?n=ID.  It renders
   the ten-day pair series
   (five closed days measured beside their 00z, five live forecast days — the
   balloon's picture grown up, with a number on every bar), the day-by-day table
   from table.json (what fell beside EVERY cycle that covered the whole of that
   day: six groups — own day, then 1…5 days before — each reading 18z 12z 06z
   00z, the own-day fractions built across cycles by the backfill), the two
   hydrological-year accumulations, and a zoomed map that answers "where,
   exactly?".  No new numbers are computed here: plot.js owns the colours and
   the bars, and a place that reads "–" on the map reads "–" here, because it is
   the same cell of the same archive. */
"use strict";

let ST = null, TBL = null, smini = null;

function renderPlace() {
  const st = ST;
  document.title = `${st.name} · lloverllover`;
  /* 7th prompt: municipio, provincia, altura and the ficha all LEFT, right after the
     name; only Volver al mapa keeps the right.  Since the 9th prompt the rule lives
     in plot.js (whereLine), because the card on the map page wears the same line. */
  const where = whereLine(st);
  const link = st.url
    ? `<a href="${st.url}" target=_blank rel="noopener" class=hidro>${t("station_link")}</a>` : "";
  /* 9th prompt (correction to the 8th): the accumulations sit in front of the picture
     — the page reads name, litros, and only then the bars.  v6.1: on a wide screen the
     two share one row, the words on the left, the series to their right. */
  $("#place").innerHTML = `
    <div class=sthead>
      <h2 style="border-color:${fcColor(rainSum(st))}">${st.name}</h2>
      <p class=stmeta><span class=stwhere>${where}${link}</span>
        <a href="index.html">← ${t("home_link")}</a></p>
    </div>`;
  /* v6.1 (Juanjo): the litres lines live OUTSIDE the head now, in the row the picture
     shares (#sttop in station.html): title, then the words, then the bars — side by
     side from 46 rem up, one above the other on a phone, in that order either way. */
  $("#stacc").innerHTML = accRows(st);
  /* 8th prompt: the hint says exactly what black and blue are — observed at THIS
     place's SAIH network (linked), forecast by the CEPPM's model (linked). */
  const NET = { hidrosur: ["net_hidrosur", "https://www.redhidrosurmedioambiente.es/saih/"],
                chg:      ["net_chg", "https://www.chguadalquivir.es/saih/"] };
  const net = NET[st.net] || NET.hidrosur;
  const netlink = `<a href="${net[1]}" target=_blank rel=noopener>${t(net[0])}</a>`;
  const ceppmlink = `<a href="https://www.ecmwf.int/${LANG === "es" ? "es/" : ""}" ` +
    `target=_blank rel=noopener>${t("ceppm")}</a>`;
  $("#stseries").innerHTML = `<p class=hl>${barsHtml(st, true)}</p>`;
  /* v6.2 (Juanjo): the small print is written OUTSIDE the column now, in its own
     full-width section between the picture and the fold — a sentence does not fit in a
     column that is barely wider than its ten bars. */
  $("#sthint").innerHTML = t("pair_hint", netlink, ceppmlink);
  const table = tableHtml(TBL, st.n, st);
  $("#sttable").innerHTML = table
    ? table + `<p class=hint>${t(ADV ? "table_note" : "table_note_basic")}</p>`
    : `<p class=hl>${t("fc_none")}</p>`;
  const foot = DATA.models[MODEL_ACTIVE];
  $("#foot").innerHTML = `
    ${t("updated")}: <b>${fmtStamp(DATA.generated_at_utc)}</b>` +
    (foot ? ` · ${t("fc_last")}: ${fmtDayMon(foot.cycle_utc)} ${foot.cycle_utc.slice(11, 13)}z` : "") + `<br>
    ${t("sources")}<br>
    <a href="https://www.openstreetmap.org/copyright" rel="noopener">© OpenStreetMap</a>
     · <a href="about.html">${t("about_link")}</a>`;
}

function renderMiniMap(st) {
  smini = L.map("stmap", { scrollWheelZoom: false });
  /* the same key-free, muted basemap as the region view (req. 2, Phase 8) — here
     zoomed to the place itself, which is the whole point of this page */
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, subdomains: "abc", attribution: "" }).addTo(smini);
  smini.setView([st.lat, st.lon], 11);
  L.circleMarker([st.lat, st.lon], {
    radius: 9, fillColor: fcColor(rainSum(st)), fillOpacity: 1,
    color: "#374151", weight: 2.5 }).addTo(smini)
    .bindTooltip(st.name, { permanent: true, direction: "top", offset: [0, -8] });
}

async function bootStation() {
  await loadCommon();
  /* v3.6: the table's all-cycles matrix is its own file — the map page never
     pays for it, this page asks for it no-store like the numbers do. */
  TBL = await fetch("table.json", { cache: "no-store" })
    .then(r => (r.ok ? r.json() : null)).catch(() => null);
  applyStatic();
  measureScale();                          // the scale is the region's, never this page's alone
  const q = new URLSearchParams(window.location.search);
  /* 8th prompt: the doors carry the place's NAME; the old ?e=<name> query and the older
     numeric ?n=ID both keep working, so nothing ever written 404s.
     v6.13 (Juanjo): the doors now open a CLEAN name-URL — /iznajar/ — and with no query
     at all the place's slug IS the last path segment.  <base href="../"> in the page has
     already made every asset resolve from the root, so this ONE file answers every form:
     /iznajar/  ·  station.html?e=iznajar  ·  station.html?n=ID.  Query wins when present. */
  let want = (q.get("e") || "").trim().toLowerCase();
  if (!want && !q.has("n")) {
    const seg = window.location.pathname.replace(/\/+$/, "").split("/").pop() || "";
    want = (seg === "station.html" || seg === "index.html") ? "" : seg.toLowerCase();
  }
  ST = DATA.stations.find(s => q.has("n") ? s.n === +q.get("n") : s.slug === want) || null;
  if (!ST) {
    $("#place").innerHTML = `<h2>${t("not_found")}</h2>
      <p class=hint><a href="index.html">← ${t("home_link")}</a></p>`;
    /* v6.1: the whole words-and-picture row goes with it — an empty «Lluvia observada
       y prevista» heading over nothing is not an answer.  v6.2: nor does the small print
       about black and blue survive its subject (it now sits in its own section). */
    $("#sttop").hidden = true;
    $("#sthint-wrap").hidden = true;
    $("#sthint").innerHTML = "";
    $("#stseries").innerHTML = $("#sttable").innerHTML = "";
    const el = $("#stmap");
    if (el) el.remove();
    return;
  }
  renderPlace();
  renderMiniMap(ST);
  $$("#lang button[data-lang]").forEach(b => b.addEventListener("click", () => {
    LANG = b.dataset.lang; localStorage.setItem("llo_lang", LANG);
    applyStatic(); renderPlace();          // words, numbers and initials in the new language
    if (smini) smini.invalidateSize();
  }));
  bindAdv(() => {                          // v5.1: the same page, one depth deeper
    renderPlace();
    if (smini) smini.invalidateSize();     // (the series box grew or shrank)
  });
}

bootStation();
