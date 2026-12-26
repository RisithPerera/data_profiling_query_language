// Create or edit a dataset: name, read options for the whole dataset, existing files, files to add.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createDataset, deleteDataset, removeFile, updateDataset, uploadFile } from "../../api/client";
import { cx } from "../../lib/util";
import type { Dataset, DatasetSettings } from "../../types";
import { useModal } from "../Dialog/useModal";
import styles from "./DatasetDialog.module.css";

interface Props {
  open: boolean;
  /** the dataset to edit, or null to create one */
  dataset: Dataset | null;
  fileEndings: string[];
  onClose: () => void;
  /** after a successful save */
  onSaved: (name: string) => void;
  /** as soon as a rename succeeded, even if a later step fails, so open tabs follow it */
  onRenamed: (from: string, to: string) => void;
  /** after any attempt, successful or not, so the tree shows what is on the server */
  onChanged: () => void;
}

const SEPARATORS: [string, string][] = [[",", ",  Comma"], [";", ";  Semicolon"], ["\t", "Tab"], ["|", "|  Pipe"], [" ", "Space"]];
const QUOTES: [string, string][] = [['"', '"  Double quote'], ["'", "'  Single quote"], ["", "None"]];
const EMPTY: DatasetSettings = { name: "", separator: ",", quoteChar: '"', hasHeader: true, fileEnding: "csv" };

/** Options for a select; a value that isn't in the list (set through the API, say) is added so it isn't lost. */
function withValue(options: [string, string][], value: string): [string, string][] {
  return options.some(([v]) => v === value) ? options : [...options, [value, JSON.stringify(value)]];
}

export function DatasetDialog({ open, dataset, fileEndings, onClose, onSaved, onRenamed, onChanged }: Props) {
  const ref = useModal(open, onClose);
  const nameInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<DatasetSettings>(EMPTY);
  const [toRemove, setToRemove] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);   // the save button's text while saving

  // fill the form each time the dialog opens
  useEffect(() => {
    if (!open) return;
    setForm(dataset ? { name: dataset.name, separator: dataset.separator, quoteChar: dataset.quoteChar,
      hasHeader: dataset.hasHeader, fileEnding: dataset.fileEnding } : EMPTY);
    setToRemove(new Set());
    setError("");
    setBusy(null);
    if (fileInput.current) fileInput.current.value = "";
    nameInput.current?.focus();
  }, [open, dataset]);

  const set = (patch: Partial<DatasetSettings>) => setForm((f) => ({ ...f, ...patch }));

  const toggleRemove = (name: string) => {
    const next = new Set(toRemove);
    next.has(name) ? next.delete(name) : next.add(name);
    setToRemove(next);
  };

  const upload = async (name: string, files: File[]) => {
    for (const file of files) {
      setBusy(`Uploading ${file.name}…`);
      await uploadFile(name, file);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { ...form, name: form.name.trim() };
    const files = [...(fileInput.current?.files ?? [])];
    if (!body.name) return setError("Name is required");

    setBusy(dataset ? "Save" : "Create");
    setError("");
    try {
      if (dataset) {
        await updateDataset(dataset.name, body);
        if (body.name !== dataset.name) onRenamed(dataset.name, body.name);
        for (const file of toRemove) await removeFile(body.name, file);
        await upload(body.name, files);
        onSaved(body.name);
      } else {
        await createDataset(body);
        try {
          await upload(body.name, files);
        } catch (err) {
          await deleteDataset(body.name).catch(() => {});   // don't leave a half-made dataset
          throw err;
        }
        onSaved(body.name);
      }
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
      onChanged();
    }
  };

  const fileRows = dataset
    ? [
        ...dataset.files.map((f) => ({ name: f.name, info: `[${f.rows}, ${f.columns.length}]`, ignored: false })),
        ...dataset.ignoredFiles.map((name) => ({ name, info: "ignored", ignored: true })),
      ]
    : [];
  const endings = fileEndings.includes(form.fileEnding) ? fileEndings : [...fileEndings, form.fileEnding];

  return (
    <dialog ref={ref}>
      <form onSubmit={submit}>
        <div className="dialog-head">{dataset ? `Edit ${dataset.name}` : "New dataset"}</div>

        <div className="dialog-body">
          <label className="field">
            Name
            <input ref={nameInput} type="text" placeholder="AdventureWorks" autoComplete="off"
              value={form.name} onChange={(e) => set({ name: e.target.value })} />
          </label>

          <div className="field-grid">
            <label className="field">
              Separator
              <select value={form.separator} onChange={(e) => set({ separator: e.target.value })}>
                {withValue(SEPARATORS, form.separator).map(([v, label]) => <option key={label} value={v}>{label}</option>)}
              </select>
            </label>
            <label className="field">
              Quote character
              <select value={form.quoteChar} onChange={(e) => set({ quoteChar: e.target.value })}>
                {withValue(QUOTES, form.quoteChar).map(([v, label]) => <option key={label} value={v}>{label}</option>)}
              </select>
            </label>
            <label className="field">
              File ending
              <select
                value={form.fileEnding}
                // choosing .tsv almost always means tab-separated
                onChange={(e) => set(e.target.value === "tsv" ? { fileEnding: "tsv", separator: "\t" } : { fileEnding: e.target.value })}
              >
                {endings.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label className="field check">
              <input type="checkbox" checked={form.hasHeader} onChange={(e) => set({ hasHeader: e.target.checked })} />
              First row is the header
            </label>
          </div>

          {dataset && (
            <div className="field">
              Files
              <div className={styles.fileList}>
                {fileRows.length === 0 && <div className={styles.noFiles}>No files yet</div>}
                {fileRows.map((file) => {
                  const removed = toRemove.has(file.name);
                  return (
                    <div key={file.name} className={cx(styles.row, file.ignored && styles.ignored, removed && styles.removed)}>
                      <span className={styles.fname}>{file.name}</span>
                      <span className={styles.right}>
                        <span className="dims">{file.info}</span>
                        <button type="button" className={styles.x} title={removed ? "Keep this file" : "Remove this file"}
                          onClick={() => toggleRemove(file.name)}>
                          {removed ? "Undo" : "×"}
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <label className="field">
            <span>{dataset ? "Add files or ZIP" : "Files or ZIP"}</span>
            <input ref={fileInput} type="file" multiple />
          </label>

          <p className="hint">
            The options apply to every file in the dataset. Files with the chosen ending become relations named after
            the file, used in <code>CC(...)</code>. Other files are kept but ignored. A ZIP is unpacked. Supported:
            delimited text files.
          </p>

          <p className="error">{error}</p>
        </div>

        <div className="dialog-foot">
          <button type="button" className="ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary" disabled={busy !== null}>
            {busy ?? (dataset ? "Save" : "Create")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
