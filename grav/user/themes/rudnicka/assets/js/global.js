/**
 * Rudnická rokle — společné skripty pro všechny stránky:
 * hlavička, mobilní menu a plovoucí tlačítko „Nahoru“.
 */
document.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Hlavička: průhledná nad videem na úvodu, po odscrollování světlá
  const header = document.getElementById('siteHeader');
  if (header && header.dataset.over === 'true') {
    const onScroll = () => header.classList.toggle('is-solid', window.scrollY > 32);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Mobilní menu
  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');
  if (menuToggle && mainNav) {
    const setMenu = (open) => {
      mainNav.classList.toggle('is-open', open);
      menuToggle.classList.toggle('is-open', open);
      menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      header?.classList.toggle('menu-open', open);
      document.documentElement.classList.toggle('menu-lock', open);
    };
    menuToggle.addEventListener('click', () => setMenu(!mainNav.classList.contains('is-open')));
    mainNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mainNav.classList.contains('is-open')) { setMenu(false); menuToggle.focus(); }
    });
  }

  // Plovoucí „Nahoru“: pravítko se plní podle postupu stránkou, tlačítko mění barvu podle podkladu
  const up = document.getElementById('scrollUp');
  if (up) {
    const pct = up.querySelector('.up__pct');

    // je pod tlačítkem tmavý podklad (video, fotka, tmavá plocha)? Pak se tlačítko zesvětlí
    const overDark = () => {
      const r = up.getBoundingClientRect();
      const els = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      for (const el of els) {
        if (up.contains(el)) continue;
        const tag = el.tagName;
        if (tag === 'VIDEO' || tag === 'IMG') return true;
        if (tag === 'IFRAME') return false;
        const cs = getComputedStyle(el);
        if (cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage)) return true;
        const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
        if (m) {
          const [rr, gg, bb, a = 1] = m[1].split(',').map(Number);
          if (a > 0.5) return (0.2126 * rr + 0.7152 * gg + 0.0722 * bb) / 255 < 0.45;
        }
      }
      return false;
    };

    let ticking = false;
    const update = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / max));
      up.style.setProperty('--p', p.toFixed(3));
      if (pct) pct.textContent = String(Math.round(p * 100));
      const on = window.scrollY > 520;
      up.classList.toggle('is-on', on);
      if (on) up.classList.toggle('is-over-dark', overDark());
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    update();
    up.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    });
  }
});
