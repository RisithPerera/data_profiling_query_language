// Runs a tab's query and streams the server's events into that tab: logs, then results or an error.
// The tab keeps updating even when another tab is shown.

import { useCallback } from "react";
import { runQuery } from "../api/client";
import { newResult } from "../components/Results/model";
import { clock, seconds } from "../lib/util";
import type { QueryEvent } from "../types";
import type { Snapshot } from "./useHistory";
import type { Settings } from "./useSettings";
import type { LogLine, Tab, useTabs } from "./useTabs";

type Tabs = ReturnType<typeof useTabs>;

export function useQueryRunner(tabs: Tabs, settings: Settings,
                               onFinished: (query: string, dataset: string, ok: boolean, snapshot: Snapshot) => void) {
  const { update, controllers, activeIdRef } = tabs;

  return useCallback(async (tab: Tab) => {
    if (tab.running) return;
    const query = tab.query.trim();
    if (!query) return;
    if (!tab.dataset) {
      update(tab.id, (t) => ({ ...t, status: { text: "Choose a dataset first", kind: "err" } }));
      return;
    }

    const id = tab.id;
    const dataset = tab.dataset;
    const started = Date.now();
    const controller = new AbortController();
    controllers.current.set(id, controller);

    // What ends up in the tab, kept here too so history can take a copy at the end.
    const snap: Snapshot = { logs: [], tables: null, message: { text: `Running on ${dataset}…`, spinning: true }, status: { text: "", kind: "" } };
    const show = (patch: Partial<Tab>) => update(id, (t) => ({ ...t, ...patch }));
    const log = (level: string, message: string, time = clock()) => {
      const line: LogLine = { time, level, message };
      snap.logs = [...snap.logs, line];
      update(id, (t) => ({ ...t, logs: [...t.logs, line] }));
    };
    const finish = (message: Snapshot["message"], status: Snapshot["status"]) => {
      snap.message = message;
      snap.status = status;
      show({ message, status });
    };

    show({
      logs: [],
      result: null,
      message: snap.message,
      ran: { query, dataset },
      running: { started },
      ...(activeIdRef.current === id && settings.showLogsWhileRunning ? { view: "logs" as const } : {}),
    });

    // set inside onEvent, so kept in an object (TypeScript can't follow changes made in a callback)
    const end: { outcome: "ok" | "error" | "cancelled" | null } = { outcome: null };
    const onEvent = (event: QueryEvent) => {
      switch (event.type) {
        case "start":
          log("INFO", `Query ${event.id} on dataset "${event.dataset}" (engine: ${event.engine})`);
          break;
        case "log":
          log(event.level, event.message, event.time);
          break;
        case "result": {
          const result = newResult(event.tables, settings.pageSize);
          const rows = result.tables.reduce((n, t) => n + t.rows.length, 0);
          log("DONE", `${result.tables.length} table(s), ${rows} row(s) in ${event.elapsedMs} ms`);
          snap.tables = result.tables;
          show({ result, view: "results" });
          finish(result.tables.length ? null : { text: "The query returned no tables." },
            { text: `${result.tables.length} table(s) · ${rows} rows · ${seconds(event.elapsedMs)}`, kind: "ok" });
          end.outcome = "ok";
          break;
        }
        case "error":
          log("ERROR", event.message);
          finish({ text: event.message, error: true }, { text: `Failed after ${seconds(event.elapsedMs)}`, kind: "err" });
          end.outcome = "error";
          break;
      }
    };

    try {
      await runQuery(dataset, query, controller.signal, onEvent);
      if (!end.outcome) throw new Error("The server closed the connection before the query finished");
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        end.outcome = "cancelled";
        log("WARN", "Cancelled by user");
        finish({ text: "Query cancelled." }, { text: `Cancelled after ${seconds(Date.now() - started)}`, kind: "" });
      } else {
        end.outcome = "error";
        log("ERROR", (err as Error).message);
        finish({ text: (err as Error).message, error: true }, { text: "Failed", kind: "err" });
      }
    } finally {
      controllers.current.delete(id);
      show({ running: null });
      if (end.outcome !== "cancelled") onFinished(query, dataset, end.outcome === "ok", snap);
    }
  }, [update, controllers, activeIdRef, settings.showLogsWhileRunning, settings.pageSize, onFinished]);
}
