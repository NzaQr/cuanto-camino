import { useCallback, useEffect, useRef, useState } from 'react';
import type { SavedSearch } from '../types.ts';
import {
  MAX_SAVED_SEARCHES,
  SAVED_SEARCHES_KEY,
  createId,
  loadSavedSearches,
  normalizeName,
  persistSavedSearches,
} from '../storage/savedSearches.ts';
import { devFixture } from '../dev/fixtures.ts';

/** Dev stress data (see dev/fixtures.ts) stays in memory and never reaches storage. */
const fixtureSaved = import.meta.env.DEV ? (devFixture()?.saved ?? null) : null;

export type NewSavedSearch = Omit<SavedSearch, 'id' | 'createdAt'>;

interface UseSavedSearchesReturn {
  searches: SavedSearch[];
  add: (input: NewSavedSearch) => SavedSearch | null;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
}

/**
 * Saved searches live in localStorage. State is the source of truth in React;
 * every change is persisted, and `storage` events keep other tabs in sync.
 */
export function useSavedSearches(): UseSavedSearchesReturn {
  const [searches, setSearches] = useState<SavedSearch[]>(() => fixtureSaved ?? loadSavedSearches());
  const current = useRef(searches);
  current.current = searches;
  const load = useCallback(() => (fixtureSaved ? current.current : loadSavedSearches()), []);

  useEffect(() => {
    if (fixtureSaved) return;
    function handleStorage(e: StorageEvent) {
      if (e.key === null || e.key === SAVED_SEARCHES_KEY) {
        setSearches(loadSavedSearches());
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const commit = useCallback((next: SavedSearch[]) => {
    current.current = next;
    setSearches(next);
    if (!fixtureSaved) persistSavedSearches(next);
  }, []);

  const add = useCallback(
    (input: NewSavedSearch): SavedSearch | null => {
      const name = normalizeName(input.name);
      if (!name) return null;
      const entry: SavedSearch = { ...input, name, id: createId(), createdAt: Date.now() };
      // Newest first; cap the list so localStorage never grows without bound.
      const next = [entry, ...load()].slice(0, MAX_SAVED_SEARCHES);
      commit(next);
      return entry;
    },
    [commit, load],
  );

  const rename = useCallback(
    (id: string, rawName: string) => {
      const name = normalizeName(rawName);
      if (!name) return;
      commit(load().map((s) => (s.id === id ? { ...s, name } : s)));
    },
    [commit, load],
  );

  const remove = useCallback(
    (id: string) => {
      commit(load().filter((s) => s.id !== id));
    },
    [commit, load],
  );

  return { searches, add, rename, remove };
}
