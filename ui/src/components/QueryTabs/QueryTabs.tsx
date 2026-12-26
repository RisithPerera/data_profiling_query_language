// The strip of query tabs. Double-click renames, right-click opens a menu, middle-click closes.

import { CloseIcon, PlusIcon } from "../../lib/icons";
import { cx } from "../../lib/util";
import type { Tab } from "../../state/useTabs";
import styles from "./QueryTabs.module.css";

interface Props {
  tabs: Tab[];
  activeId: string;
  onSwitch: (id: string) => void;
  onAdd: () => void;
  onClose: (id: string) => void;
  onRename: (id: string) => void;
  onMenu: (id: string, x: number, y: number) => void;
}

export function QueryTabs({ tabs, activeId, onSwitch, onAdd, onClose, onRename, onMenu }: Props) {
  return (
    <nav className={styles.qtabs}>
      <div className={styles.list}>
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={cx(styles.qtab, tab.id === activeId && styles.active)}
            title={`${tab.title}${tab.dataset ? ` · ${tab.dataset}` : ""}\nDouble-click to rename, right-click for more`}
            onClick={() => onSwitch(tab.id)}
            onDoubleClick={() => onRename(tab.id)}
            onContextMenu={(e) => {
              e.preventDefault();
              onMenu(tab.id, e.clientX, e.clientY);
            }}
            onAuxClick={(e) => e.button === 1 && onClose(tab.id)}
          >
            {tab.running && <span className={styles.dot} />}
            <span className={styles.title}>{tab.title}</span>
            <button
              className={styles.close}
              title={`Close ${tab.title}`}
              aria-label={`Close ${tab.title}`}
              onClick={(e) => {
                e.stopPropagation();
                onClose(tab.id);
              }}
            >
              <CloseIcon />
            </button>
          </div>
        ))}
      </div>
      <button className={cx("icon-btn", styles.add)} title="New query tab" aria-label="New query tab" onClick={onAdd}>
        <PlusIcon />
      </button>
    </nav>
  );
}
