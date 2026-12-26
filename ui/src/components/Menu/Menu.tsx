// A small menu at a screen position (three-dot menu, right-click on a tab). Closes on outside click or Escape.

import { useEffect, useRef } from "react";
import styles from "./Menu.module.css";

export interface MenuItem {
  label: string;
  action: () => void;
  danger?: boolean;
}

export interface MenuState {
  x: number;
  y: number;
  items: MenuItem[];
}

export function Menu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onClose();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    // registered after the click that opened the menu has finished
    const timer = setTimeout(() => document.addEventListener("click", onClick));
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div ref={ref} className={styles.menu} style={{ top: menu.y, left: Math.max(8, Math.min(menu.x, window.innerWidth - 150)) }}>
      {menu.items.map((item) => (
        <button
          key={item.label}
          className={item.danger ? styles.danger : undefined}
          onClick={() => {
            onClose();
            item.action();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
