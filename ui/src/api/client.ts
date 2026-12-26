// Everything that talks to the server. Components never call fetch() themselves.

import type { Dataset, DatasetSettings, QueryEvent, ServerInfo } from "../types";

const enc = encodeURIComponent;

async function errorMessage(res: Response): Promise<string> {
  try {
    return (await res.json()).error || res.statusText;
  } catch {
    return res.statusText;
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const options: RequestInit = { method };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(await errorMessage(res));
  return (res.status === 204 ? null : await res.json()) as T;
}

// ---- server and datasets ----

export const getInfo = () => request<ServerInfo>("GET", "/api/info");
export const getDatasets = () => request<Dataset[]>("GET", "/api/datasets");
export const createDataset = (settings: DatasetSettings) => request<Dataset>("POST", "/api/datasets", settings);
export const updateDataset = (name: string, settings: DatasetSettings) =>
  request<Dataset>("POST", `/api/datasets/${enc(name)}/settings`, settings);
export const deleteDataset = (name: string) => request<null>("DELETE", `/api/datasets/${enc(name)}`);
export const removeFile = (dataset: string, file: string) =>
  request<Dataset>("DELETE", `/api/datasets/${enc(dataset)}/files/${enc(file)}`);

export async function uploadFile(dataset: string, file: File): Promise<void> {
  const res = await fetch(`/api/datasets/${enc(dataset)}/files?filename=${enc(file.name)}`, { method: "PUT", body: file });
  if (!res.ok) throw new Error(`${file.name}: ${await errorMessage(res)}`);
}

// ---- queries ----

/**
 * Runs a query. POST /api/query answers with one JSON object per line while the query runs:
 *   {"type":"start"} {"type":"log"}* then {"type":"result"} or {"type":"error"}
 * Calls onEvent for each line as it arrives. Aborting the signal cancels the query on the server.
 */
export async function runQuery(dataset: string, query: string, signal: AbortSignal,
                               onEvent: (event: QueryEvent) => void): Promise<void> {
  const res = await fetch("/api/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataset, query }),
    signal,
  });
  if (!res.ok) throw new Error(await errorMessage(res));

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    let newline;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) onEvent(JSON.parse(line) as QueryEvent);
    }
  }
}

/** The server turns the tables into a ZIP with one CSV per table (POST /api/export); the browser saves it. */
export async function downloadResults(body: {
  dataset?: string;
  query?: string;
  tables: { name: string; columns: string[]; rows: string[][] }[];
}): Promise<void> {
  const res = await fetch("/api/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await errorMessage(res));
  const fileName = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1] || "results.zip";
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await res.blob());
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
