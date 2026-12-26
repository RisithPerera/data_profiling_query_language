// Page layout, and the state shared between panels: datasets, query tabs, history, settings, panel sizes.
// Each panel is a component in components/; state lives in hooks in state/.

import { useCallback, useRef, useState } from "react";
import { deleteDataset, downloadResults } from "./api/client";
import { DatasetDialog } from "./components/DatasetDialog/DatasetDialog";
import { DatasetTree } from "./components/DatasetTree/DatasetTree";
import { Editor, type EditorHandle } from "./components/Editor/Editor";
import { Header } from "./components/Header/Header";
import { History } from "./components/History/History";
import { Logs } from "./components/Logs/Logs";
import { Menu, type MenuState } from "./components/Menu/Menu";
import { QueryTabs } from "./components/QueryTabs/QueryTabs";
import { clearAll, exportTables, isFiltered, newBoard, prepareTable, type ResultState } from "./components/Results/model";
import { ResultsView } from "./components/Results/ResultsView";
import { RunBar } from "./components/RunBar/RunBar";
import { SettingsDialog } from "./components/SettingsDialog/SettingsDialog";
import { Splitter } from "./components/Splitter/Splitter";
import { useHistory, type HistoryItem } from "./state/useHistory";
import { useLayout } from "./state/useLayout";
import { useQueryRunner } from "./state/useQueryRunner";
import { useServer } from "./state/useServer";
import { useSettings } from "./state/useSettings";
import { useTabs } from "./state/useTabs";
import type { Dataset } from "./types";
import styles from "./App.module.css";

const DEFAULT_ENDINGS = ["csv", "tsv", "txt", "dat"];

export default function App() {
  const workspaceRef = useRef<HTMLElement>(null);
  const editorRef = useRef<EditorHandle>(null);
  const { settings, update: updateSettings, dark } = useSettings();
  const layout = useLayout(workspaceRef);
  const { datasets, info, error, reloadDatasets } = useServer();
  const tabs = useTabs(datasets);
  const history = useHistory();
  const run = useQueryRunner(tabs, settings, history.add);

  const [menu, setMenu] = useState<MenuState | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [datasetDialog, setDatasetDialog] = useState<{ open: boolean; dataset: Dataset | null }>({ open: false, dataset: null });

  const closeMenu = useCallback(() => setMenu(null), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const closeDatasetDialog = useCallback(() => setDatasetDialog((d) => ({ ...d, open: false })), []);

  const tab = tabs.active;
  const updateActive = (change: Parameters<typeof tabs.update>[1]) => tab && tabs.update(tab.id, change);
  const setDataset = (name: string) => updateActive((t) => ({ ...t, dataset: name }));
  const changeResult = useCallback(
    (change: (r: ResultState) => ResultState) => tab && tabs.update(tab.id, (t) => (t.result ? { ...t, result: change(t.result) } : t)),
    [tab?.id, tabs.update],
  );

  // ---- datasets ----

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

  // ---- tabs and history ----

  const addTab = () => {
    tabs.add();
    editorRef.current?.focus();   // at once, so typing goes to the new tab, not to the "+" button
  };

  const onTabMenu = (id: string, x: number, y: number) =>
    setMenu({
      x,
      y,
      items: [
        { label: "Rename", action: () => tabs.rename(id) },
        { label: "Close", action: () => tabs.close(id) },
        { label: "Close all", action: tabs.closeAll, danger: true },
      ],
    });

  /** Opens a history entry in a new tab, with its results if they were run since the page loaded. */
  const openFromHistory = (item: HistoryItem) => {
    const saved = history.snapshot(item.id);
    tabs.add(
      saved
        ? {
            query: item.query,
            dataset: item.dataset,
            logs: [...saved.logs],
            result: saved.tables ? { tables: saved.tables.map((t) => prepareTable(t, settings.pageSize)), board: newBoard() } : null,
            view: saved.tables ? "results" : "logs",
            message: saved.message,
            status: saved.status,
            ran: { query: item.query, dataset: item.dataset },
          }
        : {
            query: item.query,
            dataset: item.dataset,
            message: { text: "Results from before the page was reloaded are not kept. Press Run to run the query again." },
          },
    );
  };

  const download = async () => {
    if (!tab?.result) return;
    try {
      await downloadResults({ dataset: tab.ran?.dataset, query: tab.ran?.query, tables: exportTables(tab.result) });
    } catch (err) {
      alert(`Download failed: ${(err as Error).message}`);
    }
  };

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
          activeDataset={tab?.dataset ?? ""}
          onAdd={() => setDatasetDialog({ open: true, dataset: null })}
          onSelect={setDataset}
          onInsert={(relation) => editorRef.current?.insert(relation)}
          onMenu={onDatasetMenu}
        />
        <Splitter axis="x" onDrag={layout.dragSide} onReset={layout.reset} />

        <main ref={workspaceRef} className={styles.workspace}>
          {tab && (
            <>
              <QueryTabs
                tabs={tabs.tabs}
                activeId={tabs.activeId}
                onSwitch={tabs.setActiveId}
                onAdd={addTab}
                onClose={tabs.close}
                onRename={tabs.rename}
                onMenu={onTabMenu}
              />
              <Editor ref={editorRef} value={tab.query} onChange={(query) => updateActive((t) => ({ ...t, query }))} onRun={() => run(tab)} />
              <Splitter axis="y" onDrag={(_dx, dy) => layout.dragEditor(dy)} onReset={layout.reset} />
              <section className={styles.bottom}>
                <RunBar
                  tab={error && !tab.status.text ? { ...tab, status: { text: error, kind: "err" } } : tab}
                  datasets={datasets ?? []}
                  resultsLayout={settings.resultsLayout}
                  filtered={isFiltered(tab.result)}
                  onRun={() => run(tab)}
                  onStop={() => tabs.controllers.current.get(tab.id)?.abort()}
                  onDataset={setDataset}
                  onView={(view) => updateActive((t) => ({ ...t, view }))}
                  onClearFilters={() => changeResult(clearAll)}
                  onLayout={(resultsLayout) => updateSettings({ resultsLayout })}
                  onDownload={download}
                />
                <ResultsView tab={tab} hidden={tab.view !== "results"} layout={settings.resultsLayout} onChange={changeResult} />
                <Logs logs={tab.logs} hidden={tab.view !== "logs"} />
              </section>
            </>
          )}
        </main>

        <Splitter axis="x" onDrag={layout.dragHistory} onReset={layout.reset} />
        <History items={history.items} onOpen={openFromHistory} onClear={history.clear} />
      </div>

      {menu && <Menu menu={menu} onClose={closeMenu} />}

      <DatasetDialog
        open={datasetDialog.open}
        dataset={datasetDialog.dataset}
        fileEndings={info?.fileEndings ?? DEFAULT_ENDINGS}
        onClose={closeDatasetDialog}
        onSaved={setDataset}
        onRenamed={tabs.renameDataset}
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
