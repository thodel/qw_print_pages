// full-text search over the readings: s/idx/<VOL>.json = [[pdf index, printed page, text], ...], loaded on first search
(() => {
  const form = document.getElementById("qform");
  if (!form) return;
  const VOLS = window.QW_VOLS || {}, cache = {};
  const fold = s => s.replace(/ſ/g, "s").replace(/ß/g, "ss").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const load = v => cache[v] || (cache[v] = fetch(`idx/${v}.json`).then(r => r.json()).then(rows =>
    rows.map(([i, n, t]) => ({i, n, t, f: fold(t)}))));
  const res = document.getElementById("qres"), q = document.getElementById("q"), sel = document.getElementById("qvol");
  const terms = s => { const out = []; s.replace(/"([^"]+)"|(\S+)/g, (_, a, b) => out.push(fold(a || b))); return out.filter(Boolean); };
  async function run() {
    const ts = terms(q.value);
    const p = new URLSearchParams(); if (q.value) p.set("q", q.value); if (sel.value) p.set("vol", sel.value);
    history.replaceState(null, "", "?" + p);
    if (!ts.length) { res.innerHTML = ""; return; }
    res.innerHTML = '<p class="meta">lade Texte …</p>';
    const vols = sel.value ? [sel.value] : Object.keys(VOLS);
    let hits = [], total = 0;
    for (const v of vols) {
      for (const r of await load(v)) {
        if (ts.every(t => r.f.includes(t))) { total++; if (hits.length < 300) hits.push([v, r]); }
      }
    }
    const kwic = r => {
      const k = r.f.indexOf(ts[0]), a = Math.max(0, k - 90), b = Math.min(r.t.length, k + ts[0].length + 90);
      // fold() keeps length for nearly all characters of these texts, so positions carry over
      return (a ? "… " : "") + esc(r.t.slice(a, k)) + "<mark>" + esc(r.t.slice(k, k + ts[0].length)) + "</mark>" +
        esc(r.t.slice(k + ts[0].length, b)) + (b < r.t.length ? " …" : "");
    };
    res.innerHTML = `<p class="meta">${total} Seiten${total > hits.length ? `, die ersten ${hits.length} gezeigt` : ""}</p>` +
      '<ul class="hits">' + hits.map(([v, r]) => `<li><div class="src"><a href="../v/${v}/p.html#${r.i}">${esc(VOLS[v])}, S. ${esc(r.n ?? "–")}</a>
        <span class="meta">(PDF-Seite ${r.i + 1})</span></div><div class="kwic">${kwic(r)}</div></li>`).join("") + "</ul>";
  }
  form.addEventListener("submit", ev => { ev.preventDefault(); run(); });
  const p = new URLSearchParams(location.search);
  if (p.get("vol")) sel.value = p.get("vol");
  if (p.get("q")) { q.value = p.get("q"); run(); }
})();

// registers (r/index.html): r/data/<VOL>.json = [[section, label, sub, parent, [[ref, href], …], pdf page], …]
(() => {
  const form = document.getElementById("rform");
  if (!form) return;
  const VOLS = window.QW_VOLS || {}, cache = {};
  const fold = s => s.replace(/ſ/g, "s").replace(/ß/g, "ss").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const load = v => cache[v] || (cache[v] = fetch(`data/${v}.json`).then(r => r.json()).then(rows =>
    rows.map(x => ({v, sec: x[0], label: x[1], sub: x[2], parent: x[3], refs: x[4], page: x[5],
                    f: fold((x[2] ? x[3] + " " : "") + x[1])}))));
  const sel = document.getElementById("rvol"), q = document.getElementById("rq"), all = document.getElementById("rall");
  const res = document.getElementById("rres");
  let letter = "";
  const refs = rs => rs.map(([t, h]) => h ? `<a href="${esc(h)}">${esc(t)}</a>` : esc(t)).join(" · ");
  async function run() {
    const vols = all.checked ? [...sel.options].map(o => o.value) : [sel.value];
    const ts = fold(q.value).split(/\s+/).filter(Boolean);
    let rows = [];
    for (const v of vols) rows = rows.concat(await load(v));
    let hits = rows.filter(x => ts.length ? ts.every(t => x.f.includes(t)) :
      letter ? fold((x.sub ? x.parent : x.label)).startsWith(letter.toLowerCase()) : false);
    const n = hits.length; hits = hits.slice(0, 600);
    let sec = null;
    res.innerHTML = (ts.length || letter) ? `<p class="meta">${n} Einträge${n > hits.length ? `, die ersten ${hits.length}` : ""}</p>` +
      '<ul class="reg">' + hits.map(x => {
        const head = (all.checked || x.sec !== sec) ? `<li class="sec">${esc(VOLS[x.v])} · ${esc(x.sec)}</li>` : "";
        sec = x.sec;
        return head + `<li${x.sub ? ' class="sub"' : ""}>${x.sub ? `<span class="par">${esc(x.parent)} —</span> ` : ""}` +
          `<b>${esc(x.label)}</b> ${refs(x.refs)} <a class="src" href="../v/${x.v}/p.html#${x.page}" title="Registerseite">¶</a></li>`;
      }).join("") + "</ul>" : '<p class="meta">Stichwort eingeben oder einen Buchstaben wählen.</p>';
  }
  form.addEventListener("submit", ev => { ev.preventDefault(); letter = ""; run(); });
  q.addEventListener("input", () => { letter = ""; clearTimeout(q._t); q._t = setTimeout(run, 250); });
  sel.addEventListener("change", run); all.addEventListener("change", run);
  document.querySelectorAll("#rlet button").forEach(b => b.addEventListener("click", () => { letter = b.dataset.l; q.value = ""; run(); }));
  const p = new URLSearchParams(location.search);
  if (p.get("vol")) sel.value = p.get("vol");
  if (p.get("q")) q.value = p.get("q");
  run();
})();

// line anchors in the page browser: p.html#<pdf page>:<line> marks that line (data-l) and its neighbours
(() => {
  if (!document.getElementById("pager")) return;
  const mark = () => {
    const m = /^#\d+:(\d+)$/.exec(location.hash);
    document.querySelectorAll(".l.hit, .l.near").forEach(x => x.classList.remove("hit", "near"));
    if (!m) return;
    const n = +m[1];
    // the exact line, else the nearest numbered line within three (a misread margin mark shifts the count)
    let el = null;
    for (const d of [0, -1, 1, -2, 2, -3, 3]) { el = document.querySelector(`#pager .l[data-l="${n + d}"]`); if (el) break; }
    if (!el) return;
    el.classList.add("hit");
    const at = +el.dataset.l;
    [at - 1, at + 1].forEach(k => document.querySelector(`#pager .l[data-l="${k}"]`)?.classList.add("near"));
    // scroll once the page is laid out: web fonts arriving later move the lines
    const go = () => el.scrollIntoView({block: "center"});
    go(); document.fonts?.ready.then(go); setTimeout(go, 400);
  };
  // the pager renders on load and on hashchange; mark after it
  const later = () => setTimeout(mark, 60);
  window.addEventListener("hashchange", later);
  new MutationObserver(later).observe(document.getElementById("pager"), {childList: true});
  later();
})();
