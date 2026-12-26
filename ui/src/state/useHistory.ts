// Query history, saved in this browser. Opening an entry gives a new tab (the current tab is never overwritten).
// Results of queries run since the page loaded are kept in memory and come along; after a reload only the
// query text is left (results can be large, so they aren't saved).

import { useCallback, useRef, useState } from "react";
import type { TableState } from "../components/Results/model";
import { load, save } from "../lib/util";
import type { LogLine, Tab } from "./useTabs";

export interface HistoryItem {
  id: string;
  query: string;
  dataset: string;
  ok: boolean;
  at: string;
}

/** What a finished query left in its tab, so it can be shown again from history. */
export interface Snapshot {
  logs: LogLine[];
  tables: TableState[] | null;
  message: Tab["message"];
  status: Tab["status"];
}

const KEY = "metaserve.history";
const MAX = 50;

export function useHistory() {
  const [items, setItems] = useState<HistoryItem[]>(() => load<HistoryItem[]>(KEY, []));
  const snapshots = useRef(new Map<string, Snapshot>());

  const add = useCallback((query: string, dataset: string, ok: boolean, snapshot: Snapshot) => {
    const entry: HistoryItem = { id: `h${Date.now()}`, query, dataset, ok, at: new Date().toISOString() };
    const next = [entry, ...load<HistoryItem[]>(KEY, []).filter((h) => !(h.query === query && h.dataset === dataset))].slice(0, MAX);
    save(KEY, next);
    setItems(next);
    snapshots.current.set(entry.id, snapshot);
    for (const id of snapshots.current.keys()) if (!next.some((h) => h.id === id)) snapshots.current.delete(id);
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(KEY);
    setItems([]);
  }, []);

  const snapshot = useCallback((id: string) => snapshots.current.get(id), []);

  return { items, add, clear, snapshot };
}
