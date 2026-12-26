// Sizes of the draggable panels: dataset pane width, history pane width, editor height.
// They are CSS variables (--side-w, --history-w, --editor-h), clamped to the window and saved.
// The middle workspace always keeps at least 420px.

import { useCallback, useEffect, useState, type RefObject } from "react";
import { clamp, load, save } from "../lib/util";

interface Layout {
  sideWidth: number;
  editorHeight: number;
  historyWidth: number;
}

const KEY = "metaserve.layout";
const DEFAULTS: Layout = { sideWidth: 260, editorHeight: 240, historyWidth: 240 };

function fitToWindow(l: Layout, workspaceHeight: number): Layout {
  const sideWidth = clamp(l.sideWidth, 180, Math.max(180, window.innerWidth * 0.4));
  let historyWidth = clamp(l.historyWidth, 160, Math.max(160, window.innerWidth * 0.35));
  const overflow = sideWidth + historyWidth + 420 - window.innerWidth;
  if (overflow > 0) historyWidth = Math.max(160, historyWidth - overflow);
  // query tabs 36px, bar 42px, and at least 140px for results
  const editorHeight = clamp(l.editorHeight, 80, Math.max(80, workspaceHeight - 36 - 42 - 140));
  return { sideWidth, historyWidth, editorHeight };
}

export function useLayout(workspace: RefObject<HTMLElement | null>) {
  const [layout, setLayout] = useState<Layout>(() => ({ ...DEFAULTS, ...load<Partial<Layout>>(KEY, {}) }));

  const change = useCallback(
    (next: (l: Layout) => Layout) =>
      setLayout((l) => fitToWindow(next(l), workspace.current?.getBoundingClientRect().height ?? window.innerHeight)),
    [workspace],
  );

  useEffect(() => {
    const style = document.documentElement.style;
    style.setProperty("--side-w", `${layout.sideWidth}px`);
    style.setProperty("--editor-h", `${layout.editorHeight}px`);
    style.setProperty("--history-w", `${layout.historyWidth}px`);
    save(KEY, layout);
  }, [layout]);

  useEffect(() => {
    const onResize = () => change((l) => l);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [change]);

  return {
    dragSide: (dx: number) => change((l) => ({ ...l, sideWidth: l.sideWidth + dx })),
    dragHistory: (dx: number) => change((l) => ({ ...l, historyWidth: l.historyWidth - dx })),
    dragEditor: (dy: number) => change((l) => ({ ...l, editorHeight: l.editorHeight + dy })),
    reset: () => change(() => DEFAULTS),
  };
}
