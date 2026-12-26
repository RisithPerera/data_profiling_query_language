// Query tabs. Each tab has its own query, dataset, logs, results and running state.
// Query text, title and dataset are saved in this browser; results are not.

import { useCallback, useEffect, useRef, useState } from "react";
import type { ResultState } from "../components/Results/model";
import { load, save } from "../lib/util";
import type { Dataset } from "../types";

export interface LogLine {
  time: string;
  level: string;
  message: string;
}

export interface Tab {
  id: string;
  title: string;
  query: string;
  dataset: string;
  view: "results" | "logs";
  logs: LogLine[];
  result: ResultState | null;
  /** shown instead of results: running, failed, cancelled, no results yet */
  message: { text: string; spinning?: boolean; error?: boolean } | null;
  status: { text: string; kind: "" | "ok" | "err" };
  running: { started: number } | null;
  /** query and dataset of the results shown, used for the download */
  ran: { query: string; dataset: string } | null;
}

const KEY = "metaserve.tabs";

// Two dependencies over three variables give two result tables that share Y.
export const DEFAULT_QUERY = `SELECT
  X AS Dependent, Y AS Referenced, Z AS Determined
FROM
  CC(Teams, Trainers) X,
  CC(Pokemon) Y,
  CC(Pokemon) Z
WHERE
  IND(X, Y)
  AND FD(Y, Z)`;

let counter = 0;

export function makeTab(fields: Partial<Tab> & { title: string }): Tab {
  return {
    id: `t${Date.now()}${counter++}`,
    query: "",
    dataset: "",
    view: "results",
    logs: [],
    result: null,
    message: { text: "Run a query to see results here." },
    status: { text: "", kind: "" },
    running: null,
    ran: null,
    ...fields,
  };
}

export function useTabs(datasets: Dataset[] | null) {
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeId, setActiveId] = useState("");
  /** running queries, so closing a tab can stop its query */
  const controllers = useRef(new Map<string, AbortController>());
  // the latest tabs, for event handlers that must not wait for a re-render
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  // Restore saved tabs once the datasets are known (a new first tab picks the sample dataset).
  useEffect(() => {
    if (datasets === null || tabsRef.current.length) return;
    const saved = load<{ active: string; tabs: Partial<Tab>[] } | null>(KEY, null);
    if (saved?.tabs.length) {
      const restored = saved.tabs.map((t, i) => makeTab({ ...t, title: t.title || `Query ${i + 1}` }));
      setTabs(restored);
      setActiveId(restored.some((t) => t.id === saved.active) ? saved.active : restored[0].id);
    } else {
      const first = makeTab({ title: "Query 1", query: DEFAULT_QUERY, dataset: datasets.some((d) => d.name === "pokemon") ? "pokemon" : "" });
      setTabs([first]);
      setActiveId(first.id);
    }
  }, [datasets]);

  useEffect(() => {
    if (tabs.length) save(KEY, { active: activeId, tabs: tabs.map(({ id, title, query, dataset }) => ({ id, title, query, dataset })) });
  }, [tabs, activeId]);

  /** Changes one tab. Works for any tab, visible or not (a running query keeps updating its own tab). */
  const update = useCallback((id: string, change: (t: Tab) => Tab) => {
    setTabs((ts) => ts.map((t) => (t.id === id ? change(t) : t)));
  }, []);

  /** Adds a tab after the others and shows it. */
  const add = useCallback((fields: Partial<Tab> = {}) => {
    const current = tabsRef.current;
    const active = current.find((t) => t.id === activeIdRef.current);
    const tab = makeTab({ title: `Query ${current.length + 1}`, dataset: active?.dataset || datasets?.[0]?.name || "", ...fields });
    setTabs([...current, tab]);
    setActiveId(tab.id);
    return tab;
  }, [datasets]);

  const close = useCallback((id: string) => {
    const current = tabsRef.current;
    const tab = current.find((t) => t.id === id);
    if (!tab) return;
    if (tab.running && !confirm(`"${tab.title}" is still running. Stop it and close the tab?`)) return;
    controllers.current.get(id)?.abort();

    const index = current.indexOf(tab);
    let rest = current.filter((t) => t.id !== id);
    if (rest.length === 0) rest = [makeTab({ title: "Query 1", dataset: tab.dataset })];
    setTabs(rest);
    if (id === activeIdRef.current) setActiveId(rest[Math.min(index, rest.length - 1)].id);
  }, []);

  /** Closes every tab and leaves one empty tab. Running queries are stopped after asking. */
  const closeAll = useCallback(() => {
    const current = tabsRef.current;
    const running = current.filter((t) => t.running).length;
    if (running && !confirm(`${running} query tab(s) still running. Stop them and close all tabs?`)) return;
    for (const c of controllers.current.values()) c.abort();
    const fresh = makeTab({ title: "Query 1", dataset: current.find((t) => t.id === activeIdRef.current)?.dataset ?? "" });
    setTabs([fresh]);
    setActiveId(fresh.id);
  }, []);

  const rename = useCallback((id: string) => {
    const tab = tabsRef.current.find((t) => t.id === id);
    const title = tab && prompt("Tab name", tab.title);
    if (title && title.trim()) update(id, (t) => ({ ...t, title: title.trim() }));
  }, [update]);

  /** Open tabs follow a renamed dataset. */
  const renameDataset = useCallback((from: string, to: string) => {
    setTabs((ts) => ts.map((t) => (t.dataset === from ? { ...t, dataset: to } : t)));
  }, []);

  const active = tabs.find((t) => t.id === activeId);
  return { tabs, active, activeId, activeIdRef, controllers, setActiveId, update, add, close, closeAll, rename, renameDataset };
}
