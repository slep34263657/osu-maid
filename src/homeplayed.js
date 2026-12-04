// Home page: Popular Beatmaps can be switched to the last 24 hours' most played maps, which old.ppy.sh still lists.
(() => {
  'use strict';

  const SOURCE = 'https://old.ppy.sh/';
  const STALE = 5 * 60 * 1000;
  let maps = null;
  let failed = false;
  let fetched = 0;
  let pending = false;
  let queued = false;

  const getPage = () => new Promise((resolve) => {
    if (typeof GM_xmlhttpRequest !== 'function') { resolve(null); return; }
    GM_xmlhttpRequest({ url: SOURCE, method: 'GET', anonymous: true, timeout: 15000, onload: (r) => resolve(r.status >= 200 && r.status < 300 ? r.responseText : null), onerror: () => resolve(null), ontimeout: () => resolve(null) });
  });

  function parse(text) {
    const rows = new DOMParser().parseFromString(text, 'text/html').querySelectorAll('#most_played tr');
    return [...rows].map((row) => {
      const link = row.querySelector('a[href^="/s/"]');
      const id = link && (link.getAttribute('href').match(/^\/s\/(\d+)/) || [])[1];
      if (!id) return null;
      const creator = row.querySelector('a[href^="/u/"]');
      const name = link.textContent.trim();
      const cut = name.indexOf(' - ');
      return {
        id,
        plays: row.cells[0].textContent.trim(),
        artist: cut > 0 ? name.slice(0, cut) : '',
        title: cut > 0 ? name.slice(cut + 3) : name,
        creator: creator ? creator.textContent.trim() : '',
        user: creator ? (creator.getAttribute('href').match(/\d+/) || [''])[0] : '',
      };
    }).filter(Boolean);
  }

  function load() {
    if (pending || Date.now() - fetched < STALE) return;
    pending = true;
    getPage().then((text) => {
      const list = text ? parse(text) : [];
      if (list.length) maps = list;
      failed = !list.length;
      fetched = Date.now();
      pending = false;
      schedule();
    });
  }

  const card = (m) => {
    const e = OMP.esc;
    const cover = `https://assets.ppy.sh/beatmaps/${m.id}/covers/list`;
    return `<a class="user-home-beatmapset" href="/beatmapsets/${m.id}">
      <div class="beatmapset-cover beatmapset-cover--home" style="--bg: url(${cover}.jpg); --bg-2x: url(${cover}@2x.jpg)"></div>
      <div class="user-home-beatmapset__meta">
        <div class="user-home-beatmapset__title-container"><div class="user-home-beatmapset__title u-ellipsis-overflow">${e(m.title)}</div></div>
        <div class="user-home-beatmapset__artist u-ellipsis-overflow">${e(m.artist)}</div>
        <div class="user-home-beatmapset__creator u-ellipsis-overflow">by <span class="js-usercard" data-user-id="${e(m.user)}">${e(m.creator)}</span> <span class="user-home-beatmapset__playcount"><span class="fas fa-play-circle"></span> ${e(m.plays)}</span></div>
      </div>
      <div class="user-home-beatmapset__chevron"><i class="fas fa-chevron-right"></i></div>
    </a>`;
  };

  const listHtml = () => {
    if (maps) return `<small class="omp-played-sub">non-bundled maps</small>${maps.map(card).join('')}`;
    return `<p class="omp-played-note">${failed ? 'Could not read the list from old.ppy.sh' : 'Loading...'}</p>`;
  };

  function decorate() {
    queued = false;
    const box = document.querySelector('.js-popular-beatmapsets');
    if (!box) return;
    const header = box.querySelector('.user-home__beatmap-list-header');
    const on = !!OMP.settings().homePlayed;
    let seg = box.querySelector('.omp-pop-seg');
    let list = box.querySelector('.omp-played-list');
    const played = on && OMP.settings().homeList === 'played';
    box.classList.toggle('omp-played', played);
    if (!on || !header) { if (seg) seg.remove(); if (list) list.remove(); return; }
    if (!seg) {
      seg = document.createElement('span');
      seg.className = 'omp-pop-seg';
      seg.innerHTML = '<button type="button" data-home-list="popular">Popular</button><button type="button" data-home-list="played">Played 24h</button>';
      header.insertBefore(seg, header.querySelector('.game-mode'));
    }
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.homeList === 'played') === played)));
    if (!played) { if (list) list.remove(); return; }
    load();
    if (!list) {
      list = document.createElement('div');
      list.className = 'user-home__beatmapsets omp-played-list';
      header.after(list);
    }
    const key = maps ? String(fetched) : String(failed);
    if (list.dataset.key !== key) { list.dataset.key = key; list.innerHTML = listHtml(); }
  }

  function schedule() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { try { decorate(); } catch (e) { console.error('[osu! maid]', e); } });
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-home-list]');
    if (b) OMP.set({ homeList: b.dataset.homeList });
  });
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  OMP.onSettings(schedule);
  schedule();
})();
