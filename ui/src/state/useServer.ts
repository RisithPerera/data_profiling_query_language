// Datasets and server info, loaded from the server.

import { useCallback, useEffect, useState } from "react";
import { getDatasets, getInfo } from "../api/client";
import type { Dataset, ServerInfo } from "../types";

export function useServer() {
  // null until the first load finished (empty on error), so tabs know when they can pick a dataset
  const [datasets, setDatasets] = useState<Dataset[] | null>(null);
  const [info, setInfo] = useState<ServerInfo | null>(null);
  const [error, setError] = useState("");

  const reloadDatasets = useCallback(async () => {
    try {
      setDatasets(await getDatasets());
      setError("");
    } catch (err) {
      setDatasets((d) => d ?? []);
      setError(`Cannot reach the server: ${(err as Error).message}`);
    }
  }, []);

  useEffect(() => {
    reloadDatasets();
    getInfo().then(setInfo).catch(() => {});
  }, [reloadDatasets]);

  return { datasets, info, error, reloadDatasets };
}
