// Top bar: name, engine, theme switch, settings.

import { CogIcon, MoonIcon, SunIcon } from "../../lib/icons";
import styles from "./Header.module.css";

interface Props {
  engine?: string;
  dark: boolean;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export function Header({ engine, dark, onToggleTheme, onOpenSettings }: Props) {
  return (
    <header className={styles.topbar}>
      <span className={styles.logo} aria-hidden="true" />
      <span className={styles.brand}>Metaserve</span>
      {engine && <span className={styles.badge}>engine: {engine}</span>}
      <span className={styles.spacer} />
      <button
        className={styles.topBtn}
        title={dark ? "Switch to light theme" : "Switch to dark theme"}
        aria-label="Switch theme"
        onClick={onToggleTheme}
      >
        {dark ? <SunIcon /> : <MoonIcon />}
      </button>
      <button className={styles.topBtn} title="Settings" aria-label="Settings" onClick={onOpenSettings}>
        <CogIcon />
      </button>
    </header>
  );
}
