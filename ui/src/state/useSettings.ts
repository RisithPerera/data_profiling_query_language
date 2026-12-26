// User settings, saved in this browser. Applies the theme and editor font size to the page.

import { useCallback, useEffect, useState } from "react";
import { load, save } from "../lib/util";

export interface Settings {
  theme: "system" | "light" | "dark";
  fontSize: number;
  pageSize: number;
  showLogsWhileRunning: boolean;
  resultsLayout: "canvas" | "list";
}

const KEY = "metaserve.settings";
const DEFAULTS: Settings = { theme: "system", fontSize: 13, pageSize: 10, showLogsWhileRunning: true, resultsLayout: "canvas" };
const darkQuery = matchMedia("(prefers-color-scheme: dark)");

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULTS, ...load<Partial<Settings>>(KEY, {}) }));
  const [systemDark, setSystemDark] = useState(darkQuery.matches);

  useEffect(() => {
    const onChange = () => setSystemDark(darkQuery.matches);
    darkQuery.addEventListener("change", onChange);
    return () => darkQuery.removeEventListener("change", onChange);
  }, []);

  const dark = settings.theme === "dark" || (settings.theme === "system" && systemDark);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.style.setProperty("--editor-font", `${settings.fontSize}px`);
    save(KEY, settings);
  }, [settings, dark]);

  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);
  return { settings, update, dark };
}
