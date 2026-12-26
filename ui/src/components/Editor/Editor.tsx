// The query editor: a plain textarea with line numbers. Tab inserts two spaces, Ctrl/Cmd+Enter runs.

import { useImperativeHandle, useRef, type Ref } from "react";
import styles from "./Editor.module.css";

export interface EditorHandle {
  /** Inserts text at the cursor (used when a relation is clicked in the dataset tree). */
  insert: (text: string) => void;
  focus: () => void;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  ref?: Ref<EditorHandle>;
}

export function Editor({ value, onChange, onRun, ref }: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);

  const insert = (text: string) => {
    const box = textarea.current;
    if (!box) return;
    box.focus();
    box.setRangeText(text, box.selectionStart, box.selectionEnd, "end");
    onChange(box.value);
  };

  useImperativeHandle(ref, () => ({ insert, focus: () => textarea.current?.focus() }));

  const lines = value.split("\n").length;

  return (
    <div className={styles.box}>
      <div ref={gutter} className={styles.gutter} aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => i + 1).join("\n")}
      </div>
      <textarea
        ref={textarea}
        className={styles.query}
        spellCheck={false}
        wrap="off"
        aria-label="DPQL query"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => gutter.current && (gutter.current.scrollTop = e.currentTarget.scrollTop)}
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            insert("  ");
          } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            onRun();
          }
        }}
      />
    </div>
  );
}
