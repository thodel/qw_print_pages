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
      // the folded text has no signs (uͥ is two characters, its u one): walk the text to find where the hit stands in it
      const f = r.f.indexOf(ts[0]), at = n => { let i = 0; for (let m = 0; i < r.t.length && m < n; i++) m += fold(r.t[i]).length;
        while (i < r.t.length && !fold(r.t[i]).length) i++; return i; };
      const k = at(f), e = at(f + ts[0].length), a = Math.max(0, k - 90), b = Math.min(r.t.length, e + 90);
      return (a ? "… " : "") + esc(r.t.slice(a, k)) + "<mark>" + esc(r.t.slice(k, e)) + "</mark>" + esc(r.t.slice(e, b)) + (b < r.t.length ? " …" : "");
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

// super-register (g/index.html): idx.json {vols, dirs, rows: [id, label, type, where, shard, vols, refs, spellings, see, links]},
// sub.json [names of the sub-entries per row], data/<shard>.json {id: [[vol, section, page, label, refs, subs], …]}
(() => {
  const form = document.getElementById("gform");
  if (!form) return;
  const $ = id => document.getElementById(id);
  const fold = s => s.replace(/ſ/g, "s").replace(/ß/g, "ss").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const TYPE = {n: "", f: "Familie", p: "Person", s: "Sache"};
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  const shard = {}, load = k => shard[k] || (shard[k] = get(`data/${k}.json`));
  const refs = rs => rs.map(([t, h]) => h ? `<a href="${esc(h)}">${esc(t)}</a>` : esc(t)).join(" · ");
  let idx, letter = "", turn = 0;
  const ready = get("idx.json").then(d => { idx = d; d.rows.forEach(r => { r.h = fold(r[1]); r.f = fold([r[1], r[3], ...r[7]].join(" ")); }); });
  let subs;
  const withSubs = () => subs || (subs = get("sub.json").then(a => a.forEach((s, i) => { idx.rows[i].s = fold(s); })));

  function body(r, mem, ts) {
    const src = (v, p) => ` <a class="src" href="../v/${idx.dirs[v]}/p.html#${p}" title="Registerseite">¶</a>`;
    const hit = s => ts.some(t => t.length > 2 && fold(s).includes(t)) ? `<mark>${esc(s)}</mark>` : esc(s);
    const out = ls => ls.map(([t, u, p]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${p ? "wohl " : ""}${esc(t)}</a>`).join(" · ");
    const who = ls => ls && ls.length ? ` <span class="who">→ ${out(ls)}</span>` : "";
    const top = r[9].concat(mem[0][7] || []), lk = top.length ? `<p class="links">${out(top)}</p>` : "";
    return lk + mem.map(([v, sec, p, label, rs, sb, wl]) => `<h3>${esc(idx.vols[v])} · ${esc(sec)}</h3><div>${esc(label)} ${refs(rs)}${src(v, p)}${who(wl)}</div>` +
      (sb.length ? "<ul>" + sb.map(([par, l, x, q, sl]) => `<li${par ? ' class="t"' : ""}>${hit(l)} ${refs(x)}${q !== p ? src(v, q) : ""}${who(sl)}</li>`).join("") + "</ul>" : "")).join("");
  }
  function row(r, sub) {
    const [id, label, t, where, , vs, n, vars, see] = r;
    const head = `<b>${esc(label)}</b>${where ? ` <span class="where">(${esc(where)})</span>` : ""}`;
    if (see) return `<li id="${id}"><div class="see">${head} s. <a href="#" data-see="${esc(see)}">${esc(see)}</a></div></li>`;
    return `<li id="${id}"><details><summary>${head}${TYPE[t] ? ` <span class="where">${TYPE[t]}</span>` : ""}` +
      `${vars.length ? ` <span class="var">${esc(vars.slice(0, 6).join(", "))}${vars.length > 6 ? " …" : ""}</span>` : ""}` +
      `<span class="vols">${vs.map(v => esc(idx.vols[v])).join(" · ")} — ${n} ${n === 1 ? "Verweis" : "Verweise"}${sub ? " · Treffer im Unterbegriff" : ""}</span></summary><div class="body"></div></details></li>`;
  }
  async function run(only) {
    const me = ++turn;
    await ready;
    const ts = fold($("gq").value).split(/\s+/).filter(Boolean), ty = $("gtype").value, many = $("gmany").checked;
    if (ts.length) await withSubs();
    if (me !== turn) return;
    let hits = [];
    if (only) hits = idx.rows.filter(r => r[0] === only).map(r => [r, 0]);
    else if (ts.length || letter) for (const r of idx.rows) {
      if (ty && r[2] !== ty || many && r[5].length < 2) continue;
      if (!ts.length) { if (r[4] === letter) hits.push([r, 0]); continue; }
      // exact name, beginning of the name, a spelling, then a sub-entry
      const q = ts.join(" ");
      if (ts.every(t => r.f.includes(t))) hits.push([r, r.h === q ? 0 : r.h.startsWith(q) ? 1 : r.h.includes(q) ? 2 : 3]);
      else if (ts.every(t => r.f.includes(t) || r.s.includes(t))) hits.push([r, 4]);
    }
    if (ts.length && !only) hits.sort((a, b) => a[1] - b[1] || (a[1] < 4 ? b[0][5].length - a[0][5].length || b[0][6] - a[0][6] : 0));
    const n = hits.length, max = ts.length ? 300 : 3000;
    hits = hits.slice(0, max);
    const res = $("gres");
    if (!only && !ts.length && !letter) { res.innerHTML = '<p class="meta">Stichwort eingeben oder einen Buchstaben wählen.</p>'; return; }
    res.innerHTML = `<p class="meta">${n} ${n === 1 ? "Eintrag" : "Einträge"}${n > max ? `, die ersten ${max}` : ""}</p>` +
      (n ? '<ul class="sreg">' + hits.map(([r, s]) => row(r, s === 4)).join("") + "</ul>" : "");
    const by = new Map(hits.map(([r]) => [r[0], r]));
    res.querySelectorAll("details").forEach(d => d.addEventListener("toggle", async () => {
      const b = d.querySelector(".body"), r = by.get(d.parentNode.id);
      if (!d.open) return;
      history.replaceState(null, "", "#" + r[0]);
      if (!b.innerHTML) try { b.innerHTML = body(r, (await load(r[4]))[r[0]], ts); } catch { b.textContent = "Der Eintrag konnte nicht geladen werden."; }
    }));
    if (hits.length === 1) res.querySelector("details")?.setAttribute("open", "");
  }
  const fresh = () => { letter = ""; run(); };
  form.addEventListener("submit", ev => { ev.preventDefault(); fresh(); });
  $("gq").addEventListener("input", () => { clearTimeout(form._t); form._t = setTimeout(fresh, 250); });
  $("gtype").addEventListener("change", () => run()); $("gmany").addEventListener("change", () => run());
  document.querySelectorAll("#glet button").forEach(b => b.addEventListener("click", () => { letter = b.dataset.l.toLowerCase(); $("gq").value = ""; run(); }));
  $("gres").addEventListener("click", ev => {
    const a = ev.target.closest("[data-see]");
    if (a) { ev.preventDefault(); $("gq").value = a.dataset.see.split(/[,;(]/)[0].replace(/\s+v\.?$/, "").trim(); fresh(); }
  });
  const q = new URLSearchParams(location.search).get("q"), h = /^#[nfps][0-9a-f]{8}(-\d+)?$/.test(location.hash) ? location.hash.slice(1) : "";
  if (q) $("gq").value = q;
  run(q ? "" : h);
})();

// the page of a piece (v/<VOL>/s.html#<key>): s/index.json [[key, shard, label, short], …], s/<shard>.json {key: html}
(() => {
  const box = document.getElementById("piece");
  if (!box) return;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const get = (() => { const c = {}; return u => c[u] || (c[u] = fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); })); })();
  const base = document.title;
  let turn = 0;
  async function show() {
    const me = ++turn;
    try {
      const idx = await get("s/index.json"), want = decodeURIComponent(location.hash.slice(1));
      let k = idx.findIndex(x => x[0] === want);
      if (k < 0 && want) { box.innerHTML = `<p>Das Stück «${esc(want)}» gibt es in diesem Band nicht. <a href="index.html">Zum Verzeichnis</a></p>`; return; }
      k = Math.max(k, 0);
      const html = (await get(`s/${idx[k][1]}.json`))[idx[k][0]];
      if (me !== turn) return;
      const nav = (x, t) => x ? `<a href="#${encodeURIComponent(x[0])}" title="${esc(x[2])} ${esc(x[3])}">${t}</a>` : "";
      box.innerHTML = `<div class="pnav">${nav(idx[k - 1], "← voriges")} <b>${esc(idx[k][2])}</b> <span class="meta">(${k + 1} von ${idx.length})</span> ${nav(idx[k + 1], "nächstes →")}
        <input id="pgo" size="9" placeholder="Nr." aria-label="Nummer"></div>${html}`;
      document.title = `${idx[k][2]} · ${base}`;
      window.scrollTo(0, 0);
      document.getElementById("pgo").addEventListener("change", ev => {
        const q = ev.target.value.trim().replace("/", "-"), hit = idx.find(x => x[0] === q) || idx.find(x => x[0].endsWith("-" + q));
        if (hit) location.hash = hit[0]; else { ev.target.value = ""; ev.target.placeholder = "nicht gefunden"; }
      });
    } catch { if (me === turn) box.innerHTML = "<p>Das Stück konnte nicht geladen werden.</p>"; }
  }
  box.addEventListener("click", ev => {
    const sg = ev.target.closest("abbr.sig");          // #6: tap a siglum for its resolution (no hover on touch screens)
    if (sg) {
      ev.preventDefault();
      const li = sg.closest("li") || sg.parentNode, k = "sig-" + sg.dataset.k, was = li.querySelector(".sig-open." + CSS.escape(k));
      if (was) { was.remove(); return; }
      const s = document.createElement("span");
      s.className = "sig-open " + k;
      s.textContent = sg.textContent + " = " + sg.title;
      li.appendChild(s);
      return;
    }
    const a = ev.target.closest("a.fn");
    if (!a) return;
    const li = document.getElementById(a.dataset.fn);
    if (!li) return;
    box.querySelectorAll(".fnl li.on").forEach(x => x.classList.remove("on"));
    li.classList.add("on");
    li.scrollIntoView({block: "center", behavior: "smooth"});
  });
  window.addEventListener("hashchange", show);
  show();
})();
