// The canvas: table cards on a dotted board you can pan and zoom, with a coloured line between tables that
// share a variable. Positions and zoom are kept on the tab (result.board), so they survive tab switches.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { cx } from "../../lib/util";
import { connections, type Board, type ResultState } from "./model";
import { TableCard, type TableActions } from "./TableCard";
import styles from "./Canvas.module.css";

interface Props {
  result: ResultState;
  orders: number[][];
  shared: Map<string, string>;
  visible: boolean;
  actions: TableActions;
  onChange: (change: (r: ResultState) => ResultState) => void;
}

interface Line {
  d: string;
  label: [number, number];
  color: string;
  variable: string;
}

type Size = { w: number; h: number };

/** Cards in rows as wide as the panel, with room between them for the lines. */
function arrange(sizes: Size[], width: number): Board["pos"] {
  const limit = Math.max(600, width - 48);
  const pos: Board["pos"] = {};
  let x = 0, y = 0, rowHeight = 0;
  sizes.forEach(({ w, h }, i) => {
    if (x > 0 && x + w > limit) {
      x = 0;
      y += rowHeight + 90;
      rowHeight = 0;
    }
    pos[i] = { x, y };
    x += w + 100;
    rowHeight = Math.max(rowHeight, h);
  });
  return pos;
}

/** Fits the width (never below 60%, so text stays readable); taller content is reached by scrolling. */
function fit(pos: Board["pos"], sizes: Size[], area: HTMLElement): Pick<Board, "x" | "y" | "zoom"> {
  const boxes = sizes.map((s, i) => ({ ...pos[i], ...s }));
  const minX = Math.min(...boxes.map((b) => b.x)), minY = Math.min(...boxes.map((b) => b.y));
  const width = Math.max(...boxes.map((b) => b.x + b.w)) - minX;
  const height = Math.max(...boxes.map((b) => b.y + b.h)) - minY;
  const zoom = Math.max(0.6, Math.min(1, (area.clientWidth - 48) / width));
  return {
    zoom,
    x: Math.max(24, (area.clientWidth - width * zoom) / 2) - minX * zoom,
    y: Math.max(24, (area.clientHeight - height * zoom) / 2) - minY * zoom,
  };
}

/** Zooms around a point of the board (mx, my in board pixels). */
function zoomAt(b: Board, mx: number, my: number, zoom: number): Board {
  zoom = Math.min(2.5, Math.max(0.2, zoom));
  return { ...b, zoom, x: mx - ((mx - b.x) * zoom) / b.zoom, y: my - ((my - b.y) * zoom) / b.zoom };
}

export function Canvas({ result, orders, shared, visible, actions, onChange }: Props) {
  const { tables, board } = result;
  const area = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const headers = useRef(new Map<string, HTMLTableCellElement>());
  const [lines, setLines] = useState<Line[]>([]);
  const [panning, setPanning] = useState(false);

  const setBoard = useCallback((change: (b: Board) => Board) => onChange((r) => ({ ...r, board: change(r.board) })), [onChange]);
  const sizes = () => tables.map((_, i) => ({ w: cards.current[i]?.offsetWidth ?? 0, h: cards.current[i]?.offsetHeight ?? 0 }));

  // Lay the cards out the first time the canvas is visible (cards must be measured first).
  useLayoutEffect(() => {
    if (board.placed || !visible || !area.current || area.current.clientWidth === 0) return;
    const pos = arrange(sizes(), area.current.clientWidth);
    const view = fit(pos, sizes(), area.current);
    setBoard((b) => ({ ...b, pos, placed: true, ...view }));
  }, [board.placed, visible]);

  // One line per shared variable per pair of tables, from the card edges at the column header's height.
  useLayoutEffect(() => {
    if (!board.placed || !visible) return;
    const z = board.zoom;
    const next: Line[] = [];
    for (const link of connections(tables)) {
      for (const k of link.colsA) {
        const variable = tables[link.a].columns[k].variable;
        const [ca, cb] = [cards.current[link.a], cards.current[link.b]];
        const [ha, hb] = [headers.current.get(`${link.a}:${variable}`), headers.current.get(`${link.b}:${variable}`)];
        if (!ca || !cb || !ha || !hb || !board.pos[link.a] || !board.pos[link.b]) continue;
        const anchor = (card: HTMLElement, th: HTMLElement) => {
          const c = card.getBoundingClientRect();
          const t = th.getBoundingClientRect();
          return { cx: (t.left + t.width / 2 - c.left) / z, cy: (t.top + t.height / 2 - c.top) / z };
        };
        const p = { ...board.pos[link.a], w: ca.offsetWidth, h: ca.offsetHeight, ...anchor(ca, ha) };
        const q = { ...board.pos[link.b], w: cb.offsetWidth, h: cb.offsetHeight, ...anchor(cb, hb) };
        let d: string, label: [number, number];
        if (p.x + p.w < q.x || q.x + q.w < p.x) {
          // side by side: from the facing card edges, at the column header's height
          const [l, r] = p.x < q.x ? [p, q] : [q, p];
          const x1 = l.x + l.w, y1 = l.y + l.cy, x2 = r.x, y2 = r.y + r.cy, m = (x1 + x2) / 2;
          d = `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`;
          label = [m, (y1 + y2) / 2];
        } else {
          // above each other: from the bottom of the upper card to the top of the lower one
          const [u, w] = p.y < q.y ? [p, q] : [q, p];
          const x1 = u.x + u.cx, y1 = u.y + u.h, x2 = w.x + w.cx, y2 = w.y, m = (y1 + y2) / 2;
          d = `M${x1},${y1} C${x1},${m} ${x2},${m} ${x2},${y2}`;
          label = [(x1 + x2) / 2, m];
        }
        next.push({ d, label, color: shared.get(variable) ?? "var(--muted)", variable });
      }
    }
    setLines(next);
  }, [board.pos, board.placed, board.zoom, tables, orders, visible, shared]);

  // Ctrl+wheel (or pinch) zooms around the pointer; the wheel or two fingers pan.
  useEffect(() => {
    const el = area.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        setBoard((b) => zoomAt(b, e.clientX - r.left, e.clientY - r.top, b.zoom * Math.exp(-e.deltaY * 0.0015)));
      } else {
        setBoard((b) => ({ ...b, x: b.x - e.deltaX, y: b.y - e.deltaY }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setBoard]);

  /** Follows the pointer until it is released, calling onMove with the distance moved since the last event. */
  const drag = (down: ReactPointerEvent<HTMLElement>, onMove: (dx: number, dy: number) => void, onEnd?: () => void) => {
    const target = down.currentTarget;
    target.setPointerCapture(down.pointerId);
    let lx = down.clientX, ly = down.clientY;
    const move = (e: PointerEvent) => {
      onMove(e.clientX - lx, e.clientY - ly);
      lx = e.clientX;
      ly = e.clientY;
    };
    const up = () => {
      onEnd?.();
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };

  // Pan by dragging the background.
  const onAreaPointerDown = (down: ReactPointerEvent<HTMLDivElement>) => {
    if ((down.target as HTMLElement).closest(`.${styles.zoomCtl}, [data-card]`)) return;
    setPanning(true);
    drag(down, (dx, dy) => setBoard((b) => ({ ...b, x: b.x + dx, y: b.y + dy })), () => setPanning(false));
  };

  // Drag a card by its title bar.
  const onHeadPointerDown = useCallback((index: number, down: ReactPointerEvent<HTMLDivElement>) => {
    if ((down.target as HTMLElement).closest("button")) return;
    down.preventDefault();
    drag(down, (dx, dy) =>
      setBoard((b) => ({ ...b, pos: { ...b.pos, [index]: { x: b.pos[index].x + dx / b.zoom, y: b.pos[index].y + dy / b.zoom } } })));
  }, [setBoard]);

  const cardRef = useCallback((index: number, el: HTMLDivElement | null) => {
    cards.current[index] = el;
    el?.setAttribute("data-card", "");
  }, []);
  const headerRef = useCallback((index: number, variable: string, el: HTMLTableCellElement | null) => {
    if (el) headers.current.set(`${index}:${variable}`, el);
  }, []);

  const center = () => [area.current!.clientWidth / 2, area.current!.clientHeight / 2] as const;
  const buttons = useMemo(() => [
    { text: "−", title: "Zoom out", action: () => setBoard((b) => zoomAt(b, ...center(), b.zoom / 1.2)) },
    { text: "+", title: "Zoom in", action: () => setBoard((b) => zoomAt(b, ...center(), b.zoom * 1.2)) },
    { text: "Fit", title: "Fit the tables in view", action: () => setBoard((b) => ({ ...b, ...fit(b.pos, sizes(), area.current!) })) },
    {
      text: "Arrange",
      title: "Put the tables back in rows",
      action: () => {
        const pos = arrange(sizes(), area.current!.clientWidth);
        setBoard((b) => ({ ...b, pos, ...fit(pos, sizes(), area.current!) }));
      },
    },
  ], [setBoard, tables]);

  return (
    <div
      ref={area}
      className={cx(styles.board, panning && styles.panning)}
      title="Drag the background or scroll to move around · Ctrl+scroll to zoom · drag a table by its title"
      style={{ backgroundSize: `${22 * board.zoom}px ${22 * board.zoom}px`, backgroundPosition: `${board.x}px ${board.y}px` }}
      onPointerDown={onAreaPointerDown}
    >
      <div className={styles.world} style={{ transform: `translate(${board.x}px, ${board.y}px) scale(${board.zoom})` }}>
        <svg className={styles.links}>
          {lines.map((line, i) => (
            <g key={i}>
              <path d={line.d} stroke={line.color} strokeWidth={1.6} />
              <text x={line.label[0]} y={line.label[1] - 6} fill={line.color}>{line.variable}</text>
            </g>
          ))}
        </svg>
        {tables.map((table, i) => (
          <TableCard
            key={i}
            table={table}
            index={i}
            order={orders[i]}
            shared={shared}
            selectedHere={board.selected?.table === i}
            sort={board.sort}
            actions={actions}
            floating
            position={board.pos[i]}
            cardRef={cardRef}
            headerRef={headerRef}
            onHeadPointerDown={onHeadPointerDown}
          />
        ))}
      </div>

      <div className={styles.zoomCtl}>
        {buttons.slice(0, 1).map((b) => <button key={b.text} title={b.title} onClick={b.action}>{b.text}</button>)}
        <span className={styles.zoomLabel}>{`${Math.round(board.zoom * 100)}%`}</span>
        {buttons.slice(1).map((b) => <button key={b.text} title={b.title} onClick={b.action}>{b.text}</button>)}
      </div>
    </div>
  );
}
