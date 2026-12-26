// One result table: title bar, headers with sort and filter buttons, a filter row (hidden until used), rows, pager.

import { memo, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { FilterIcon, SetOrderIcon, SortDownIcon, SortIcon, SortUpIcon } from "../../lib/icons";
import { cx } from "../../lib/util";
import type { ColumnCombination } from "../../types";
import { ccAttributes, hasOwnFilter, type ColumnFilter, type Sort, type TableState } from "./model";
import styles from "./TableCard.module.css";

/** Changes a table card can make; implemented once in ResultsView. */
export interface TableActions {
  setFilter: (table: number, col: number, patch: Partial<ColumnFilter>) => void;
  toggleFilters: (table: number) => void;
  setPage: (table: number, page: number) => void;
  toggleSort: (table: number, col: number) => void;
  toggleCcOrder: (table: number) => void;
  select: (table: number, row: number | null) => void;
  clear: (table: number) => void;
}

interface Props {
  table: TableState;
  index: number;
  /** row indexes to show, already filtered and sorted */
  order: number[];
  /** colours of variables shared with other tables */
  shared: Map<string, string>;
  selectedHere: boolean;
  sort: Sort | null;
  actions: TableActions;
  /** on the canvas: absolutely positioned and draggable by the title bar */
  floating?: boolean;
  position?: { x: number; y: number };
  cardRef?: (index: number, el: HTMLDivElement | null) => void;
  headerRef?: (index: number, variable: string, el: HTMLTableCellElement | null) => void;
  onHeadPointerDown?: (index: number, e: ReactPointerEvent<HTMLDivElement>) => void;
}

export const TableCard = memo(function TableCard(props: Props) {
  const { table, index, order, shared, selectedHere, sort, actions, floating, position } = props;
  const searchInputs = useRef<(HTMLInputElement | null)[]>([]);
  const focusAfterOpen = useRef<number | null>(null);

  // opening the filter row from a column's filter icon puts the cursor in that column's search box
  useEffect(() => {
    if (table.showFilters && focusAfterOpen.current !== null) searchInputs.current[focusAfterOpen.current]?.focus();
    focusAfterOpen.current = null;
  }, [table.showFilters]);

  const filtered = hasOwnFilter(table);
  const total = table.rows.length;
  const pageCount = Math.max(1, Math.ceil(order.length / table.pageSize));
  const page = Math.min(table.page, pageCount - 1);
  const from = page * table.pageSize;
  const slice = order.slice(from, from + table.pageSize);
  const hasSets = table.columns.some((c) => !c.ordered);
  const byName = table.ccOrder === "name";

  return (
    <div
      ref={(el) => props.cardRef?.(index, el)}
      className={cx(styles.card, floating && styles.floating)}
      style={floating ? { left: position?.x ?? 0, top: position?.y ?? 0 } : undefined}
    >
      <div className={styles.head} onPointerDown={(e) => props.onHeadPointerDown?.(index, e)}>
        <span className={styles.title}>{table.name}</span>
        <span className={styles.meta}>{order.length === total ? `${total} rows` : `${order.length} of ${total} rows`}</span>
        {(filtered || selectedHere) && (
          <button className={cx("link-btn", styles.clear)} title="Clear this table's filters and selected row" onClick={() => actions.clear(index)}>
            Clear
          </button>
        )}
        {hasSets && (
          <button
            className={cx(styles.colBtn, styles.setOrder, byName && styles.on, !(filtered || selectedHere) && styles.pushRight)}
            title={`Attributes inside { } sets are sorted ${byName ? "by name (A–Z)" : "by column index"}. `
              + `Click to sort them ${byName ? "by column index" : "by name"}. [ ] lists keep their order.`}
            onClick={() => actions.toggleCcOrder(index)}
          >
            <SetOrderIcon />
          </button>
        )}
      </div>

      <table>
        <thead>
          <tr>
            <th className={styles.num}>#</th>
            {table.columns.map((col, k) => {
              const color = shared.get(col.variable);
              const mine = sort && sort.table === index && sort.col === k;
              const f = table.filters[k];
              return (
                <th key={k} ref={(el) => props.headerRef?.(index, col.variable, el)}>
                  <span
                    className={styles.colLabel}
                    title={`${col.name} (variable ${col.variable}) · ${col.ordered ? "ordered: attribute order matters" : "set: attribute order does not matter"}`
                      + (color ? "\nShared with another table: filters, row selection and sorting carry over." : "")}
                  >
                    {color && <span className={styles.varDot} style={{ background: color }} />}
                    <span>{col.name}</span>
                  </span>
                  <button
                    className={cx(styles.colBtn, mine && styles.on)}
                    title={!mine ? "Sort by size, then name. Connected tables follow."
                      : sort.dir === "asc" ? "Sorted ascending · click for descending" : "Sorted descending · click to stop sorting"}
                    onClick={() => actions.toggleSort(index, k)}
                  >
                    {!mine ? <SortIcon /> : sort.dir === "asc" ? <SortUpIcon /> : <SortDownIcon />}
                  </button>
                  <button
                    className={cx(styles.colBtn, (f.text || f.size) && styles.on)}
                    title="Filter this column by text or size"
                    onClick={() => {
                      if (!table.showFilters) focusAfterOpen.current = k;
                      actions.toggleFilters(index);
                    }}
                  >
                    <FilterIcon />
                  </button>
                </th>
              );
            })}
          </tr>
          {(table.showFilters || filtered) && (
            <tr className={styles.filters}>
              <th className={styles.num} />
              {table.columns.map((_, k) => (
                <th key={k}>
                  {/* one search box and one size box, sized to the column so the table never gets wider */}
                  <div className={styles.filterBox}>
                    <input
                      ref={(el) => { searchInputs.current[k] = el; }}
                      type="search"
                      placeholder="search"
                      value={table.filters[k].text}
                      onChange={(e) => actions.setFilter(index, k, { text: e.target.value })}
                    />
                    <input
                      type="number"
                      min="1"
                      placeholder="size"
                      title="Show only combinations with exactly this many attributes"
                      value={table.filters[k].size}
                      onChange={(e) => actions.setFilter(index, k, { size: e.target.value })}
                    />
                  </div>
                </th>
              ))}
            </tr>
          )}
        </thead>
        <tbody>
          {slice.map((r, i) => (
            <tr
              key={r}
              className={cx(selectedHere && styles.selected)}
              title={selectedHere ? "Click to show all rows again" : "Click to show only this row (and matching rows in connected tables)"}
              onClick={() => actions.select(index, selectedHere ? null : r)}
            >
              <td className={styles.num}>{from + i + 1}</td>
              {table.rows[r].map((cc, k) => (
                <CcCell key={k} cc={cc} ordered={table.columns[k].ordered} order={table.ccOrder} />
              ))}
            </tr>
          ))}
          {slice.length === 0 && (
            <tr>
              <td colSpan={table.columns.length + 1} className={styles.none}>No matching rows</td>
            </tr>
          )}
        </tbody>
      </table>

      {pageCount > 1 && (
        <div className={styles.pager}>
          <span className={styles.range}>{`${from + 1}–${from + slice.length} of ${order.length}`}</span>
          <button disabled={page === 0} onClick={() => actions.setPage(index, page - 1)}>‹</button>
          <span>{`${page + 1} / ${pageCount}`}</span>
          <button disabled={page >= pageCount - 1} onClick={() => actions.setPage(index, page + 1)}>›</button>
        </div>
      )}
    </div>
  );
});

/** A column combination: relation in grey, attributes in bold, [ ] for a list and { } for a set. */
function CcCell({ cc, ordered, order }: { cc: ColumnCombination; ordered: boolean; order: "index" | "name" }) {
  const inner = ccAttributes(cc, ordered, order).join(", ");
  const [open, close] = ordered ? ["[", "]"] : ["{", "}"];
  return (
    <td title={`${cc.relation} columns ${open}${cc.indexes.join(", ")}${close} · size ${cc.attributes.length}`}>
      <span className={styles.rel}>{cc.relation}</span>
      <span className={styles.cols}>{`${open}${inner}${close}`}</span>
    </td>
  );
}
