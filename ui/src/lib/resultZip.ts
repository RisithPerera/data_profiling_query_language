// The download icon: the result tables as a ZIP of CSV files plus the query, built in the browser.
// Same layout as the CLI client's :export (cliclient/ResultZip.java):
//
//   1_IND_X_Y.csv     ForeignKey,Key
//                     Teams[Trainer],Pokemon[ID]
//   2_FD_Y_Z.csv
//   query.dpql        -- dataset: pokemon
//                     SELECT ...

import { strToU8, zipSync } from "fflate";

export interface ExportTable {
  name: string;
  columns: string[];
  rows: string[][];
}

export function downloadZip(dataset: string | undefined, query: string | undefined, tables: ExportTable[]) {
  const files: Record<string, Uint8Array> = {};
  tables.forEach((t, i) => {
    files[`${i + 1}_${fileName(t.name)}.csv`] = strToU8([t.columns, ...t.rows].map(line).join(""));
  });
  if (query) files["query.dpql"] = strToU8((dataset ? `-- dataset: ${dataset}\n` : "") + query.trim() + "\n");

  const url = URL.createObjectURL(new Blob([zipSync(files)], { type: "application/zip" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `metaserve-${(dataset ?? "result").replace(/[^A-Za-z0-9_]/g, "_")}-${stamp()}.zip`;
  link.click();
  URL.revokeObjectURL(url);
}

/** One CSV line. Cells with commas, quotes or line breaks are quoted; quotes are doubled. */
function line(cells: string[]): string {
  return cells.map((c) => (/[",\r\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",") + "\r\n";
}

/** "IND(X, Y)" -> "IND_X_Y" */
function fileName(tableName: string): string {
  const s = tableName.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return s ? s.slice(0, 60) : "table";
}

/** 20270101-143012 */
function stamp(): string {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
}
