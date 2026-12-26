// The Logs view: one line per log message. Follows new lines while scrolled to the bottom.

import { useLayoutEffect, useRef } from "react";
import { cx } from "../../lib/util";
import type { LogLine } from "../../state/useTabs";
import styles from "./Logs.module.css";

export function Logs({ logs, hidden }: { logs: LogLine[]; hidden: boolean }) {
  const view = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);

  useLayoutEffect(() => {
    if (atBottom.current && view.current) view.current.scrollTop = view.current.scrollHeight;
  }, [logs]);

  const onScroll = () => {
    const v = view.current!;
    atBottom.current = v.scrollTop + v.clientHeight >= v.scrollHeight - 20;
  };

  return (
    <div ref={view} className={cx(styles.view, hidden && styles.hidden)} onScroll={onScroll}>
      <div className={styles.logs}>
        {logs.map((line, i) => (
          <div key={i} className={cx(styles.line, styles[line.level.toLowerCase()])}>
            <span className={styles.time}>{line.time}</span>
            <span className={styles.level}>{line.level}</span>
            <span className={styles.msg}>{line.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
