import { useCallback, useRef, useState } from "react";
import { deleteDataset } from "./api/client";
import { DatasetDialog } from "./components/DatasetDialog/DatasetDialog";
import { DatasetTree } from "./components/DatasetTree/DatasetTree";
import { Header } from "./components/Header/Header";
import { Menu, type MenuState } from "./components/Menu/Menu";
import { SettingsDialog } from "./components/SettingsDialog/SettingsDialog";
import { Splitter } from "./components/Splitter/Splitter";
import { useLayout } from "./state/useLayout";
import { useServer } from "./state/useServer";
import { useSettings } from "./state/useSettings";
import type { Dataset } from "./types";
import styles from "./App.module.css";

const DEFAULT_ENDINGS = ["csv", "tsv", "txt", "dat"];

export default function App() {
  const workspaceRef = useRef<HTMLElement>(null);
  const { settings, update: updateSettings, dark } = useSettings();
  const layout = useLayout(workspaceRef);
  const { datasets, info, reloadDatasets } = useServer();

  const [activeDataset, setActiveDataset] = useState("");
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [datasetDialog, setDatasetDialog] = useState<{ open: boolean; dataset: Dataset | null }>({ open: false, dataset: null });

  const closeMenu = useCallback(() => setMenu(null), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const closeDatasetDialog = useCallback(() => setDatasetDialog((d) => ({ ...d, open: false })), []);

  const onDatasetMenu = (dataset: Dataset, anchor: DOMRect) =>
    setMenu({
      x: anchor.right - 140,
      y: anchor.bottom + 4,
      items: [
        { label: "Edit", action: () => setDatasetDialog({ open: true, dataset }) },
        {
          label: "Delete",
          danger: true,
          action: async () => {
            if (!confirm(`Delete dataset "${dataset.name}" and all its files?`)) return;
            await deleteDataset(dataset.name).catch((err) => alert(err.message));
            reloadDatasets();
          },
        },
      ],
    });

  return (
    <>
      <Header
        engine={info?.engine}
        dark={dark}
        onToggleTheme={() => updateSettings({ theme: dark ? "light" : "dark" })}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className={styles.layout}>
        <DatasetTree
          datasets={datasets ?? []}
          activeDataset={activeDataset}
          onAdd={() => setDatasetDialog({ open: true, dataset: null })}
          onSelect={setActiveDataset}
          onInsert={() => {}}
          onMenu={onDatasetMenu}
        />
        <Splitter axis="x" onDrag={layout.dragSide} onReset={layout.reset} />
        <main ref={workspaceRef} className={styles.workspace} />
        <Splitter axis="x" onDrag={layout.dragHistory} onReset={layout.reset} />
        <aside />
      </div>

      {menu && <Menu menu={menu} onClose={closeMenu} />}

      <DatasetDialog
        open={datasetDialog.open}
        dataset={datasetDialog.dataset}
        fileEndings={info?.fileEndings ?? DEFAULT_ENDINGS}
        onClose={closeDatasetDialog}
        onSaved={setActiveDataset}
        onRenamed={() => {}}
        onChanged={reloadDatasets}
      />
      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onChange={updateSettings}
        onResetLayout={layout.reset}
        onClose={closeSettings}
      />
    </>
  );
}
