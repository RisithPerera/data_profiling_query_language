// A 1px line between panels that can be dragged. Double-click resets the layout.

import { useState, type PointerEvent as ReactPointerEvent } from "react";
import { cx } from "../../lib/util";
import styles from "./Splitter.module.css";

interface Props {
  axis: "x" | "y";
  onDrag: (dx: number, dy: number) => void;
  onReset: () => void;
}

export function Splitter({ axis, onDrag, onReset }: Props) {
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (down: ReactPointerEvent<HTMLDivElement>) => {
    down.preventDefault();
    const handle = down.currentTarget;
    handle.setPointerCapture(down.pointerId);
    setDragging(true);
    document.body.classList.add("resizing", `resizing-${axis}`);
    let lastX = down.clientX;
    let lastY = down.clientY;

    const move = (e: PointerEvent) => {
      onDrag(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => {
      setDragging(false);
      document.body.classList.remove("resizing", `resizing-${axis}`);
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  };

  return (
    <div
      className={cx(styles.split, axis === "x" ? styles.x : styles.y, dragging && styles.dragging)}
      title="Drag to resize, double-click to reset"
      onPointerDown={onPointerDown}
      onDoubleClick={onReset}
    />
  );
}
