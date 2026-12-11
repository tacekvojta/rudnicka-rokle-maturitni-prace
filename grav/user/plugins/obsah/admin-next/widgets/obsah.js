/**
 * Hlídač pro editora (běží na pozadí v celé administraci, bez tlačítka).
 * Editor se nikdy nedostane na obecný seznam „Stránky“: když se tam má dostat (třeba šipkou zpět
 * z úpravy aktuality), přesměruje se na seznam, ze kterého přišel (Aktuality / Závody).
 * Pro správce (super uživatele) se tento soubor vůbec nenačte.
 */
const TAG = window.__GRAV_WIDGET_TAG;
const LOGO = () => new URL('/user/media/admin-next/rudnicka-rokle-favicon.png', window.__GRAV_API_SERVER_URL || location.origin).toString();

/**
 * Widgety přehledu v administraci (každý má vlastní prvek, rozliší se podle názvu značky):
 *  - „Návštěvnost webu“ – sloupcový graf zobrazení stránek s logem Rudnické rokle v pozadí,
 *  - „Tvůrce webu“ – kontakt na tvůrce.
 * Prvek s názvem grav-obsah--widget je hlídač (viz níže), do přehledu se nevykresluje.
 */
const CZ = (key) => {
  const m = String(key).match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (!m) return key;
  return m[3] ? `${+m[3]}. ${+m[2]}.` : `${+m[2]}/${m[1]}`;
};

class ObsahWidget extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._range = '30d';
    this._kontakt = /kontakt/.test(TAG || '');
    this._udrzba = /udrzba/.test(TAG || '');
  }

  connectedCallback() { if (this._udrzba) this._loadUdrzba(); else if (this._kontakt) this._drawKontakt(); else this._load(); }

  async _load() {
    this._draw(null);
    try {
      const r = await window.__GRAV_API.get('/dashboard/popularity?range=' + this._range);
      this._draw(r?.data ?? r);
    } catch (e) {
      this._draw({ error: true });
    }
  }

  async _loadUdrzba() {
    this._ask = false;
    try {
      const r = await window.__GRAV_API.get('/obsah/udrzba');
      this._on = !!((r?.data ?? r)?.on);
    } catch (e) { this._on = null; }
    this._drawUdrzba();
  }

  async _setUdrzba(on) {
    this._busy = true; this._drawUdrzba();
    let ok = true;
    try {
      await window.__GRAV_API.post('/obsah/udrzba', { on });
    } catch (e) { ok = false; }
    if (ok) { this._on = on; window.dispatchEvent(new CustomEvent('rr-udrzba', { detail: on })); } // zobrazit hned, co Pavel potvrdil
    this._busy = false; this._ask = false; this._drawUdrzba();
    window.__GRAV_TOAST?.(ok ? (on ? 'Web je vypnutý, návštěvníci vidí stránku Údržba.' : 'Web je zase zapnutý.') : 'Nepodařilo se změnit stav webu.', ok ? 'success' : 'error');
    // ověření skutečného stavu na serveru
    try {
      const r = await window.__GRAV_API.get('/obsah/udrzba');
      const d = r?.data ?? r;
      if (d && typeof d.on === 'boolean') { this._on = d.on; this._drawUdrzba(); }
    } catch (e) { /* nechat zobrazený stav */ }
  }

  _drawUdrzba() {
    const on = this._on, ask = this._ask, busy = this._busy;
    const R = 'var(--primary, #e24427)';
    const power = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.8 0"/></svg>';
    const warn = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';
    let title, sub, body;
    if (on === null || on === undefined) { title = 'Stav webu'; sub = 'Stav se nepodařilo zjistit.'; body = ''; }
    else if (ask) {
      title = 'Vypnout web?';
      sub = 'Návštěvníci uvidí stránku „Web je v údržbě“ a obsah neuvidí, dokud web znovu nezapnete.';
      body = `<div class="row2"><button class="btn danger" data-a="yes" ${busy ? 'disabled' : ''}>Ano, vypnout web</button><button class="btn ghost" data-a="no" ${busy ? 'disabled' : ''}>Ne, nechat zapnutý</button></div>`;
    } else if (on) {
      title = 'Web je vypnutý';
      sub = 'Návštěvníci vidí stránku „Web je v údržbě“. Administrace funguje dál.';
      body = `<button class="btn go" data-a="on" ${busy ? 'disabled' : ''}>${power}<span>Zapnout web</span></button>`;
    } else {
      title = 'Web běží';
      sub = 'Je vidět všem návštěvníkům.';
      body = `<button class="btn panic" data-a="ask">${power}<span>Vypnout web</span></button>`;
    }
    const mode = ask ? 'ask' : on ? 'off' : 'on';
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; color: inherit; font: inherit; }
        .in { padding: 20px 22px; display: grid; gap: 16px; align-content: start; height: 100%; }
        .head { display: flex; gap: 14px; align-items: center; }
        .ic { flex: none; width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; position: relative; }
        .on .ic { background: rgba(34,197,94,.16); color: #22c55e; }
        .off .ic, .ask .ic { background: color-mix(in srgb, ${R} 18%, transparent); color: ${R}; }
        .on .ic::after { content: ''; position: absolute; right: 1px; top: 1px; width: 11px; height: 11px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 0 3px rgba(34,197,94,.25); }
        h3 { margin: 0; font-size: 19px; line-height: 1.2; }
        .sub { margin: 3px 0 0; font-size: 14px; opacity: .72; line-height: 1.4; }
        .row2 { display: grid; gap: 10px; }
        .btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; width: 100%; font: inherit; font-size: 15px; font-weight: 700; padding: 13px 20px; border-radius: 10px; cursor: pointer; border: 1.5px solid transparent; transition: background-color .15s, color .15s, transform .15s; }
        .btn:active:not(:disabled) { transform: scale(.98); }
        .btn:disabled { opacity: .55; cursor: default; }
        .panic { background: transparent; color: ${R}; border-color: ${R}; }
        .panic:hover { background: ${R}; color: #fff; }
        .danger { background: ${R}; color: #fff; }
        .danger:hover:not(:disabled) { filter: brightness(1.1); }
        .go { background: #16a34a; color: #fff; }
        .go:hover:not(:disabled) { background: #15803d; }
        .ghost { background: transparent; color: inherit; border-color: rgba(128,128,128,.5); }
        .ghost:hover:not(:disabled) { background: rgba(128,128,128,.14); }
      </style>
      <div class="in ${mode}">
        <div class="head"><span class="ic">${ask ? warn : power}</span><div><h3>${title}</h3><p class="sub">${sub}</p></div></div>
        ${body}
      </div>`;
    this.shadowRoot.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.a;
      if (a === 'ask') { this._ask = true; this._drawUdrzba(); }
      else if (a === 'no') { this._ask = false; this._drawUdrzba(); }
      else if (a === 'yes') this._setUdrzba(true);
      else if (a === 'on') this._setUdrzba(false);
    }));
  }

  _drawKontakt() {
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; color: inherit; font: inherit; }
        .in { padding: 20px 22px; display: grid; gap: 14px; height: 100%; align-content: start; }
        .top { display: flex; align-items: center; gap: 14px; }
        img { width: 52px; height: 52px; object-fit: contain; }
        h3 { margin: 0; font-size: 18px; line-height: 1.2; }
        .sub { font-size: 13px; opacity: .65; }
        ul { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 4px; }
        a { display: grid; grid-template-columns: 90px 1fr; gap: 10px; padding: 9px 0; color: inherit; text-decoration: none; border-top: 1px solid rgba(128,128,128,.3); font-size: 15px; }
        a span { opacity: .6; font-size: 13px; padding-top: 1px; }
        a b { font-weight: 600; }
        a:hover b { color: var(--primary, hsl(8 92% 52%)); }
      </style>
      <div class="in">
        <div class="top"><img src="${LOGO()}" alt="">
          <div><h3>Potřebujete pomoct?</h3><div class="sub">Vojtěch Taclík - Tvůrce webu</div></div></div>
        <ul>
          <li><a href="tel:+420772728673"><span>Telefon</span><b>772 728 673</b></a></li>
          <li><a href="mailto:vojtataclik@seznam.cz"><span>E-mail</span><b>vojtataclik@seznam.cz</b></a></li>
          <li><a href="https://tacekdesign.com" target="_blank" rel="noopener noreferrer"><span>Web</span><b>tacekdesign.com</b></a></li>
        </ul>
      </div>`;
  }

  _draw(d) {
    const ranges = [['7d', '7 dní'], ['30d', '30 dní'], ['90d', '90 dní'], ['12m', '12 měsíců']];
    let body;
    if (!d) body = '<p class="msg">Načítám…</p>';
    else if (d.error) body = '<p class="msg">Statistiky se nepodařilo načíst.</p>';
    else {
      this._chart = d.chart || [];
      const s = d.summary || {};
      body = `<div class="kpi">
          <div><b>${s.today ?? 0}</b><span>Dnes</span></div>
          <div><b>${s.week ?? 0}</b><span>Posledních 7 dní</span></div>
          <div><b>${s.month ?? 0}</b><span>Tento měsíc</span></div>
          <div><b>${d.range?.total ?? 0}</b><span>V zobrazeném období</span></div>
        </div>
        <div class="plot" role="img" aria-label="Zobrazení stránek v čase"></div>`;
    }
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; position: relative; height: 100%; min-height: 360px; color: inherit; font: inherit; overflow: hidden; }
        .in { position: relative; padding: 18px 22px 16px; display: grid; gap: 14px; }
        .head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
        h3 { margin: 0; font-size: 18px; }
        .tabs { display: flex; gap: 6px; flex-wrap: wrap; }
        .tabs button { font: inherit; font-size: 13px; font-weight: 600; padding: 6px 12px; border-radius: 8px; border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit; cursor: pointer; }
        .tabs button.on { background: var(--primary, hsl(8 92% 52%)); border-color: var(--primary, hsl(8 92% 52%)); color: #fff; }
        .kpi { display: flex; gap: 34px; flex-wrap: wrap; }
        .kpi div { display: grid; }
        .kpi b { font-size: 30px; line-height: 1.1; }
        .kpi span { font-size: 13px; opacity: .65; }
        .plot { position: relative; width: 100%; height: 250px; }
        .plot svg { display: block; width: 100%; height: 100%; overflow: visible; }
        .plot text { fill: currentColor; font-size: 12px; opacity: .65; }
        .plot .grid { stroke: currentColor; opacity: .14; }
        .plot .dot { fill: var(--primary, hsl(8 92% 52%)); stroke: #fff; stroke-width: 2; cursor: default; }
        .plot .dot:hover { fill: color-mix(in srgb, var(--primary, hsl(8 92% 52%)) 80%, #000); }
        .msg { opacity: .7; padding: 30px 0; }
      </style>
      <div class="in">
        <div class="head"><h3>Návštěvnost webu</h3>
          <div class="tabs">${ranges.map(([k, l]) => `<button type="button" data-r="${k}" class="${k === this._range ? 'on' : ''}">${l}</button>`).join('')}</div>
        </div>
        ${body}
      </div>`;
    this.shadowRoot.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { this._range = b.dataset.r; this._load(); }));
    if (this.shadowRoot.querySelector('.plot')) {
      this._plot();
      if (!this._ro && window.ResizeObserver) {
        this._ro = new ResizeObserver(() => { clearTimeout(this._rt); this._rt = setTimeout(() => this._plot(), 80); });
        this._ro.observe(this);
      }
    }
  }

  disconnectedCallback() { this._ro?.disconnect(); this._ro = null; }

  /** Čárový graf s osou Y (počty) a osou X (čas), kreslený v pixelech podle skutečné šířky. */
  _plot() {
    const host = this.shadowRoot.querySelector('.plot');
    const chart = this._chart || [];
    if (!host || !chart.length) return;
    const W = Math.max(320, Math.round(host.getBoundingClientRect().width || 900));
    const H = 250, L = 44, R = 14, T = 12, B = 30;
    const pw = W - L - R, ph = H - T - B;
    const maxV = Math.max(...chart.map((c) => c.views), 0);
    // „hezký“ strop osy a krok (jen celá čísla)
    let top = Math.max(4, maxV), step = 1;
    const mag = Math.pow(10, Math.floor(Math.log10(top)));
    for (const k of [1, 2, 5, 10]) { if (Math.ceil(top / (k * mag)) <= 5) { step = k * mag; break; } }
    if (step < 1) step = 1;
    top = Math.ceil(top / step) * step;
    const x = (i) => L + (chart.length === 1 ? pw / 2 : (i / (chart.length - 1)) * pw);
    const y = (v) => T + ph - (v / top) * ph;
    let grid = '';
    for (let v = 0; v <= top; v += step) {
      grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    }
    const lab = Math.max(1, Math.ceil(chart.length / Math.max(2, Math.floor(pw / 78))));
    let xl = '';
    const lastI = chart.length - 1;
    chart.forEach((c, i) => { if (i === lastI || (i % lab === 0 && x(lastI) - x(i) >= 70)) xl += `<text x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === chart.length - 1 ? 'end' : 'middle'}">${CZ(c.key)}</text>`; });
    const pts = chart.map((c, i) => `${x(i).toFixed(1)},${y(c.views).toFixed(1)}`);
    const line = 'M' + pts.join(' L');
    const area = `${line} L${x(chart.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
    const dots = chart.length <= 45 ? chart.map((c, i) => `<circle class="dot" cx="${x(i).toFixed(1)}" cy="${y(c.views).toFixed(1)}" r="${c.views ? 4.5 : 3}"><title>${CZ(c.key)}: ${c.views} zobrazení</title></circle>`).join('') : '';
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--primary, hsl(8 92% 52%))" stop-opacity=".30"/><stop offset="1" style="stop-color:var(--primary, hsl(8 92% 52%))" stop-opacity="0"/></linearGradient></defs>
      ${grid}${xl}
      <path d="${area}" fill="url(#g)"/>
      <path d="${line}" fill="none" style="stroke:var(--primary, hsl(8 92% 52%))" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}
    </svg>`;
  }
}
if (TAG && !customElements.get(TAG)) customElements.define(TAG, ObsahWidget);

(function () {
  // hlídač běží jen jako plovoucí widget editora, ne u widgetů přehledu
  if (TAG !== 'grav-obsah--widget' || window.__OBSAH_HLIDAC) return;
  window.__OBSAH_HLIDAC = true;
  const base = () => window.__GRAV_ADMIN_BASE || '';
  const rel = () => {
    let p = location.pathname;
    const b = base();
    if (b && p.startsWith(b)) p = p.slice(b.length);
    return p.replace(/\/+$/, '') || '/';
  };
  const go = (path) => window.__GRAV_NAVIGATE?.(base() + path);
  let busy = false;
  // Kliknutí na odkaz vedoucí na „Stránky“ (např. šipka zpět) rovnou přesměrovat na seznam, odkud editor přišel
  document.addEventListener('click', (e) => {
    const a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    let p;
    try { p = new URL(a.href, location.origin).pathname; } catch (err) { return; }
    const b = base();
    if (b && p.startsWith(b)) p = p.slice(b.length);
    p = p.replace(/\/+$/, '') || '/';
    if (p === '/pages') {
      e.preventDefault(); e.stopPropagation();
      let last = 'aktuality';
      try { last = sessionStorage.getItem('obsah:last') || 'aktuality'; } catch (err) { /* nic */ }
      go(last === 'treninky' ? '/' : '/plugin/obsah/' + last);
    }
  }, true);
  // Panel nástrojů nad formulářem stránky: nechat jen Náhled (první), Smazat a Uložit (poslední dvě tlačítka)
  const css = document.createElement('style');
  css.textContent = ':root, html, html.dark, .dark { --primary: #e24427 !important; --primary-foreground: #fff !important; } .bg-destructive-solid { background-color: #e24427 !important; color: #fff !important; }';
  document.head.appendChild(css);
  // indikátor stavu webu v horní liště (běží / údržba)
  const cacheLabel = () => (innerWidth < 1100 ? '↻' : 'Vymazat mezipaměť');
  window.addEventListener('resize', () => { const c = document.getElementById('rr-cache'); if (c && !c.disabled) c.textContent = cacheLabel(); });
  let webOn = null;
  const drawStatus = () => {
    const st = document.getElementById('rr-status');
    if (!st) return;
    const off = webOn === true;
    const col = webOn === null ? '#8a8a8a' : (off ? '#e24427' : '#2fb36b');
    st.style.color = col; st.style.borderColor = col;
    st.innerHTML = '<i style="width:9px;height:9px;border-radius:50%;background:' + col + ';box-shadow:0 0 0 3px ' + col + '33"></i>' + (innerWidth < 1100 ? '' : (webOn === null ? 'Web …' : (off ? 'Web je vypnutý' : 'Web běží')));
    st.title = webOn === null ? '' : (off ? 'Web je vypnutý' : 'Web běží');
    st.style.padding = innerWidth < 1100 ? '5px' : '5px 11px';
  };
  const pollStatus = async () => {
    try {
      const r = await window.__GRAV_API.get('/obsah/udrzba');
      const d = r && r.data !== undefined ? r.data : r;
      if (d && typeof d.on === 'boolean') { webOn = d.on; drawStatus(); }
    } catch (e) { /* nic */ }
  };
  window.addEventListener('rr-udrzba', (e) => { webOn = !!e.detail; drawStatus(); });
  setInterval(pollStatus, 10000);
  window.addEventListener('resize', drawStatus);
  setTimeout(pollStatus, 800);
  const tidy = () => {
    // horní lišta: schovat Normální/Pokročilé a Mezipaměť, nechat Zobrazit web a přepínač světlého/tmavého režimu, přidat datum a čas
    const short = (e) => (e.textContent || '').replace(/s+/g, ' ').trim();
    const all = [...document.querySelectorAll('a, button')];
    const web = all.find((e) => /^Zobrazit web/i.test(short(e)) && short(e).length < 25);
    const targets = all.filter((e) => /^(Normální|Pokročilé|Mezipaměť)$/.test(short(e)));
    if (targets.length) {
      const themeRe = /theme|mode|režim|motiv|světl|tmav|dark|light/i;
      const keep = (n) => (web && n.contains(web)) || /Nová aktualita|Nový závod/.test(n.textContent || '')
        || [...n.querySelectorAll('button')].some((b) => themeRe.test((b.getAttribute('aria-label') || '') + ' ' + (b.title || '')));
      let anchor = null;
      targets.forEach((btn) => {
        let n = btn;
        while (n.parentElement && n.parentElement !== document.body && !keep(n.parentElement)) n = n.parentElement;
        if (!anchor) anchor = n;
        n.style.display = 'none';
      });
      let clock = document.getElementById('rr-clock');
      if (!clock || !clock.isConnected) {
        clock = document.createElement('span');
        clock.id = 'rr-clock';
        clock.style.cssText = 'font-size:14px;font-weight:600;white-space:nowrap;padding:0 14px;opacity:.9;font-variant-numeric:tabular-nums';
        if (web && web.parentElement) web.parentElement.insertBefore(clock, web);
        else if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(clock, anchor);
      }
      let st = document.getElementById('rr-status');
      if (!st || !st.isConnected) {
        st = document.createElement('span');
        st.id = 'rr-status';
        st.style.cssText = 'display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:700;white-space:nowrap;padding:5px 11px;border-radius:999px;margin-right:6px;border:1.5px solid';
        clock.parentElement.insertBefore(st, clock);
        drawStatus();
      }
      let cb = document.getElementById('rr-cache');
      if (!cb || !cb.isConnected) {
        cb = document.createElement('button');
        cb.id = 'rr-cache'; cb.type = 'button';
        cb.textContent = cacheLabel();
        cb.title = 'Smaže uloženou kopii webu, ať se projeví nejnovější změny';
        cb.style.cssText = 'font:600 13px system-ui,sans-serif;white-space:nowrap;padding:6px 12px;margin-right:8px;border-radius:8px;border:1.5px solid #e24427;background:transparent;color:inherit;cursor:pointer';
        cb.addEventListener('click', async () => {
          cb.disabled = true; cb.textContent = 'Mažu…';
          let ok = true;
          try { await window.__GRAV_API.post('/obsah/mezipamet', {}); } catch (e) { ok = false; }
          cb.disabled = false; cb.textContent = cacheLabel();
          window.__GRAV_TOAST?.[ok ? 'success' : 'error'](ok ? 'Mezipaměť je vymazaná. Web má nejnovější obsah.' : 'Mezipaměť se nepodařilo vymazat.');
        });
        clock.parentElement.insertBefore(cb, clock.parentElement.querySelector('#rr-status') || clock);
      }
      const d = new Date();
      const t = d.toLocaleDateString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' }) + ' · ' + d.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (clock.textContent !== t) clock.textContent = t;
    }
    // lištu najdeme podle tlačítka Smazat (červené), nechá se první tlačítko (Náhled) a poslední dvě (Smazat, Uložit)
    const del = document.querySelector('button.bg-destructive-solid');
    const box = del && del.parentElement;
    if (!box) return;
    const kids = [...box.children];
    if (kids.length < 4) return;
    kids.forEach((k, i) => { if (i > 0 && i < kids.length - 2) k.style.display = 'none'; });
  };
  // Velikost fotky v textu aktuality: když je kurzor na řádku s obrázkem, ukáže se lišta s předvolbami šířky
  const SIZES = [['25', 'Malá'], ['50', 'Střední'], ['75', 'Velká'], ['100', 'Celá šířka']];
  const IMG_RE = /!\[([^\]]*)\]\(([^)\s?]+)(\?[^)\s"]*)?(\s+"[^"]*")?\)/g;
  const editorView = () => {
    const ed = document.querySelector('.cm-editor');
    const c = document.querySelector('.cm-content');
    const v = (ed && ed.__cmView) || (c && ((c.cmTile && c.cmTile.view) || (c.cmView && (c.cmView.view || (c.cmView.rootView && c.cmView.rootView.view)))));
    const w = v && (v.state ? v : (v.view && v.view.state ? v.view : null));
    return w || null;
  };
  const curImage = () => {
    const v = editorView();
    if (!v) return null;
    const head = v.state.selection.main.head;
    const line = v.state.doc.lineAt(head);
    IMG_RE.lastIndex = 0;
    let m;
    while ((m = IMG_RE.exec(line.text))) {
      return { v, from: line.from + m.index, to: line.from + m.index + m[0].length, alt: m[1], url: m[2], query: m[3] || '', title: m[4] || '' };
    }
    return null;
  };
  const sizeOf = (img) => { const m = /classes=img-(\d+)/.exec(img.query); return m ? m[1] : '100'; };
  const applySize = (val) => {
    const img = curImage();
    if (!img) return;
    const params = img.query.replace(/^\?/, '').split('&').filter((s) => s && !/^classes=/.test(s));
    if (val !== '100') params.push('classes=img-' + val);
    const q = params.length ? '?' + params.join('&') : '';
    img.v.dispatch({ changes: { from: img.from, to: img.to, insert: '![' + img.alt + '](' + img.url + q + img.title + ')' } });
  };
  // Tlačítko obrázku v editoru: místo zadávání adresy rovnou nahrát fotku ze zařízení a vložit ji do textu
  let apiAuth = null;
  const origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const m = /^(.*\/api\/v\d+)\//.exec(url);
      if (m) {
        const h = new Headers((init && init.headers) || (input && input.headers) || {});
        if (h.get('authorization') || h.get('x-api-key') || h.get('x-api-token')) apiAuth = { base: m[1], h };
      }
    } catch (e) { /* nic */ }
    return origFetch(input, init);
  };
  const getAuth = async () => {
    if (!apiAuth) { try { await window.__GRAV_API.get('/obsah/udrzba'); } catch (e) { /* nic */ } }
    return apiAuth;
  };
  const toast = (msg, kind) => window.__GRAV_TOAST?.[kind || 'info']?.(msg);
  const shrink = (file) => new Promise((resolve) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(file);
    const im = new Image();
    const u = URL.createObjectURL(file);
    im.onload = () => {
      URL.revokeObjectURL(u);
      const k = Math.min(1, 2000 / Math.max(im.width, im.height));
      if (k === 1 && file.size < 1500000) return resolve(file);
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      c.toBlob((b) => resolve(b || file), 'image/webp', 0.86);
    };
    im.onerror = () => { URL.revokeObjectURL(u); resolve(file); };
    im.src = u;
  });
  const uploadImages = async (files) => {
    const m = rel().match(/^\/pages\/edit\/(.+)$/);
    const v = editorView();
    if (!m || !v) { toast('Fotku jde vložit jen při úpravě aktuality.', 'error'); return; }
    const auth = await getAuth();
    if (!auth) { toast('Zkuste to prosím za chvíli znovu.', 'error'); return; }
    toast('Nahrávám fotku…');
    const out = [];
    for (const f of files) {
      const blob = await shrink(f);
      const ext = blob.type === 'image/webp' ? 'webp' : (blob.type === 'image/png' ? 'png' : 'jpg');
      const name = 'foto-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) + '.' + ext;
      const fd = new FormData();
      fd.append('file', new File([blob], name, { type: blob.type }));
      const h = {};
      auth.h.forEach((val, key) => { if (!/^content-type$/i.test(key)) h[key] = val; });
      const r = await origFetch(auth.base + '/pages/' + m[1].replace(/\/+$/, '') + '/media', { method: 'POST', headers: h, body: fd });
      if (!r.ok) { toast('Fotku se nepodařilo nahrát.', 'error'); return; }
      out.push(name);
    }
    const ins = out.map((n) => '![Fotka](' + n + ')').join('\n\n');
    const view = editorView() || v;
    const pos = view.state.selection.main.head;
    const line = view.state.doc.lineAt(pos);
    const text = (line.text.trim() ? '\n\n' : '') + ins + '\n\n';
    const at = line.text.trim() ? line.to : pos;
    view.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + (line.text.trim() ? 2 : 0) + 2 } });
    toast('Fotka je vložená. Velikost nastavíte po kliknutí na řádek s fotkou.', 'success');
  };
  let picker = null;
  const openPicker = () => {
    if (!picker) {
      picker = document.createElement('input');
      picker.type = 'file'; picker.accept = 'image/*'; picker.multiple = true; picker.style.display = 'none';
      picker.addEventListener('change', () => { const fl = [...picker.files]; picker.value = ''; if (fl.length) uploadImages(fl); });
      document.body.appendChild(picker);
    }
    picker.click();
  };
  // záloha: kdyby se přesto otevřel původní dialog „Vložit obrázek“, schovat ho a místo něj otevřít výběr souboru
  const seen = new WeakSet();
  const catchDialog = () => {
    if (!editorView()) return;
    document.querySelectorAll('[role="dialog"], dialog, [data-state="open"]').forEach((d) => {
      const t = d.textContent || '';
      if (seen.has(d) || !/Vložit obrázek|Insert image/i.test(t) || t.length > 600) return;
      seen.add(d);
      d.style.visibility = 'hidden';
      const x = [...d.querySelectorAll('button')].find((b) => !(b.textContent || '').trim());
      if (x) x.click();
      else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      setTimeout(openPicker, 50);
    });
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    const isImg = b.querySelector('svg[class*="lucide-image"], svg:has(circle[cx="9"][cy="9"]):has(rect)') || /^(image|obrázek|fotka)$/i.test((b.getAttribute('aria-label') || b.title || '').trim());
    if (!isImg || b.closest('#rr-imgsize') || !editorView()) return;
    e.preventDefault(); e.stopPropagation();
    openPicker();
  }, true);
  let sizeBar = null;
  const imgBar = () => {
    const img = curImage();
    if (!img) { if (sizeBar) sizeBar.style.display = 'none'; return; }
    if (!sizeBar || !sizeBar.isConnected) {
      sizeBar = document.createElement('div');
      sizeBar.id = 'rr-imgsize';
      sizeBar.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:8px;padding:10px 14px;border-radius:12px;background:#15100d;color:#fff;box-shadow:0 8px 30px rgba(0,0,0,.35);font:600 14px system-ui,sans-serif';
      const lab = document.createElement('span');
      lab.textContent = 'Velikost fotky:';
      lab.style.opacity = '.8';
      sizeBar.appendChild(lab);
      SIZES.forEach(([val, name]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.val = val;
        b.textContent = name + ' (' + val + ' %)';
        b.style.cssText = 'border:2px solid #e24427;border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer;color:#fff;background:transparent';
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.addEventListener('click', () => { applySize(val); imgBar(); });
        sizeBar.appendChild(b);
      });
      document.body.appendChild(sizeBar);
    }
    sizeBar.style.display = 'flex';
    const cur = sizeOf(img);
    sizeBar.querySelectorAll('button').forEach((b) => { b.style.background = b.dataset.val === cur ? '#e24427' : 'transparent'; });
  };
  setInterval(() => {
    tidy();
    try { imgBar(); catchDialog(); } catch (e) { /* nic */ }
    const p = rel();
    const m = p.match(/^\/pages\/edit\/(aktuality|zavody|treninky)(\/|$)/);
    if (m) { try { sessionStorage.setItem('obsah:last', m[1]); } catch (e) { /* nic */ } }
    if (!busy && (p === '/pages' || p === '/pages/new' || p === '/pages/reorganize' || p === '/media')) {
      busy = true;
      let last = 'aktuality';
      try { last = sessionStorage.getItem('obsah:last') || 'aktuality'; } catch (e) { /* nic */ }
      go(last === 'treninky' ? '/' : '/plugin/obsah/' + last);
      setTimeout(() => { busy = false; }, 600);
    }
  }, 120);
})();
