// The Results view: a message (running, failed, nothing yet), or the result tables on the canvas or as a list.

import { useMemo } from "react";
import { cx } from "../../lib/util";
import type { Tab } from "../../state/useTabs";
import { Canvas } from "./Canvas";
import { clearTable, computeViews, sharedVariables, type ResultState, type TableState } from "./model";
import { TableCard, type TableActions } from "./TableCard";
import styles from "./ResultsView.module.css";

interface Props {
  tab: Tab;
  hidden: boolean;
  layout: "canvas" | "list";
  onChange: (change: (r: ResultState) => ResultState) => void;
}

export function ResultsView({ tab, hidden, layout, onChange }: Props) {
  return (
    <div className={cx(styles.view, hidden && styles.hidden)}>
      <div className={styles.results}>
        {tab.message ? (
          <div className={cx(styles.placeholder, tab.message.error && styles.err)}>
            {tab.message.spinning && <span className="spinner" />}
            <span>{tab.message.text}</span>
          </div>
        ) : (
          tab.result && <Results key={tab.id} result={tab.result} visible={!hidden} layout={layout} onChange={onChange} />
        )}
      </div>
    </div>
  );
}

function Results({ result, visible, layout, onChange }: Omit<Props, "tab" | "hidden"> & { result: ResultState; visible: boolean }) {
  const { tables, board } = result;
  const orders = useMemo(() => computeViews(tables, board), [tables, board.selected, board.sort]);
  const shared = useMemo(() => sharedVariables(tables), [tables]);
  const actions = useTableActions(onChange);

  if (layout === "canvas") {
    return <Canvas result={result} orders={orders} shared={shared} visible={visible} actions={actions} onChange={onChange} />;
  }
  return (
    <div className={styles.stack}>
      {tables.map((table, i) => (
        <TableCard key={i} table={table} index={i} order={orders[i]} shared={shared}
          selectedHere={board.selected?.table === i} sort={board.sort} actions={actions} />
      ))}
    </div>
  );
}

/** What a table card can change, as functions that update the tab's result state. */
function useTableActions(onChange: Props["onChange"]): TableActions {
  return useMemo(() => {
    const table = (i: number, change: (t: TableState) => TableState) =>
      onChange((r) => ({ ...r, tables: r.tables.map((t, j) => (j === i ? change(t) : t)) }));
    return {
      setFilter: (i, k, patch) =>
        table(i, (t) => ({ ...t, page: 0, filters: t.filters.map((f, j) => (j === k ? { ...f, ...patch } : f)) })),
      toggleFilters: (i) => table(i, (t) => ({ ...t, showFilters: !t.showFilters })),
      setPage: (i, page) => table(i, (t) => ({ ...t, page })),
      toggleCcOrder: (i) => table(i, (t) => ({ ...t, ccOrder: t.ccOrder === "name" ? "index" : "name" })),
      toggleSort: (i, k) =>
        onChange((r) => {
          const s = r.board.sort;
          const mine = s && s.table === i && s.col === k;
          const sort = !mine ? { table: i, col: k, dir: "asc" as const } : s.dir === "asc" ? { ...s, dir: "desc" as const } : null;
          return { ...r, board: { ...r.board, sort } };
        }),
      select: (i, row) =>
        onChange((r) => ({
          tables: r.tables.map((t, j) => (j === i ? { ...t, page: 0 } : t)),
          board: { ...r.board, selected: row === null ? null : { table: i, row } },
        })),
      clear: (i) => onChange((r) => clearTable(r, i)),
    };
  }, [onChange]);
}
