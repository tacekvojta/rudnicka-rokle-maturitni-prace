/**
 * Živý náhled stránky (admin-next context panel).
 *
 * Vedle formuláře ukazuje skutečný web s ROZEPSANÝMI (ještě neuloženými) změnami:
 *  - každou chvíli přečte formulář (pole podle blueprintu šablony, text z editoru),
 *  - pošle ho na /obsah/nahled-zive jako dočasný koncept a web ho vykreslí pravou šablonou,
 *  - nová verze se načte na pozadí a vymění bez blikání, pozice posunu zůstane.
 * Pohledy: aktualita → článek / seznam Aktualit / Start; závod → stránka Závody / otevřená karta.
 * Přepínač počítač / telefon, stav „neuložené změny“, ruční obnovení, zavření.
 */
const TAG = window.__GRAV_PANEL_TAG;
const API = () => window.__GRAV_API;
const data = (r) => (r && r.data !== undefined ? r.data : r);

const POHLEDY = {
  aktualita: [
    { id: 'clanek', label: 'Článek', url: (r) => r },
    { id: 'seznam', label: 'V Aktualitách', url: () => '/aktuality', cil: true },
    { id: 'start', label: 'Na Startu', url: () => '/', cil: true },
  ],
  zavod: [
    { id: 'karta', label: 'Na stránce Závody', url: () => '/zavody', cil: true },
    { id: 'detail', label: 'Otevřená karta', url: () => '/zavody', cil: true, otevrit: true },
  ],
};

class NahledPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._mobile = false;
    this._pohled = null;
    this._pole = null;        // pole formuláře z blueprintu
    this._ulozeno = null;     // uložená verze {header, content}
    this._posledni = '';      // poslední odeslaný koncept (JSON)
    this._navrh = null;       // {id, klic}
    this._ceka = null;
    this._onInvalidate = () => setTimeout(() => this._nactiUlozene().then(() => this._tik(true)), 700);
  }

  connectedCallback() {
    this._render();
    window.addEventListener('grav:invalidate', this._onInvalidate);
    if (window.ResizeObserver) { this._ro = new ResizeObserver(() => this._fit()); this._ro.observe(this); }
    this._onWinResize = () => this._ukotvit();
    window.addEventListener('resize', this._onWinResize);
    this._ukotvit();
    this._start();
  }

  disconnectedCallback() {
    window.removeEventListener('grav:invalidate', this._onInvalidate);
    window.removeEventListener('resize', this._onWinResize);
    this._ro?.disconnect();
    clearInterval(this._timer);
    clearTimeout(this._ceka);
    document.getElementById('obsah-nahled-dock')?.remove();
  }

  /**
   * Administrace otevírá panel jako překryvné okno (ztmavené pozadí, klik vedle ho zavře).
   * U živého náhledu je potřeba psát do formuláře, takže pozadí propouští kliknutí
   * a formulář se zúží, aby nebyl schovaný pod panelem.
   */
  _ukotvit() {
    const w = Math.round(Math.min(900, Math.max(460, window.innerWidth * 0.46)));
    this.dispatchEvent(new CustomEvent('resize', { detail: { width: w } }));
    let st = document.getElementById('obsah-nahled-dock');
    if (!st) { st = document.createElement('style'); st.id = 'obsah-nahled-dock'; document.head.appendChild(st); }
    st.textContent = `.cp-backdrop{pointer-events:none!important;background:transparent!important;backdrop-filter:none!important}
      main{margin-right:${w}px!important;transition:margin-right .25s}`;
  }

  get _route() { return (window.__GRAV_PAGE_ROUTE || '/').replace(/^\/?/, '/'); }

  async _start() {
    this._stav('nacitam');
    await this._nactiUlozene();
    const tpl = this._ulozeno?.template || '';
    this._template = tpl;
    try { this._pole = data(await API().get('/obsah/nahled-pole?template=' + encodeURIComponent(tpl)))?.pole || []; }
    catch (e) { this._pole = []; }
    const p = POHLEDY[tpl];
    this._pohled = p ? p[0].id : null;
    this._render();
    this._tik(true);
    this._timer = setInterval(() => this._tik(false), 700);
  }

  async _nactiUlozene() {
    try {
      const d = data(await API().get('/pages' + this._route));
      this._ulozeno = { header: d.header || {}, content: d.content ?? '', template: d.template || '' };
    } catch (e) { this._ulozeno = this._ulozeno || { header: {}, content: '', template: '' }; }
  }

  /* ---------- čtení formuláře ---------- */

  _radky() {
    const out = new Map();
    document.querySelectorAll('main div.grid').forEach((r) => {
      if (r.children.length < 2) return;
      const sp = r.firstElementChild.querySelector('span.font-semibold');
      if (!sp) return;
      const label = [...sp.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (label && !out.has(label)) out.set(label, r.children[1]);
    });
    return out;
  }

  _cm(el) {
    const c = el && el.querySelector('.cm-content');
    const v = c && (c.cmTile?.view || c.cmView?.view);
    return v && v.state ? v.state.doc.toString() : null;
  }

  _hodnota(f, box) {
    switch (f.type) {
      case 'text': case 'email': case 'url': case 'number': {
        const i = box.querySelector('input'); return i ? i.value : undefined;
      }
      case 'textarea': {
        const t = box.querySelector('textarea'); return t ? t.value : undefined;
      }
      case 'markdown': case 'editor': return this._cm(box) ?? undefined;
      case 'datetime': case 'date': {
        const s = [...box.querySelectorAll('[role=spinbutton]')].map((e) => e.textContent.trim());
        if (s.length >= 3 && s.slice(0, 3).every((x) => /^\d+$/.test(x))) {
          const d = `${s[2]}-${s[1].padStart(2, '0')}-${s[0].padStart(2, '0')}`;
          return s.length >= 5 && /^\d+$/.test(s[3]) && /^\d+$/.test(s[4]) ? `${d} ${s[3].padStart(2, '0')}:${s[4].padStart(2, '0')}` : d;
        }
        const i = box.querySelector('input'); return i && i.value ? i.value : undefined;
      }
      case 'toggle': case 'radio': {
        const b = [...box.querySelectorAll('button')].find((x) => /\btext-white\b/.test(x.className) && !/text-muted-foreground/.test(x.className));
        const o = b && (f.options || []).find((x) => x.label === b.textContent.trim());
        if (!o) return undefined;
        return f.bool ? o.value === '1' || o.value === 'true' : o.value;
      }
      case 'select': {
        const s = box.querySelector('select'); if (s) return s.value;
        const t = (box.querySelector('button, [role=combobox]')?.textContent || '').trim();
        const o = (f.options || []).find((x) => x.label === t);
        return o ? o.value : undefined;
      }
      case 'file': {
        const n = [...box.querySelectorAll('span, p, div, a')].find((e) => e.childElementCount === 0 && /\.(webp|jpe?g|png|gif|svg|pdf)$/i.test(e.textContent.trim()));
        return n ? n.textContent.trim() : (box.querySelector('input[type=file], [class*=uppy], [class*=drop]') ? '' : undefined);
      }
      default: return undefined;
    }
  }

  _seznam(f) {
    const l = [...document.querySelectorAll('main label')].find((e) => e.textContent.trim() === f.label);
    const box = l && l.parentElement && l.parentElement.parentElement;
    const items = box && box.children[1] ? [...box.children[1].children] : null;
    if (!items) return undefined;
    return items.map((it) => {
      const vals = [...it.querySelectorAll('input, textarea')].map((i) => i.value);
      const o = {};
      (f.sub || []).forEach((k, i) => { o[k] = vals[i] ?? ''; });
      return o;
    }).filter((o) => Object.values(o).some((v) => String(v).trim() !== ''));
  }

  _obsahEditoru() {
    let res = null;
    const h = (e) => { res = e.detail; };
    window.addEventListener('grav:editor:content-response', h, { once: true });
    window.dispatchEvent(new CustomEvent('grav:editor:get-content'));
    window.removeEventListener('grav:editor:content-response', h);
    return res;
  }

  _koncept() {
    const header = {};
    let content;
    const radky = this._radky();
    for (const f of this._pole || []) {
      let v;
      try {
        if (f.type === 'list') v = this._seznam(f);
        else if (radky.has(f.label)) v = this._hodnota(f, radky.get(f.label));
      } catch (e) { v = undefined; }
      if (v === undefined) continue;
      if (f.name === 'content') content = v; else header[f.name] = v;
    }
    const ed = this._obsahEditoru();
    if (ed && typeof ed.content === 'string' && (!ed.route || ed.route === this._route)) content = ed.content;
    return { header, content: content ?? this._ulozeno?.content ?? '' };
  }

  /** Liší se rozepsaná verze od uložené? (porovnává jen pole, která formulář opravdu ukazuje) */
  _zmeneno(k) {
    const u = this._ulozeno || { header: {}, content: '' };
    const norm = (x) => JSON.stringify(x ?? '').replace(/\\r/g, '');
    if (norm(k.content.trimEnd()) !== norm(String(u.content || '').trimEnd())) return true;
    const vychozi = Object.fromEntries((this._pole || []).map((f) => [f.name, f.default]));
    return Object.keys(k.header).some((n) => {
      const a = k.header[n];
      let b = n.split('.').reduce((o, p) => (o && typeof o === 'object' ? o[p] : undefined), u.header);
      if (b === undefined || b === null) b = vychozi[n]; // pole chybí v souboru = platí výchozí hodnota
      if (typeof a === 'boolean') return a !== (b === true || b === 1 || b === '1' || b === 'true');
      if (Array.isArray(a)) return norm(a) !== norm((b || []).map((o) => Object.fromEntries(Object.keys(o).map((x) => [x, String(o[x] ?? '')]))));
      return String(a ?? '') !== String(b ?? '');
    });
  }

  /** Kontrola obsahu: na co si dát pozor, než se uloží (koncept, chybějící popisy, staré datum…). */
  _kontrola(k) {
    const h = { ...(this._ulozeno?.header || {}), ...k.header };
    const out = [];
    const prazdne = (v) => v === undefined || v === null || String(v).trim() === '';
    const datum = h.date ? new Date(String(h.date).replace(' ', 'T')) : null;
    const dnes = new Date();
    if (h.published === false) out.push(['w', 'Koncept: návštěvníci ho neuvidí, dokud nezapnete „Zveřejněno“.']);
    if (prazdne(h.title)) out.push(['e', 'Chybí nadpis.']);
    if (this._template === 'aktualita') {
      if (prazdne(h.perex)) out.push(['e', 'Chybí podnadpis (perex).']);
      else if (String(h.perex_list || h.perex).length > 220) out.push(['i', 'Text do seznamu je dlouhý, v kartě se zkrátí. Zkuste „Kratší text do seznamu“.']);
      if (prazdne(h.image)) out.push(['w', 'Chybí obrázek do seznamu – karta bude bez fotky.']);
      else if (prazdne(h.image_alt)) out.push(['i', 'Doplňte popis obrázku (pro nevidomé a vyhledávače).']);
      if (datum && datum > dnes) out.push(['i', 'Datum je v budoucnu – aktualita se přesto ukáže hned.']);
      if (String(k.content || '').trim().length < 40) out.push(['i', 'Text aktuality je hodně krátký.']);
    }
    if (this._template === 'zavod') {
      if (prazdne(h.poster)) out.push(['w', 'Chybí plakát.']);
      else if (prazdne(h.poster_alt)) out.push(['i', 'Doplňte popis plakátu (pro nevidomé a vyhledávače).']);
      if (datum && !h.archiv && datum < new Date(dnes.getTime() - 86400000)) out.push(['w', 'Závod už proběhl – nepřesunout ho do archivu?']);
      if (datum && h.archiv && datum > dnes) out.push(['w', 'Závod je v archivu, ale teprve bude.']);
      if (h.archiv && prazdne(h.vysledky)) out.push(['i', 'V archivu chybí výsledky a průběh závodu.']);
      if (!h.archiv && !(h.program || []).length) out.push(['i', 'Nadcházející závod nemá vyplněný program dne.']);
    }
    const el = this.shadowRoot.querySelector('.kontrola');
    if (!el) return;
    el.hidden = !out.length;
    el.innerHTML = out.map(([t, m]) => `<span class="k ${t}">${m.replace(/</g, '&lt;')}</span>`).join('');
  }

  /* ---------- odeslání a načtení náhledu ---------- */

  _tik(hned) {
    if (!this._pole) return;
    let k;
    try { k = this._koncept(); } catch (e) { return; }
    const s = JSON.stringify(k);
    const zm = this._zmeneno(k);
    if (s === this._posledni && !hned) return;
    this._kon = k;
    try { this._kontrola(k); } catch (e) { /* nic */ }
    this._stav(zm ? 'zmeny' : 'ulozeno', true);
    clearTimeout(this._ceka);
    this._ceka = setTimeout(() => this._odeslat(k, s, zm), hned ? 0 : 450);
  }

  async _odeslat(k, s, zm) {
    this._posledni = s;
    this._stav('obnovuji', zm);
    try {
      this._navrh = data(await API().post('/obsah/nahled-zive', { route: this._route, header: k.header, content: k.content }));
    } catch (e) {
      this._navrh = null;
    }
    this._zmeny = zm;
    this._nacist();
  }

  _url() {
    const p = (POHLEDY[this._template] || []).find((x) => x.id === this._pohled);
    const u = new URL(p ? p.url(this._route) : this._route, window.location.origin);
    if (this._navrh?.id) { u.searchParams.set('_nahled', this._navrh.klic); u.searchParams.set('_navrh', this._navrh.id); }
    u.searchParams.set('_t', String(Date.now()));
    return u.toString();
  }

  /** Načte novou verzi do skrytého rámu a po načtení ho vymění za viditelný (bez bliknutí, se stejným posunem). */
  _nacist(novyPohled) {
    const frame = this.shadowRoot.querySelector('.frame');
    if (!frame) return;
    const stary = frame.querySelector('iframe.on');
    let y = 0;
    try { y = stary?.contentWindow?.scrollY || 0; } catch (e) { /* jiný původ */ }
    const f = document.createElement('iframe');
    f.title = 'Náhled stránky';
    f.className = 'next';
    this._velikost(f);
    f.addEventListener('load', () => {
      const p = (POHLEDY[this._template] || []).find((x) => x.id === this._pohled);
      try { this._pripravit(f, p, novyPohled || !stary ? null : y); } catch (e) { /* nic */ }
      requestAnimationFrame(() => {
        f.className = 'on';
        frame.querySelectorAll('iframe').forEach((x) => { if (x !== f) x.remove(); });
        this._stav(this._zmeny ? 'zmeny' : 'ulozeno');
      });
    }, { once: true });
    frame.querySelectorAll('iframe.next').forEach((x) => x.remove());
    f.src = this._url();
    frame.appendChild(f);
  }

  /** Úpravy načteného náhledu: vypnout odkazy, posun na upravovanou kartu. */
  _pripravit(f, p, y) {
    const w = f.contentWindow, d = f.contentDocument;
    if (!d) return;
    const st = d.createElement('style');
    st.textContent = '[data-nahled="' + CSS.escape(this._route) + '"]{scroll-margin:140px}';
    d.head.appendChild(st);
    d.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (a && !a.getAttribute('href').startsWith('#')) { e.preventDefault(); this._toast('Odkazy jsou v náhledu vypnuté.'); }
    }, true);
    const cil = p && p.cil ? d.querySelector('[data-nahled="' + CSS.escape(this._route) + '"]') : null;
    if (p && p.otevrit && cil) {
      const b = cil.querySelector('.pc__in');
      if (b) setTimeout(() => b.click(), 60);
    }
    if (y !== null && y !== undefined) {
      w.scrollTo(0, y);
      setTimeout(() => w.scrollTo(0, y), 80);
    } else if (cil) {
      setTimeout(() => cil.scrollIntoView({ block: 'center', inline: 'center' }), 80);
    } else if (p && p.cil && !cil) {
      this._toast('Na této stránce se zatím neukazuje (např. je to koncept nebo není mezi posledními).');
    }
  }

  _toast(t) {
    const el = this.shadowRoot.querySelector('.toast');
    if (!el) return;
    el.textContent = t; el.hidden = false;
    clearTimeout(this._tt); this._tt = setTimeout(() => { el.hidden = true; }, 3200);
  }

  _stav(s, zm) {
    const el = this.shadowRoot.querySelector('.stav');
    if (!el) return;
    const t = {
      nacitam: ['Načítám…', ''],
      obnovuji: [zm ? 'Neuložené změny · obnovuji…' : 'Obnovuji…', zm ? 'zm' : ''],
      zmeny: ['Neuložené změny', 'zm'],
      ulozeno: ['Shoduje se s uloženou verzí', 'ok'],
    }[s];
    el.textContent = t[0];
    el.className = 'stav ' + t[1];
  }

  /* ---------- vzhled ---------- */

  /** Rozměry: počítač se vykreslí v šířce 1440 px a zmenší do panelu (k), telefon v šířce 390 px. */
  _rozmer() {
    const stage = this.shadowRoot.querySelector('.stage');
    const cw = Math.max(320, (stage?.clientWidth || 900) - 24);
    const ch = Math.max(400, (stage?.clientHeight || 700) - 24);
    if (this._mobile) return { w: 390, h: ch, k: 1 };
    const k = Math.min(1, cw / 1440);
    return { w: 1440, h: ch / k, k };
  }

  _velikost(f) {
    const r = this._rozmer();
    f.style.cssText = `width:${r.w}px;height:${r.h}px;transform:scale(${r.k});transform-origin:top left;`;
  }

  _fit() {
    const frame = this.shadowRoot.querySelector('.frame');
    if (!frame) return;
    const r = this._rozmer();
    frame.style.width = r.w * r.k + 'px';
    frame.style.height = r.h * r.k + 'px';
    frame.querySelectorAll('iframe').forEach((f) => this._velikost(f));
  }

  /** Administrace na událost „close“ panel zavře (stejně jako tlačítko oka v liště stránky). */
  _close() {
    this.dispatchEvent(new CustomEvent('close'));
  }

  _render() {
    const pohledy = POHLEDY[this._template] || [];
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: flex; flex-direction: column; height: 100%; min-height: 70vh; color: inherit; font: inherit; position: relative; }
        .bar { display: flex; gap: 8px; align-items: center; padding: 10px 12px; border-bottom: 1px solid rgba(128,128,128,.35); flex-wrap: wrap; }
        .t { display: flex; flex-direction: column; gap: 3px; margin-right: auto; }
        .t b { font-size: 15px; }
        .stav { font-size: 12.5px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; opacity: .8; }
        .stav::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: rgba(128,128,128,.7); }
        .stav.zm { color: #e8a317; opacity: 1; } .stav.zm::before { background: #e8a317; }
        .stav.ok { color: #3fb27f; opacity: 1; } .stav.ok::before { background: #3fb27f; }
        .seg { display: inline-flex; border: 1px solid rgba(128,128,128,.5); border-radius: 9px; padding: 2px; gap: 2px; }
        .seg button { border: 0; border-radius: 7px; }
        button { font: inherit; font-size: 13.5px; font-weight: 600; padding: 7px 12px; border-radius: 8px; border: 1px solid rgba(128,128,128,.5); background: transparent; color: inherit; cursor: pointer; }
        button.on { background: var(--primary, #e24427); border-color: var(--primary, #e24427); color: #fff; }
        button.ico { padding: 7px 9px; display: inline-flex; }
        button.x { display: inline-flex; align-items: center; gap: 7px; color: var(--primary, #e24427); border: 2px solid var(--primary, #e24427); }
        button.x:hover { background: var(--primary, #e24427); color: #fff; }
        .hint { padding: 8px 14px; font-size: 13px; opacity: .75; border-bottom: 1px solid rgba(128,128,128,.2); }
        .kontrola { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 12px; border-bottom: 1px solid rgba(128,128,128,.2); }
        .kontrola[hidden] { display: none; }
        .k { font-size: 12.5px; line-height: 1.35; padding: 5px 9px; border-radius: 7px; border: 1px solid; }
        .k.e { color: #ef5a4a; border-color: rgba(239,90,74,.5); background: rgba(239,90,74,.1); }
        .k.w { color: #e8a317; border-color: rgba(232,163,23,.5); background: rgba(232,163,23,.1); }
        .k.i { color: inherit; opacity: .85; border-color: rgba(128,128,128,.4); background: rgba(128,128,128,.08); }
        .stage { flex: 1; display: flex; justify-content: center; align-items: flex-start; background: rgba(128,128,128,.12); padding: 12px; overflow: auto; }
        .frame { position: relative; overflow: hidden; border-radius: 10px; box-shadow: 0 6px 24px rgba(0,0,0,.25); background: #fff; }
        iframe { position: absolute; top: 0; left: 0; display: block; border: 0; background: #fff; }
        iframe.next { visibility: hidden; }
        .toast { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); background: rgba(20,20,20,.92); color: #fff; font-size: 13px; padding: 9px 14px; border-radius: 8px; max-width: 90%; text-align: center; }
      </style>
      <div class="bar">
        <div class="t"><b>Živý náhled</b><span class="stav">Načítám…</span></div>
        ${pohledy.length ? `<div class="seg pohled">${pohledy.map((p) => `<button type="button" data-p="${p.id}" class="${p.id === this._pohled ? 'on' : ''}">${p.label}</button>`).join('')}</div>` : ''}
        <div class="seg"><button type="button" class="d ${this._mobile ? '' : 'on'}">Počítač</button><button type="button" class="m ${this._mobile ? 'on' : ''}">Telefon</button></div>
        <button type="button" class="ico r" title="Obnovit náhled"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg></button>
        <button type="button" class="x" title="Zavřít náhled"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 2l10 10M12 2L2 12"/></svg>Zavřít</button>
      </div>
      <div class="hint">Ukazuje i rozepsané změny, ještě před uložením. Na web se dostanou až po kliknutí na „Uložit“.</div>
      <div class="kontrola" hidden></div>
      <div class="stage"><div class="frame"></div></div>
      <div class="toast" hidden></div>`;
    const q = (s) => this.shadowRoot.querySelector(s);
    q('.d').addEventListener('click', () => { this._mobile = false; this._render(); this._nacist(true); });
    q('.m').addEventListener('click', () => { this._mobile = true; this._render(); this._nacist(true); });
    q('.r').addEventListener('click', () => { this._tik(true); });
    q('.x').addEventListener('click', () => this._close());
    this.shadowRoot.querySelectorAll('.pohled button').forEach((b) => b.addEventListener('click', () => {
      this._pohled = b.dataset.p; this._render(); this._nacist(true);
    }));
    this._fit();
    if (this._navrh || this._pole) this._stav(this._zmeny ? 'zmeny' : 'ulozeno');
    if (this._kon) try { this._kontrola(this._kon); } catch (e) { /* nic */ }
  }
}

if (TAG && !customElements.get(TAG)) customElements.define(TAG, NahledPanel);
