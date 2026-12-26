// The Results view: a message (running, failed, nothing yet) or the result tables.
// Temporary version listing the tables; the canvas and table cards come in the next commit.

import { cx } from "../../lib/util";
import type { Tab } from "../../state/useTabs";
import type { ResultState } from "./model";
import styles from "./ResultsView.module.css";

interface Props {
  tab: Tab;
  hidden: boolean;
  layout: "canvas" | "list";
  onChange: (change: (r: ResultState) => ResultState) => void;
}

export function ResultsView({ tab, hidden }: Props) {
  return (
    <div className={cx(styles.view, hidden && styles.hidden)}>
      <div className={styles.results}>
        {tab.message ? (
          <div className={cx(styles.placeholder, tab.message.error && styles.err)}>
            {tab.message.spinning && <span className="spinner" />}
            <span>{tab.message.text}</span>
          </div>
        ) : (
          tab.result?.tables.map((t) => <div key={t.name} className={styles.placeholder}>{t.name}: {t.rows.length} rows</div>)
        )}
      </div>
    </div>
  );
}
