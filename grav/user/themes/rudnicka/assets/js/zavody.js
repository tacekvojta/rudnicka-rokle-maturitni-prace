/**
 * Závody: okno akce. Rozdělení na nadcházející a archiv dělá server (Grav) podle přepínače „Archiv“ u akce;
 * karty .pc v #postRail (archiv) a #upList (další nadcházející) otevřou celoobrazovkové okno s plakátem a textem (z .pc__more).
 * Šipky řady řeší rail.js (#postRail, #railPrev, #railNext). Pohyb okna se nepřehrává při systémovém „omezit pohyb“.
 */
document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('postRail')) return;

  // Okno akce: celoobrazovkové, v jazyce hero (červená fotka, obří datum, plakát, informace a program)
  const modal = document.createElement('div');
  modal.className = 'evm';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Informace o akci');
  modal.innerHTML =
    '<div class="evm__bg" aria-hidden="true"><img class="evm__bgimg" alt=""><div class="evm__tint"></div><div class="evm__shade"></div><div class="evm__grain"></div></div>' +
    '<button type="button" class="evm__x" aria-label="Zavřít"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button>' +
    '<div class="evm__scroll"><div class="evm__wrap">' +
    '<div class="evm__poster"><img alt=""></div>' +
    '<div class="evm__body"><p class="evm__big"><span></span><small></small></p><h3 class="evm__t"></h3><div class="evm__more"></div></div>' +
    '</div></div>';
  document.body.appendChild(modal);
  const mBg = modal.querySelector('.evm__bgimg');
  const mImg = modal.querySelector('.evm__poster img');
  const mPoster = modal.querySelector('.evm__poster');
  const mMore = modal.querySelector('.evm__more');
  let opener = null;
  const close = () => {
    modal.classList.remove('is-open');
    document.documentElement.classList.remove('menu-lock');
    opener?.focus({ preventScroll: true });
    setTimeout(() => { if (!modal.classList.contains('is-open')) { mImg.removeAttribute('src'); mBg.removeAttribute('src'); } }, 800);
  };
  const open = (btn) => {
    const card = btn.closest('.pc');
    if (!card) return;
    opener = btn;
    const src = btn.dataset.poster || '';
    mPoster.hidden = !src;
    modal.classList.toggle('has-poster', !!src);
    if (src) { mImg.src = src; mImg.alt = card.querySelector('img')?.alt || ''; mBg.src = src; } else { mBg.src = (document.documentElement.dataset.themeUrl||'')+'/assets/images/trat-5.webp'; }
    const d = (card.querySelector('.pc__d')?.textContent || '').trim();
    const m = d.match(/^(\d{1,2}\.\s*\d{1,2}\.)\s*(\d{4})$/);
    modal.querySelector('.evm__big span').textContent = m ? m[1] : d;
    modal.querySelector('.evm__big small').textContent = m ? m[2] : '';
    modal.querySelector('.evm__t').textContent = card.querySelector('.pc__t')?.textContent || '';
    mMore.innerHTML = '';
    const more = card.querySelector('.pc__more');
    if (more) {
      const wrap = document.createElement('div');
      wrap.innerHTML = more.innerHTML;
      mMore.append(...wrap.childNodes);
    }
    modal.querySelector('.evm__scroll').scrollTop = 0;
    modal.classList.add('is-open');
    document.documentElement.classList.add('menu-lock');
    modal.querySelector('.evm__x').focus({ preventScroll: true });
  };
  document.querySelectorAll('.pc__in').forEach((b) => b.addEventListener('click', () => open(b)));
  modal.querySelector('.evm__x').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('is-open')) close(); });
});
