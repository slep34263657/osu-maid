// Reads the beatmap lists behind listing and profile cards.
(() => {
  'use strict';

  const WATCHED = /\/beatmapsets\/search|\/users\/\d+\/(extra-pages\/beatmaps|beatmapsets\/)/;
  const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  // the set's BPM can be wrong, so take the lowest and highest of its difficulties; 0 star ones only count if alone
  const bpmRange = (s) => {
    const rated = s.beatmaps.filter((b) => b.difficulty_rating > 0);
    const all = (rated.length ? rated : s.beatmaps).map((b) => b.bpm).filter(Boolean);
    return all.length ? { bpm: Math.min(...all), bpmMax: Math.max(...all) } : { bpm: s.bpm, bpmMax: s.bpm };
  };

  // search results, profile sections, or a section's next page
  OMP.readSets = (data) => {
    const list = Array.isArray(data) ? data : data.beatmapsets || Object.values(data).flatMap((v) => (v && v.items) || []);
    const sets = list.filter((s) => s && s.id && s.beatmaps).map((s) => ({ id: s.id, ...bpmRange(s), length: Math.max(0, ...s.beatmaps.map((b) => b.total_length || 0)), title: s.title, original: s.title_unicode, artist: s.artist, artistOriginal: s.artist_unicode, maps: s.beatmaps.map((b) => ({ id: b.id, mode: b.mode, r: b.difficulty_rating })) }));
    if (sets.length) OMP.emitSearch(sets);
  };

  const publish = (text) => {
    try { OMP.readSets(JSON.parse(text)); } catch { /* not JSON */ }
  };

  try {
    const open = win.XMLHttpRequest.prototype.open;
    win.XMLHttpRequest.prototype.open = function (method, url) {
      if (WATCHED.test(String(url))) this.addEventListener('load', () => publish(this.responseText));
      return open.apply(this, arguments);
    };

    const nativeFetch = win.fetch;
    win.fetch = function (input) {
      const promise = nativeFetch.apply(this === undefined || this === null ? win : this, arguments);
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      if (WATCHED.test(url)) promise.then((res) => res.clone().text()).then(publish).catch(() => {});
      return promise;
    };
  } catch (e) {
    console.error('[osu! minimal] could not watch beatmap searches', e);
  }
})();
