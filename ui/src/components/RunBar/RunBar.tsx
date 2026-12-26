// The bar under the editor: Run/Stop, dataset, Results/Logs, Clear filters, status, Canvas/List, download.

import { useEffect, useState } from "react";
import { DownloadIcon } from "../../lib/icons";
import { cx, seconds } from "../../lib/util";
import type { Tab } from "../../state/useTabs";
import type { Dataset } from "../../types";
import styles from "./RunBar.module.css";

interface Props {
  tab: Tab;
  datasets: Dataset[];
  resultsLayout: "canvas" | "list";
  filtered: boolean;
  onRun: () => void;
  onStop: () => void;
  onDataset: (name: string) => void;
  onView: (view: Tab["view"]) => void;
  onClearFilters: () => void;
  onLayout: (layout: "canvas" | "list") => void;
  onDownload: () => Promise<void>;
}

export function RunBar(props: Props) {
  const { tab, datasets, resultsLayout, filtered } = props;
  const [downloading, setDownloading] = useState(false);
  const hasTables = !!tab.result?.tables.length;
  const missing = tab.dataset && !datasets.some((d) => d.name === tab.dataset);

  const download = async () => {
    setDownloading(true);
    await props.onDownload();
    setDownloading(false);
  };

  return (
    <nav className={styles.bar}>
      {tab.running ? (
        <button className="ghost" onClick={props.onStop}>Stop</button>
      ) : (
        <button className="primary" onClick={props.onRun}>Run <kbd>Ctrl ↵</kbd></button>
      )}
      <label className={styles.datasetPick}>
        on
        <select value={tab.dataset} onChange={(e) => props.onDataset(e.target.value)}>
          {datasets.length === 0 && <option value="">no datasets</option>}
          {datasets.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
          {missing && <option value={tab.dataset}>{`${tab.dataset} (missing)`}</option>}
        </select>
      </label>
      <span className={styles.divider} />
      <button className={cx(styles.tab, tab.view === "results" && styles.active)} onClick={() => props.onView("results")}>
        Results {hasTables && <span className={styles.count}>{tab.result!.tables.length}</span>}
      </button>
      <button className={cx(styles.tab, tab.view === "logs" && styles.active)} onClick={() => props.onView("logs")}>
        Logs {tab.logs.length > 0 && <span className={styles.count}>{tab.logs.length}</span>}
      </button>
      {filtered && hasTables && (
        <button className="link-btn" title="Clear all filters, the selected row and sorting" onClick={props.onClearFilters}>
          Clear filters
        </button>
      )}
      <Status tab={tab} />
      {hasTables && tab.view === "results" && (
        <div className={styles.seg}>
          {(["canvas", "list"] as const).map((layout) => (
            <button key={layout} className={cx(resultsLayout === layout && styles.on)} onClick={() => props.onLayout(layout)}>
              {layout === "canvas" ? "Canvas" : "List"}
            </button>
          ))}
        </div>
      )}
      {hasTables && (
        <button className={cx("icon-btn", styles.download)} title="Download the rows shown (.zip of CSV files)"
          aria-label="Download results" disabled={downloading} onClick={download}>
          <DownloadIcon />
        </button>
      )}
    </nav>
  );
}

/** "Running · 3.2 s" with a spinner while the query runs, then the outcome. */
function Status({ tab }: { tab: Tab }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!tab.running) return;
    const timer = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(timer);
  }, [tab.running]);

  return (
    <span className={cx(styles.status, tab.status.kind === "ok" && styles.ok, tab.status.kind === "err" && styles.err)}>
      {tab.running && <span className="spinner" />}
      <span>{tab.running ? `Running · ${seconds(Date.now() - tab.running.started)}` : tab.status.text}</span>
    </span>
  );
}
