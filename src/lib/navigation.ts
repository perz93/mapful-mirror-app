const STORAGE_KEY = 'upvibe-scroll-positions';
const MAX_ENTRIES = 50;

export const readStore = (): Record<string, number> => {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
    return stored && typeof stored === 'object' ? stored : {};
  } catch {
    return {};
  }
};

export const writeStore = (store: Record<string, number>) => {
  try {
    const keys = Object.keys(store);
    if (keys.length > MAX_ENTRIES) keys.slice(0, keys.length - MAX_ENTRIES).forEach((k) => delete store[k]);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch { /* stockage indisponible */ }
};
