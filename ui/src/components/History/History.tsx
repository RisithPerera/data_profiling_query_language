// Right pane: past queries in this browser. Clicking one opens it in a new tab.

import type { HistoryItem } from "../../state/useHistory";
import styles from "./History.module.css";

/** Today: "2:40:35 PM". Earlier: "Dec 14, 2:40 PM". */
function shortTime(iso: string): string {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString()
    : d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

interface Props {
  items: HistoryItem[];
  onOpen: (item: HistoryItem) => void;
  onClear: () => void;
}

export function History({ items, onOpen, onClear }: Props) {
  return (
    <aside className={styles.history}>
      <div className="pane-head">
        <span className="pane-title">History</span>
        <button className="link-btn" onClick={() => confirm("Clear the query history in this browser?") && onClear()}>Clear</button>
      </div>
      <ul className={styles.list}>
        {items.length === 0 && <li className="empty">No queries yet.</li>}
        {items.map((item) => (
          <li key={item.id} className={styles.item} title="Click to open in a new tab" onClick={() => onOpen(item)}>
            <span className={styles.when}>
              {/* "Success: TPCH" on the left, the time on the right */}
              <span className={styles.left}>
                <span className={item.ok ? styles.ok : styles.failed}>{item.ok ? "Success" : "Failed"}</span>
                <span className={styles.dataset}>{item.dataset}</span>
              </span>
              <span className={styles.time} title={new Date(item.at).toLocaleString()}>{shortTime(item.at)}</span>
            </span>
            <span className={styles.text}>{item.query.replace(/\s+/g, " ")}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
