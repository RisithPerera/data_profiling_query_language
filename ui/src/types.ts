// Shapes of the data the server sends. See the README ("HTTP API" and "Result format").

export interface FileInfo {
  name: string;
  relation: string;
  columns: string[];
  rows: number;
  bytes: number;
}

export interface Dataset {
  name: string;
  separator: string;
  quoteChar: string;
  hasHeader: boolean;
  fileEnding: string;
  createdAt: string;
  files: FileInfo[];
  ignoredFiles: string[];
}

/** What the dataset dialog sends when creating or changing a dataset. */
export interface DatasetSettings {
  name: string;
  separator: string;
  quoteChar: string;
  hasHeader: boolean;
  fileEnding: string;
}

export interface ServerInfo {
  name: string;
  engine: string;
  maxConcurrentQueries: number;
  fileEndings?: string[];
}

/** Columns of one relation; indexes are the columns' positions in the relation's schema. */
export interface ColumnCombination {
  relation: string;
  attributes: string[];
  indexes: number[];
}

/** ordered: true for lists (attribute order matters), false for sets. */
export interface ResultColumn {
  name: string;
  variable: string;
  ordered: boolean;
}

export interface ResultTable {
  name: string;
  columns: ResultColumn[];
  rows: ColumnCombination[][];
}

/** One line of the NDJSON stream from POST /api/query. */
export type QueryEvent =
  | { type: "start"; id: string; dataset: string; engine: string }
  | { type: "log"; time: string; level: string; message: string }
  | { type: "result"; tables: ResultTable[]; elapsedMs: number }
  | { type: "error"; message: string; elapsedMs: number };
