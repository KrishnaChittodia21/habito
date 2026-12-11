// Lightweight preferences live in localStorage (structured records live in IndexedDB, see db.ts).
export type ThemePref = 'dark' | 'light' | 'system';
const KEY = 'habito.theme';

export function getTheme(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'system' ? v : 'dark';
}

export function applyTheme(pref: ThemePref = getTheme()) {
  const t = pref === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : pref;
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#F4FCFD' : '#020B0C');
  dispatchEvent(new Event('habito-theme'));
}

export function setTheme(pref: ThemePref) {
  localStorage.setItem(KEY, pref);
  applyTheme(pref);
}
