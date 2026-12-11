/**
 * Stránka „Aktuality“ a „Závody“ v administraci: přehled všech položek, klik otevře úpravu.
 * Adresa: /plugin/obsah#/aktuality   nebo   #/zavody
 */
const TAG = window.__GRAV_PAGE_TAG;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dmy = (s) => { const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/); return m ? `${+m[3]}. ${+m[2]}. ${m[1]}` : ''; };

class SeznamPage extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._onHash = () => this._load();
    this._onInvalidate = () => setTimeout(() => this._load(), 400);
  }

  connectedCallback() {
    this._last = location.pathname; this._poll = setInterval(() => { if (location.pathname !== this._last && location.pathname.includes('/plugin/obsah')) { this._last = location.pathname; this._load(); } }, 300);
    window.addEventListener('grav:invalidate', this._onInvalidate);
    this._load();
  }

  disconnectedCallback() {
    clearInterval(this._poll);
    window.removeEventListener('grav:invalidate', this._onInvalidate);
  }

  _typ() { const p = location.pathname.replace(/\/+$/, ''); return p.endsWith('/navod') ? 'navod' : p.endsWith('/zavody') ? 'zavody' : 'aktuality'; }

  async _load() {
    const typ = this._typ();
    if (typ === 'navod') { this._navod(); return; }
    this._render(typ, null);
    try {
      const r = await window.__GRAV_API.get('/obsah/seznam?typ=' + typ);
      const d = r?.data ?? r;
      this._render(typ, d?.items ?? []);
    } catch (e) {
      this._render(typ, [], String(e?.message || 'Seznam se nepodařilo načíst.'));
    }
  }


  _navod() {
    const steps = (arr) => `<ol>${arr.map((x) => `<li>${x}</li>`).join('')}</ol>`;
    const sec = (id, title, intro, body) => `<section id="${id}"><h2>${title}</h2>${intro ? `<p class="in">${intro}</p>` : ''}${body}</section>`;
    const S = [
      sec('akt', '1. Jak přidat aktualitu', 'Aktualita se objeví na Aktualitách a nejnovější i na úvodní stránce webu.', steps([
        'V levém menu klikněte na <b>Aktuality</b> a pak na červené tlačítko <b>+ Nová aktualita</b> (nebo nahoře <b>Nová aktualita</b>).',
        'Napište <b>Nadpis</b> a potvrďte. Otevře se formulář aktuality. <b>Datum zveřejnění</b> je už předvyplněné na dnešek.',
        'Vyplňte <b>Podnadpis (perex)</b>. Je to krátká věta, která se ukáže pod nadpisem.',
        'Volitelně napište <b>Kratší text do seznamu</b>. Když ho nevyplníte, použije se perex.',
        '<b>Obrázek do seznamu</b>: klikněte na pole a nahrajte fotku přímo z počítače. U <b>Výřezu obrázku</b> vyberte, jaká část fotky se ukáže (třeba střed nebo horní část). <b>Popis obrázku</b> stačí stručný (např. „Jezdec v zatáčce“).',
        'Do <b>Textu aktuality</b> pište jako ve Wordu. Fotku do textu vložíte tlačítkem s obrázkem v liště editoru: otevře se výběr souboru z počítače nebo telefonu, fotka se nahraje a vloží tam, kde máte kurzor. Když pak kliknete na řádek s fotkou, dole se ukáže <b>Velikost fotky</b> (malá až celá šířka).',
        'Zkontrolujte, že je zapnuto <b>Zveřejněno</b>. Vypnuté = koncept, na webu není vidět.',
        'Kdykoli během psaní klikněte vpravo nahoře na <b>ikonku oka</b>. Vedle formuláře se otevře <b>Živý náhled</b>: ukazuje aktualitu přesně jak bude na webu, i s neuloženými změnami, a mění se rovnou při psaní. Nahoře přepnete <b>Článek / V Aktualitách / Na Startu</b> a <b>Počítač / Telefon</b>; žlutě a červeně vás upozorní, co chybí (třeba popis obrázku).',
        'Až je vše hotové, klikněte vpravo nahoře na <b>Uložit</b>. Teprve potom se změny objeví na webu.',
      ])),
      sec('zav', '2. Jak přidat nadcházející závod', 'Nejbližší závod se ukáže na úvodní stránce i na stránce Závody.', steps([
        'V menu klikněte na <b>Závody</b> a pak na <b>+ Nový závod</b>.',
        'Napište <b>Název závodu</b> a potvrďte.',
        'Nastavte <b>Datum a čas startu</b>. Podle data se závody řadí.',
        'Nahrajte <b>Plakát</b> přímo do pole. Když je plakát na šířku, zapněte <b>Plakát je na šířku</b>. Doplňte stručný popis plakátu.',
        'V <b>Popisu závodu</b> napište pár vět, o co jde.',
        'Přepněte na záložku <b>Program a informace</b>. Do <b>Programu dne</b> přidávejte řádky (čas a co se děje), do <b>Vstupného</b> řádky (kdo a cena), do <b>Informací pro jezdce</b> řádky (co a kdy nebo kolik). Přidat, smazat nebo přesunout řádek jde tlačítky u řádku.',
        'Klikněte na <b>Uložit</b>.',
      ])),
      sec('arch', '3. Jak přesunout závod do archivu a přidat výsledky', 'Po závodě stačí pár kliknutí. Závod zmizí z nadcházejících a objeví se v archivu s výsledky.', steps([
        'V menu klikněte na <b>Závody</b> a otevřete uplynulý závod.',
        'Zapněte <b>Přesunout do archivu</b>.',
        'Přepněte na záložku <b>Výsledky</b> a do pole <b>Výsledky a průběh závodu</b> napište text, případně vložte obrázky nebo odkazy na výsledkové listiny.',
        'Klikněte na <b>Uložit</b>.',
      ])),
      sec('tr', '4. Tréninkové dny, poznámka a zavření tratě', 'Když se dočasně netrénuje (údržba, počasí), stačí trať zavřít jedním přepínačem.', steps([
        'Zavření tratě: v menu klikněte na <b>Tréninky a SMX</b> a přepněte na záložku <b>Stav tratě</b>. Zapněte <b>Trať je dočasně uzavřená</b>, vyplňte <b>Nejbližší trénink</b> (např. sobota 12. 12.) a <b>Důvod uzavření</b> a dejte <b>Uložit</b>. Na všech stránkách se objeví červený pruh a přes tréninkové dny páska „Dočasně se netrénuje“.',
        'Až se zase trénuje, přepínač vypněte a <b>Uložit</b>.',

        'Dny a časy: v <b>Tréninky a SMX</b> přepněte na záložku <b>Tréninkové dny</b>.',
        'Řádky <b>Den</b> a <b>Čas</b> upravte přímo. Nový řádek přidáte tlačítkem pod seznamem, nepotřebný smažete křížkem.',
        'Do <b>Poznámky pod dny</b> napište třeba změnu kvůli počasí.',
        '<b>Uložit</b>.',
      ])),
      sec('cen', '5. Změna ceníku tréninků', '', steps([
        'V menu klikněte na <b>Tréninky a SMX</b> a přepněte na záložku <b>Ceník</b>.',
        'Vidíte tři pole: <b>Dospělí</b>, <b>Ženy</b> a <b>Děti do 80 ccm</b>. Přepište v nich jen číslo (cenu v korunách, např. 400).',
        '<b>Uložit</b>. Změna se hned ukáže na stránce Tréninky.',
      ])),
      sec('smx', '6. SMX soustředění (zapnout, vypnout, upravit)', 'SMX blok se na stránce Tréninky ukáže jen, když je zapnutý.', steps([
        'V menu klikněte na <b>Tréninky a SMX</b> a přepněte na záložku <b>SMX soustředění</b>.',
        'Zapnutím <b>Zobrazit SMX soustředění na stránce</b> se blok objeví, vypnutím zmizí (údaje zůstanou uložené).',
        'Vyplňte <b>Termín</b>, <b>Popis</b> a nahrajte <b>Plakát</b>.',
        'V <b>Údajích</b> přidávejte řádky (začátek, konec, cena, kapacita…) s názvem a hodnotou.',
        'U <b>Tlačítek</b> napište text, nahrajte soubor (třeba přihlášku) přímo do pole, nebo místo souboru zadejte odkaz začínající https://.',
        'Doplňte <b>E-mail pro přihlášky</b> a <b>Uložit</b>.',
      ])),
      sec('uprav', '7. Jak upravit nebo smazat existující věc', '', steps([
        'Klikněte na <b>Aktuality</b> nebo <b>Závody</b>. Vidíte seznam všech položek.',
        'Klikem na řádek otevřete úpravu, změňte, co potřebujete, a dejte <b>Uložit</b>.',
        'Aby věc zmizela z webu, ale nepřišla se o ni, vypněte <b>Zveřejněno</b> (koncept).',
        'Smazání: v úpravě dole nebo v nabídce u stránky najdete <b>Smazat</b>. Smazané se nedá vrátit, raději použijte koncept.',
      ])),
      sec('vlozit', '8. Jak vložit fotku do textu', 'Fotku můžete dát přímo do textu aktuality nebo výsledků závodu, kamkoli potřebujete.', steps([
        'V <b>Textu aktuality</b> (nebo ve výsledcích závodu) klikněte myší do místa, kam má fotka přijít.',
        'V liště nad textem klikněte na <b>ikonku obrázku</b> (čtvereček s horami a sluncem, vedle ikonky řetízku).',
        'Otevře se okno pro výběr souboru. Vyberte fotku ze svého počítače nebo telefonu (můžete i víc fotek najednou) a potvrďte.',
        'Chvilku počkejte, objeví se zpráva <b>Fotka je vložená</b>. Fotka se sama zmenší, nahraje a v textu se objeví řádek začínající <code>![Fotka]</code>. Ten nemažte, je to samotná fotka.',
        'Klikněte na řádek s fotkou. Dole se ukáže lišta <b>Velikost fotky</b>. Vyberte <b>Malá</b> (25 %), <b>Střední</b> (50 %), <b>Velká</b> (75 %) nebo <b>Celá šířka</b> (100 %). Zvolená velikost je zvýrazněná červeně.',
        'Chcete-li změnit popis fotky, přepište slovo <b>Fotka</b> v hranatých závorkách, třeba na <code>![Jezdec v zatáčce]</code>.',
        'Fotku odstraníte smazáním celého řádku s ní.',
        'Zkontrolujte výsledek v <b>Živém náhledu</b> (ikonka oka): ukáže kartu závodu na stránce Závody i otevřenou, ještě před uložením. Pak klikněte na <b>Uložit</b>.',
      ])),
      sec('foto', '9. Tipy k fotkám a textu', '', `<ul>
        <li>Fotky nahrávejte rovnou do formuláře ve formátu JPG, PNG nebo WebP.</li>
        <li>Fotky z mobilu nemusíte zmenšovat. Web je po nahrání sám zmenší a pro telefon i počítač připraví vhodné velikosti.</li>
        <li>Popis obrázku vždy vyplňte, pomáhá nevidomým i vyhledávačům.</li>
        <li>Plakáty nahrávejte v původním poměru stran, nezkreslujte je.</li>
        <li>Změny jsou na webu hned po kliknutí na <b>Uložit</b>. Kdyby se nic neukázalo, zkuste na webu Ctrl+F5.</li>
      </ul>`),
      sec('kdyz', '10. Když se něco pokazí', '', `<ul>
        <li><b>Změna se na webu neukázala:</b> zkontrolujte, že je zapnuto <b>Zveřejněno</b>, že jste klikli na <b>Uložit</b>, a obnovte stránku (Ctrl+F5).</li>
        <li><b>Chyba při ukládání:</b> zkontrolujte povinná pole (nadpis, datum). Kdyby to nepomohlo, napište mi, ideálně s fotkou obrazovky.</li>
        <li><b>Nevíte si vůbec rady:</b> vypněte web na přehledu (dlaždice <b>Údržba webu</b>, tlačítko pro vypnutí). Návštěvníci uvidí stránku „Web je v údržbě“ a nic se jim nerozbije. Pak mi zavolejte, vše dáme do pořádku a web zase zapneme.</li>
        <li><b>Zapomenuté heslo:</b> na přihlašovací stránce klikněte na „Zapomenuté heslo“, nebo mi napište.</li>
      </ul>`),
    ];
    const toc = S.map((x) => { const m = x.match(/id="(\w+)"><h2>([^<]+)/); return `<a href="#${m[1]}" data-t="${m[1]}">${m[2]}</a>`; }).join('');
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; padding: 8px 4px 50px; color: inherit; font: inherit; max-width: 900px; }
        h1 { margin: 0 0 6px; font-size: 28px; }
        .lead { margin: 0 0 20px; opacity: .75; font-size: 16px; }
        nav { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 26px; }
        nav a { font-size: 14px; font-weight: 600; padding: 7px 13px; border-radius: 999px; border: 1px solid rgba(128,128,128,.4); color: inherit; text-decoration: none; cursor: pointer; }
        nav a:hover { border-color: var(--primary, hsl(8 92% 52%)); color: var(--primary, hsl(8 92% 52%)); }
        section { padding: 18px 22px; margin-bottom: 14px; border-radius: 12px; border: 1px solid rgba(128,128,128,.3); background: rgba(128,128,128,.06); scroll-margin-top: 80px; }
        h2 { margin: 0 0 8px; font-size: 20px; }
        .in { margin: 0 0 8px; opacity: .75; }
        ol, ul { margin: 8px 0 0; padding-left: 24px; display: grid; gap: 8px; line-height: 1.5; }
        li::marker { color: var(--primary, hsl(8 92% 52%)); font-weight: 700; }
        .help { margin-top: 26px; padding: 22px 24px; border-radius: 12px; background: var(--primary, hsl(8 92% 52%)); color: #fff; }
        .help h2 { color: #fff; }
        .help p { margin: 0 0 12px; }
        .help a { color: #fff; font-weight: 700; }
        .help ul { list-style: none; padding: 0; margin: 0; }
        .help li { font-size: 17px; }
      </style>
      <h1>Návod</h1>
      <p class="lead">Krok za krokem, jak spravovat web. Klikněte na téma, které potřebujete.</p>
      <nav>${toc}</nav>
      ${S.join('')}
      <div class="help">
        <h2>Nevíte si rady? Napište mi nebo zavolejte</h2>
        <p>Rád pomůžu. Stačí popsat, co se děje (nejlépe s fotkou obrazovky).</p>
        <ul>
          <li>Vojtěch Taclík – tvůrce webu</li>
          <li>Telefon: <a href="tel:+420772728673">772 728 673</a></li>
          <li>E-mail: <a href="mailto:vojtataclik@seznam.cz">vojtataclik@seznam.cz</a></li>
          <li>Web: <a href="https://tacekdesign.com" target="_blank" rel="noopener noreferrer">tacekdesign.com</a></li>
        </ul>
      </div>`;
    this.shadowRoot.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      this.shadowRoot.getElementById(a.dataset.t)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  }

  _nova(typ) {
    const kind = typ === 'zavody' ? 'zavod' : 'aktualita';
    window.__GRAV_DIALOGS?.open?.({
      kind: 'component', plugin: 'obsah', component: 'nova',
      title: kind === 'zavod' ? 'Nový závod' : 'Nová aktualita', props: { kind }, size: 'md',
    });
  }

  _edit(route) { window.__GRAV_NAVIGATE?.((window.__GRAV_ADMIN_BASE || '') + '/pages/edit' + route); }

  _row(it, typ) {
    const badges = [];
    if (typ === 'zavody') badges.push(it.archiv ? '<span class="b arch">Archiv</span>' : '<span class="b up">Nadcházející</span>');
    if (!it.published) badges.push('<span class="b draft">Koncept</span>');
    return `<button type="button" class="row" data-route="${esc(it.route)}">
      <span class="d">${esc(dmy(it.date))}</span>
      <span class="t"><b>${esc(it.title)}</b>${it.perex ? `<small>${esc(it.perex)}</small>` : ''}</span>
      <span class="bs">${badges.join('')}</span>
      <span class="go" aria-hidden="true">Upravit ›</span>
    </button>`;
  }

  _render(typ, items, error) {
    const zav = typ === 'zavody';
    let body;
    if (error) body = `<p class="msg err">${esc(error)}</p>`;
    else if (items === null) body = '<p class="msg">Načítám…</p>';
    else if (!items.length) body = `<p class="msg">${zav ? 'Zatím žádné závody.' : 'Zatím žádné aktuality.'}</p>`;
    else if (zav) {
      const up = items.filter((i) => !i.archiv).sort((a, b) => a.ts - b.ts);
      const ar = items.filter((i) => i.archiv);
      body = (up.length ? `<h2>Nadcházející</h2><div class="list">${up.map((i) => this._row(i, typ)).join('')}</div>` : '<h2>Nadcházející</h2><p class="msg">Žádný nadcházející závod.</p>')
        + (ar.length ? `<h2>Archiv</h2><div class="list">${ar.map((i) => this._row(i, typ)).join('')}</div>` : '');
    } else body = `<div class="list">${items.map((i) => this._row(i, typ)).join('')}</div>`;

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; padding: 8px 4px 40px; color: inherit; font: inherit; }
        .head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
        h1 { margin: 0; font-size: 28px; }
        h2 { margin: 26px 0 10px; font-size: 14px; letter-spacing: .12em; text-transform: uppercase; opacity: .7; }
        .new { font: inherit; font-size: 16px; font-weight: 700; padding: 12px 22px; border-radius: 10px; border: 0; background: var(--primary, hsl(8 92% 52%)); color: #fff; cursor: pointer; }
        .new:hover { filter: brightness(1.08); }
        .list { display: grid; gap: 8px; }
        .row { display: grid; grid-template-columns: 120px 1fr auto auto; gap: 16px; align-items: center; text-align: left; width: 100%; padding: 14px 18px; border-radius: 10px; border: 1px solid rgba(128,128,128,.35); background: rgba(128,128,128,.07); color: inherit; font: inherit; cursor: pointer; }
        .row:hover { border-color: var(--primary, hsl(8 92% 52%)); background: color-mix(in srgb, var(--primary, hsl(8 92% 52%)) 12%, transparent); }
        .d { font-variant-numeric: tabular-nums; opacity: .8; font-size: 15px; }
        .t { display: grid; gap: 2px; min-width: 0; }
        .t b { font-size: 17px; }
        .t small { opacity: .65; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .bs { display: flex; gap: 6px; }
        .b { font-size: 12px; font-weight: 700; padding: 3px 9px; border-radius: 999px; border: 1px solid currentColor; }
        .b.up { color: #16a34a; } .b.arch { opacity: .65; } .b.draft { color: #d97706; }
        .go { font-weight: 700; color: var(--primary, hsl(8 92% 52%)); white-space: nowrap; }
        .msg { opacity: .75; padding: 14px 4px; } .err { color: #ef4444; opacity: 1; }
        @media (max-width: 720px) { .row { grid-template-columns: 1fr auto; } .d, .bs { grid-column: 1 / -1; } .go { display: none; } }
      </style>
      <div class="head">
        <h1>${zav ? 'Závody' : 'Aktuality'}</h1>
        <button type="button" class="new">+ ${zav ? 'Nový závod' : 'Nová aktualita'}</button>
      </div>
      ${body}`;
    this.shadowRoot.querySelector('.new').addEventListener('click', () => this._nova(typ));
    this.shadowRoot.querySelectorAll('.row').forEach((b) => b.addEventListener('click', () => this._edit(b.dataset.route)));
  }
}

if (TAG && !customElements.get(TAG)) customElements.define(TAG, SeznamPage);
