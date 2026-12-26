// Left pane: datasets as a tree of relations with [rows, cols], plus ignored files.

import { useState } from "react";
import { ChevronIcon, DotsIcon, PlusIcon } from "../../lib/icons";
import { cx, load, save } from "../../lib/util";
import type { Dataset } from "../../types";
import styles from "./DatasetTree.module.css";

const COLLAPSED_KEY = "metaserve.collapsed";

interface Props {
  datasets: Dataset[];
  activeDataset: string;
  onAdd: () => void;
  onSelect: (name: string) => void;
  onInsert: (relation: string) => void;
  onMenu: (dataset: Dataset, anchor: DOMRect) => void;
}

/** Short description of a dataset's read options. */
export function describeOptions(d: Dataset): string {
  const sep = ({ ",": ",", ";": ";", "\t": "tab", "|": "|", " ": "space" } as Record<string, string>)[d.separator] ?? d.separator;
  return `*.${d.fileEnding} · separator ${sep} · quote ${d.quoteChar || "none"} · ${d.hasHeader ? "header" : "no header"}`;
}

export function DatasetTree({ datasets, activeDataset, onAdd, onSelect, onInsert, onMenu }: Props) {
  const [collapsed, setCollapsed] = useState(() => new Set(load<string[]>(COLLAPSED_KEY, [])));

  const toggle = (name: string) => {
    const next = new Set(collapsed);
    next.has(name) ? next.delete(name) : next.add(name);
    save(COLLAPSED_KEY, [...next]);
    setCollapsed(next);
  };

  return (
    <aside className={styles.sidebar}>
      <div className="pane-head">
        <span className="pane-title">Datasets</span>
        <button className="icon-btn" title="New dataset" aria-label="New dataset" onClick={onAdd}>
          <PlusIcon />
        </button>
      </div>
      <ul className={styles.tree}>
        {datasets.length === 0 && <li className="empty">No datasets yet. Use + to add one.</li>}
        {datasets.map((d) => (
          <li key={d.name} className={cx(styles.ds, d.name === activeDataset && styles.active, collapsed.has(d.name) && styles.collapsed)}>
            <div
              className={styles.dsRow}
              title={`${describeOptions(d)}\nClick to run the current query tab on this dataset`}
              onClick={() => onSelect(d.name)}
            >
              <button
                className={styles.chev}
                title="Expand or collapse"
                aria-label="Expand or collapse"
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(d.name);
                }}
              >
                <ChevronIcon />
              </button>
              <span className={styles.dsName}>{d.name}</span>
              <span className={styles.count}>{d.files.length}</span>
              <button
                className={styles.dots}
                title={`Actions for ${d.name}`}
                aria-label={`Actions for ${d.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onMenu(d, e.currentTarget.getBoundingClientRect());
                }}
              >
                <DotsIcon />
              </button>
            </div>
            <ul className={styles.files}>
              {d.files.map((f) => (
                <li
                  key={f.name}
                  className={styles.file}
                  title={`${f.name}\n${f.columns.join(", ")}\nClick to insert "${f.relation}" into the query`}
                  onClick={() => onInsert(f.relation)}
                >
                  <span className={styles.fileName}>{f.relation}</span>
                  <span className="dims">{`[${f.rows}, ${f.columns.length}]`}</span>
                </li>
              ))}
              {d.ignoredFiles.map((name) => (
                <li key={name} className={cx(styles.file, styles.ignored)} title={`Ignored: not a *.${d.fileEnding} file`}>
                  <span className={styles.fileName}>{name}</span>
                  <span className="dims">ignored</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </aside>
  );
}
