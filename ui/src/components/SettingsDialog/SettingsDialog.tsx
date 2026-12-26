// Settings: theme, editor font size, rows per page, logs while running, server info, reset panel sizes.

import { useEffect, useState } from "react";
import { getInfo } from "../../api/client";
import type { Settings } from "../../state/useSettings";
import { useModal } from "../Dialog/useModal";
import styles from "./SettingsDialog.module.css";

interface Props {
  open: boolean;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onResetLayout: () => void;
  onClose: () => void;
}

export function SettingsDialog({ open, settings, onChange, onResetLayout, onClose }: Props) {
  const ref = useModal(open, onClose);
  const [serverInfo, setServerInfo] = useState("Loading…");

  useEffect(() => {
    if (!open) return;
    setServerInfo("Loading…");
    getInfo()
      .then((info) => setServerInfo(`URL      ${location.origin}\nEngine   ${info.engine}\nParallel ${info.maxConcurrentQueries} queries at once`))
      .catch((err) => setServerInfo(`Not reachable: ${err.message}`));
  }, [open]);

  return (
    <dialog ref={ref}>
      <form method="dialog">
        <div className="dialog-head">Settings</div>

        <div className="dialog-body">
          <div className="field-grid">
            <label className="field">
              Theme
              <select value={settings.theme} onChange={(e) => onChange({ theme: e.target.value as Settings["theme"] })}>
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label className="field">
              Editor font size
              <select value={settings.fontSize} onChange={(e) => onChange({ fontSize: Number(e.target.value) })}>
                {[12, 13, 14, 16, 18].map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label className="field">
              Rows per page
              <select value={settings.pageSize} onChange={(e) => onChange({ pageSize: Number(e.target.value) })}>
                {[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label className="field check">
              <input type="checkbox" checked={settings.showLogsWhileRunning}
                onChange={(e) => onChange({ showLogsWhileRunning: e.target.checked })} />
              Show logs while a query runs
            </label>
          </div>

          <div className="field">
            Server
            <div className={styles.infoBox}>{serverInfo}</div>
          </div>

          <button type="button" className={`ghost ${styles.reset}`} onClick={onResetLayout}>Reset panel sizes</button>
        </div>

        <div className="dialog-foot">
          <button type="submit" className="primary">Done</button>
        </div>
      </form>
    </dialog>
  );
}
