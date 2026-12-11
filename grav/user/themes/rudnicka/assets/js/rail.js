/**
 * Posuvná řada karet (#postRail) s nekonečnou smyčkou — sdílená Startem a Závody.
 * Šipky posouvají o jednu kartu, za poslední následuje první. Kopie karet se vytvoří až při prvním posunu,
 * aby fungovaly i stránky, které karty přeskládávají po načtení (Závody).
 */
document.addEventListener('DOMContentLoaded', () => {
  const rail = document.getElementById('postRail');
  const railPrev = document.getElementById('railPrev');
  const railNext = document.getElementById('railNext');
  if (rail && railPrev && railNext) {
    let built = false;
    let count = 0;
    let animation = 0;
    const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const originals = () => Array.from(rail.children).filter((el) => el.classList.contains('post') && !el.hasAttribute('data-clone'));
    const step = () => {
      const card = rail.querySelector('.post');
      const gap = parseFloat(getComputedStyle(rail).columnGap) || 28;
      return card ? card.getBoundingClientRect().width + gap : rail.clientWidth;
    };
    const overflowing = () => built || rail.scrollWidth > rail.clientWidth + 4;
    const updateButtons = () => {
      const on = overflowing();
      railPrev.disabled = !on;
      railNext.disabled = !on;
    };
    const build = () => {
      const list = originals();
      count = list.length;
      list.forEach((el) => el.classList.add('is-in'));
      const make = () => list.map((el, i) => {
        const c = el.cloneNode(true);
        c.setAttribute('data-clone', String(i));
        c.setAttribute('aria-hidden', 'true');
        c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
        c.querySelectorAll('a, button').forEach((n) => n.setAttribute('tabindex', '-1'));
        c.classList.remove('reveal');
        c.classList.add('is-in');
        return c;
      });
      make().forEach((c) => rail.insertBefore(c, list[0]));
      make().forEach((c) => rail.appendChild(c));
      built = true;
    };
    // kopie neumí otevřít okno akce, proto klik na kopii předáme originálu
    rail.addEventListener('click', (e) => {
      const clone = e.target.closest('[data-clone]');
      if (!clone) return;
      const trigger = e.target.closest('.pc__in');
      if (!trigger) return;
      e.preventDefault();
      const original = originals()[Number(clone.getAttribute('data-clone'))];
      const target = original && original.querySelector('.pc__in');
      if (target) target.click();
    });
    const normalise = () => {
      const w = step();
      const set = count * w;
      if (rail.scrollLeft < set - 2) rail.scrollLeft += set;
      else if (rail.scrollLeft >= 2 * set - 2) rail.scrollLeft -= set;
    };
    const go = (dir) => {
      if (!overflowing()) return;
      cancelAnimationFrame(animation);
      const w = step();
      if (!built) {
        const index = Math.round(rail.scrollLeft / w);
        build();
        rail.scrollLeft = (count + index) * w;
      } else {
        normalise();
      }
      const from = rail.scrollLeft;
      const target = (Math.round(from / w) + dir) * w;
      if (reduce()) {
        rail.scrollLeft = target;
        normalise();
        return;
      }
      const duration = 620;
      const startTime = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - startTime) / duration);
        rail.scrollLeft = from + (target - from) * (1 - Math.pow(1 - p, 3));
        if (p < 1) {
          animation = requestAnimationFrame(tick);
        } else {
          normalise();
        }
      };
      animation = requestAnimationFrame(tick);
    };
    railPrev.addEventListener('click', () => go(-1));
    railNext.addEventListener('click', () => go(1));
    // tah prstem: vodorovný pohyb přes 40 px posune o jednu kartu a následný klik se potlačí
    let sx = null, sy = 0, swiped = false;
    rail.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; swiped = false; });
    rail.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { swiped = true; go(dx < 0 ? 1 : -1); }
    });
    rail.addEventListener('pointercancel', () => { sx = null; });
    rail.addEventListener('click', (e) => { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } }, true);
    window.addEventListener('resize', () => { if (built) { rail.scrollLeft = (count + Math.round(rail.scrollLeft / step()) % count) * step(); } updateButtons(); });
    window.addEventListener('load', updateButtons);
    if ('MutationObserver' in window) new MutationObserver(updateButtons).observe(rail, { childList: true });
    updateButtons();
  }
});
