/**
 * Okno „Nová aktualita“ / „Nový závod“ (admin-next modal).
 * Zeptá se jen na nadpis (u závodu i na datum a čas), založí stránku se správnou šablonou
 * na správném místě a rovnou otevře její formulář. Datum zveřejnění je automaticky „teď“.
 */
const TAG = window.__GRAV_MODAL_TAG;

const SLUG = (s) => String(s)
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const pad = (n) => String(n).padStart(2, '0');
const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
const base = () => window.__GRAV_ADMIN_BASE || '';

class NovaModal extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._kind = 'aktualita';
    this._busy = false;
  }

  set kind(v) { this._kind = v === 'zavod' ? 'zavod' : 'aktualita'; if (this.isConnected) this._render(); }
  get kind() { return this._kind; }

  connectedCallback() { this._render(); setTimeout(() => this.shadowRoot.querySelector('input')?.focus(), 60); }

  _render() {
    const zavod = this._kind === 'zavod';
    const soon = new Date(); soon.setDate(soon.getDate() + 30); soon.setHours(9, 0, 0, 0);
    const local = `${soon.getFullYear()}-${pad(soon.getMonth() + 1)}-${pad(soon.getDate())}T09:00`;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; color: inherit; font: inherit; --rr: var(--primary, hsl(8 92% 52%)); --rr-dark: color-mix(in srgb, var(--primary, hsl(8 92% 52%)) 80%, #000); }
        form { display: grid; gap: 20px; padding: 24px 26px 22px; }
        .intro { margin: 0; font-size: 15px; line-height: 1.5; opacity: .75; }
        label { display: grid; gap: 8px; font-weight: 700; font-size: 14px; letter-spacing: .04em; text-transform: uppercase; }
        small { font-weight: 400; text-transform: none; letter-spacing: 0; opacity: .7; font-size: 13.5px; line-height: 1.4; }
        input { font: inherit; font-size: 18px; font-weight: 500; text-transform: none; letter-spacing: 0; padding: 14px 16px; border-radius: 0; border: 2px solid rgba(128,128,128,.45); background: transparent; color: inherit; transition: border-color .15s; }
        input::placeholder { opacity: .45; }
        input:focus { outline: none; border-color: var(--rr); }
        .err { color: #dc2626; font-size: 14px; font-weight: 600; min-height: 1.2em; margin-top: -8px; }
        .row { display: flex; gap: 12px; justify-content: flex-end; padding-top: 4px; }
        button { font: inherit; font-size: 15px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; padding: 14px 24px; border-radius: 0; cursor: pointer; transition: background-color .15s, color .15s, border-color .15s; }
        .cancel { border: 2px solid rgba(128,128,128,.5); background: transparent; color: inherit; }
        .cancel:hover { border-color: currentColor; }
        .ok { border: 2px solid var(--rr); background: var(--rr); color: #fff; }
        .ok:hover { background: var(--rr-dark); border-color: var(--rr-dark); }
        button[disabled] { opacity: .6; cursor: default; }
        @media (max-width: 520px) { form { padding: 20px 18px; } .row { flex-direction: column-reverse; } button { width: 100%; } }
      </style>
      <form>
        <p class="intro">${zavod
          ? 'Zadejte název a termín. Program, vstupné a další údaje doplníte hned v dalším kroku.'
          : 'Napište nadpis. Podnadpis a text doplníte hned v dalším kroku, datum zveřejnění se nastaví na teď.'}</p>
        <label>${zavod ? 'Název závodu' : 'Nadpis aktuality'}
          <input name="title" required maxlength="120" autocomplete="off" placeholder="${zavod ? 'Např. Open MČR v motokrosu' : 'Např. Změna termínu tréninku'}">
        </label>
        ${zavod ? `<label>Datum a čas startu
          <small>Podle data se závody řadí, nejbližší se na webu ukáže jako velký.</small>
          <input name="date" type="datetime-local" required value="${local}"></label>` : ''}
        <div class="err" role="alert"></div>
        <div class="row">
          <button type="button" class="cancel">Zrušit</button>
          <button type="submit" class="ok">Vytvořit a otevřít</button>
        </div>
      </form>`;
    const form = this.shadowRoot.querySelector('form');
    form.addEventListener('submit', (e) => { e.preventDefault(); this._create(form); });
    this.shadowRoot.querySelector('.cancel').addEventListener('click', () => this.dispatchEvent(new CustomEvent('cancel')));
  }

  async _create(form) {
    if (this._busy) return;
    const err = this.shadowRoot.querySelector('.err');
    const ok = this.shadowRoot.querySelector('.ok');
    const title = form.elements.title.value.trim();
    if (!title) return;
    const zavod = this._kind === 'zavod';
    let slug = SLUG(title) || 'nova-polozka';
    let header; let route; let template;
    if (zavod) {
      const d = new Date(form.elements.date.value);
      if (isNaN(d)) { err.textContent = 'Vyplňte datum a čas startu.'; return; }
      slug = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${slug}`;
      route = '/zavody/' + slug; template = 'zavod';
      header = { date: stamp(d), archiv: false };
    } else {
      route = '/aktuality/' + slug; template = 'aktualita';
      header = { date: stamp(new Date()) };
    }
    this._busy = true; ok.disabled = true; ok.textContent = 'Vytvářím…'; err.textContent = '';
    try {
      await window.__GRAV_API.post('/pages', { route, title, template, header, content: '' });
      window.__GRAV_TOAST?.success?.(zavod ? 'Závod je založený, doplňte údaje.' : 'Aktualita je založená, napište text.');
      this.dispatchEvent(new CustomEvent('resolve', { detail: { route } }));
      window.__GRAV_NAVIGATE?.(base() + '/pages/edit' + route);
    } catch (e) {
      err.textContent = (e && e.message) ? String(e.message) : 'Nepodařilo se vytvořit. Zkuste jiný název.';
      this._busy = false; ok.disabled = false; ok.textContent = 'Vytvořit a otevřít';
    }
  }
}

if (TAG && !customElements.get(TAG)) customElements.define(TAG, NovaModal);
