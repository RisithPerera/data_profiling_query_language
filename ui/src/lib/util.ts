// Small helpers used across the UI.

/** Reads a value saved in localStorage, or the fallback. */
export function load<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) as string) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

/** Joins class names, skipping false/undefined: cx("a", on && "b"). */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** "1.4 s" */
export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** "14:02:11.481" */
export function clock(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8) + "." + String(now.getMilliseconds()).padStart(3, "0");
}
