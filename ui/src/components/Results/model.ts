// Results logic without any UI: filters, row selection, connected tables, sorting, text for display and export.
//
// A DPQL query returns several normalized tables. Tables that share a variable (a column with the same
// `variable`, like Y in IND(X, Y) and FD(Y, Z)) are connected: they can be joined on it.
//   - filters and the selected row narrow a table, and through connections the tables joined to it;
//   - sorting a column orders that table, and connected tables follow the same order.
// Whether a column holds lists ([2, 4, 0], as in INDs) or sets ({0, 2, 4}, as in FDs) comes from the engine,
// per table column (column.ordered). When connected columns differ, they are compared as sets.
// Inside a set, attribute order has no meaning, so a table can show sets by column index or by name (ccOrder).

import type { ColumnCombination, ResultColumn, ResultTable } from "../../types";

export interface ColumnFilter {
  text: string;
  size: string;
}

/** A result table plus its view state (page, filters, set order). Kept on the query tab. */
export interface TableState extends ResultTable {
  page: number;
  pageSize: number;
  filters: ColumnFilter[];
  showFilters: boolean;
  ccOrder: "index" | "name";
}

export interface Sort {
  table: number;
  col: number;
  dir: "asc" | "desc";
}

/** Canvas position and zoom, card positions, the selected row and the sort. Kept on the query tab. */
export interface Board {
  x: number;
  y: number;
  zoom: number;
  pos: Record<number, { x: number; y: number }>;
  placed: boolean;
  selected: { table: number; row: number } | null;
  sort: Sort | null;
}

export interface ResultState {
  tables: TableState[];
  board: Board;
}

const VAR_COLORS = ["#1f6feb", "#e8590c", "#2f9e44", "#ae3ec9", "#d6336c", "#0c8599", "#f08c00"];

export const newBoard = (): Board => ({ x: 0, y: 0, zoom: 1, pos: {}, placed: false, selected: null, sort: null });
const noFilters = (columns: ResultColumn[]): ColumnFilter[] => columns.map(() => ({ text: "", size: "" }));

/** A table as it arrives from the engine, made ready for the view. Also copies a table into a new tab. */
export function prepareTable(raw: ResultTable, pageSize: number): TableState {
  const columns = raw.columns.map((c) => ({ name: c.name, variable: c.variable || c.name, ordered: c.ordered !== false }));
  return { name: raw.name, columns, rows: raw.rows, page: 0, pageSize, filters: noFilters(columns), showFilters: false, ccOrder: "index" };
}

export const newResult = (tables: ResultTable[], pageSize: number): ResultState =>
  ({ tables: tables.map((t) => prepareTable(t, pageSize)), board: newBoard() });

/** Identity of a column combination, used to join tables: a list keeps its order, a set does not. */
function ccKey(cc: ColumnCombination, ordered: boolean): string {
  const indexes = ordered ? cc.indexes : [...cc.indexes].sort((a, b) => a - b);
  return `${cc.relation}:${indexes.join(",")}`;
}

/** The attributes in display order. A list keeps its order; a set is shown by column index or by name. */
export function ccAttributes(cc: ColumnCombination, ordered: boolean, order: "index" | "name" = "index"): string[] {
  if (ordered) return cc.attributes;
  const pairs = cc.attributes.map((name, i) => ({ name, index: cc.indexes[i] }));
  pairs.sort(order === "name" ? (a, b) => a.name.localeCompare(b.name) : (a, b) => a.index - b.index);
  return pairs.map((p) => p.name);
}

/** "Pokemon[Name, Sex]" for a list, "Pokemon{Name, Sex}" for a set. */
export function ccText(cc: ColumnCombination, ordered: boolean, order?: "index" | "name"): string {
  const inner = ccAttributes(cc, ordered, order).join(", ");
  return cc.relation + (ordered ? `[${inner}]` : `{${inner}}`);
}

export const hasOwnFilter = (table: TableState) => table.filters.some((f) => f.text || f.size);

interface Link {
  a: number;
  b: number;
  colsA: number[];
  colsB: number[];
  /** per joined column: compare as lists (both columns are lists) or as sets */
  lists: boolean[];
}

/** Pairs of tables that share variables, with the columns to join on. */
export function connections(tables: ResultTable[]): Link[] {
  const links: Link[] = [];
  for (let a = 0; a < tables.length; a++) {
    for (let b = a + 1; b < tables.length; b++) {
      const vars = tables[a].columns.map((c) => c.variable).filter((v) => tables[b].columns.some((c) => c.variable === v));
      if (vars.length === 0) continue;
      const cols = (t: ResultTable) => vars.map((v) => t.columns.findIndex((c) => c.variable === v));
      const colsA = cols(tables[a]);
      const colsB = cols(tables[b]);
      const lists = colsA.map((k, n) => tables[a].columns[k].ordered && tables[b].columns[colsB[n]].ordered);
      links.push({ a, b, colsA, colsB, lists });
    }
  }
  return links;
}

const joinKey = (table: ResultTable, row: number, cols: number[], lists: boolean[]) =>
  cols.map((k, n) => ccKey(table.rows[row][k], lists[n])).join("|");

/** Does a row pass its own table's filters and row selection? */
function passesOwn(table: TableState, index: number, row: number, board: Board): boolean {
  if (board.selected && board.selected.table === index && board.selected.row !== row) return false;
  return table.columns.every((col, k) => {
    const f = table.filters[k];
    const cc = table.rows[row][k];
    if (f.text && !ccText(cc, col.ordered, table.ccOrder).toLowerCase().includes(f.text.trim().toLowerCase())) return false;
    if (f.size !== "" && cc.attributes.length !== Number(f.size)) return false;
    return true;
  });
}

/**
 * The rows each table shows, in order. Steps:
 *  1. each table's own filters and selected row;
 *  2. a table narrowed in step 1 (or here) narrows its connected tables to rows that join with it,
 *     repeated until nothing changes. Tables nobody narrowed keep all their rows;
 *  3. the sorted table is ordered by its sort column (size, then text); connected tables follow,
 *     ordered by where their joining value first appears in the table before them.
 */
export function computeViews(tables: TableState[], board: Board): number[][] {
  const sets = tables.map((t, i) => new Set(t.rows.map((_, r) => r).filter((r) => passesOwn(t, i, r, board))));
  const narrowed = tables.map((t, i) => hasOwnFilter(t) || board.selected?.table === i);
  const links = connections(tables);

  for (let changed = true; changed; ) {
    changed = false;
    for (const l of links) {
      for (const [from, to, colsFrom, colsTo] of [[l.a, l.b, l.colsA, l.colsB], [l.b, l.a, l.colsB, l.colsA]] as const) {
        if (!narrowed[from]) continue;
        const keys = new Set([...sets[from]].map((r) => joinKey(tables[from], r, colsFrom, l.lists)));
        for (const r of [...sets[to]]) {
          if (!keys.has(joinKey(tables[to], r, colsTo, l.lists))) {
            sets[to].delete(r);
            narrowed[to] = changed = true;
          }
        }
      }
    }
  }

  const orders = sets.map((set) => [...set].sort((a, b) => a - b));
  const sort = board.sort;
  if (!sort || !tables[sort.table]) return orders;

  const t = tables[sort.table];
  const col = t.columns[sort.col];
  const sign = sort.dir === "asc" ? 1 : -1;
  const size = (r: number) => t.rows[r][sort.col].attributes.length;
  const text = (r: number) => ccText(t.rows[r][sort.col], col.ordered, t.ccOrder);
  orders[sort.table].sort((a, b) => sign * (size(a) - size(b) || text(a).localeCompare(text(b))) || a - b);

  // connected tables follow, one step at a time outwards from the sorted table
  const done = new Set([sort.table]);
  const queue = [sort.table];
  while (queue.length) {
    const from = queue.shift()!;
    for (const l of links) {
      if (l.a !== from && l.b !== from) continue;
      const [to, colsFrom, colsTo] = l.a === from ? [l.b, l.colsA, l.colsB] : [l.a, l.colsB, l.colsA];
      if (done.has(to)) continue;
      const rank = new Map<string, number>();
      orders[from].forEach((r, pos) => {
        const key = joinKey(tables[from], r, colsFrom, l.lists);
        if (!rank.has(key)) rank.set(key, pos);
      });
      const at = (r: number) => rank.get(joinKey(tables[to], r, colsTo, l.lists)) ?? Infinity;
      orders[to].sort((a, b) => at(a) - at(b) || a - b);
      done.add(to);
      queue.push(to);
    }
  }
  return orders;
}

/** The rows shown, as text, for the download. */
export function exportTables(result: ResultState) {
  const orders = computeViews(result.tables, result.board);
  return result.tables.map((t, i) => ({
    name: t.name,
    columns: t.columns.map((c) => c.name),
    rows: orders[i].map((r) => t.rows[r].map((cc, k) => ccText(cc, t.columns[k].ordered, t.ccOrder))),
  }));
}

/** Variables that appear in more than one table, each with a colour. */
export function sharedVariables(tables: ResultTable[]): Map<string, string> {
  const counts = new Map<string, number>();
  for (const t of tables) for (const v of new Set(t.columns.map((c) => c.variable))) counts.set(v, (counts.get(v) || 0) + 1);
  const colors = new Map<string, string>();
  for (const [v, n] of counts) if (n > 1) colors.set(v, VAR_COLORS[colors.size % VAR_COLORS.length]);
  return colors;
}

export const isFiltered = (result: ResultState | null) =>
  !!(result && (result.board.selected || result.board.sort || result.tables.some(hasOwnFilter)));

/** Removes every filter, the selected row and the sort. */
export function clearAll(result: ResultState): ResultState {
  return {
    tables: result.tables.map((t) => ({ ...t, filters: noFilters(t.columns), showFilters: false })),
    board: { ...result.board, selected: null, sort: null },
  };
}

/** Removes one table's filters, and its selected row if it has one. */
export function clearTable(result: ResultState, index: number): ResultState {
  return {
    tables: result.tables.map((t, i) => (i === index ? { ...t, filters: noFilters(t.columns), showFilters: false } : t)),
    board: result.board.selected?.table === index ? { ...result.board, selected: null } : result.board,
  };
}
