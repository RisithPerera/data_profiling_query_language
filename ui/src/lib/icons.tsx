// Line icons as React components. Size and colour come from the global svg rule and currentColor.
import type { ReactNode } from "react";

const Svg = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 16 16">{children}</svg>;

export const PlusIcon = () => <Svg><path d="M8 3v10M3 8h10" /></Svg>;
export const ChevronIcon = () => <Svg><path d="M4 6l4 4 4-4" /></Svg>;
export const DotsIcon = () => <Svg><path d="M3 8h.01M8 8h.01M13 8h.01" strokeWidth="2.4" /></Svg>;
export const CloseIcon = () => <Svg><path d="M4 4l8 8M12 4l-8 8" /></Svg>;
export const SunIcon = () => (
  <Svg>
    <circle cx="8" cy="8" r="3" />
    <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1" />
  </Svg>
);
export const MoonIcon = () => <Svg><path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" /></Svg>;
export const DownloadIcon = () => <Svg><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 11.5v2h11v-2" /></Svg>;
export const CogIcon = () => (
  <Svg>
    <path d="M13.27,6.82 L14.93,7.02 L14.93,8.98 L13.27,9.18 L12.56,10.89 L13.59,12.21 L12.21,13.59 L10.89,12.56 L9.18,13.27 L8.98,14.93 L7.02,14.93 L6.82,13.27 L5.11,12.56 L3.79,13.59 L2.41,12.21 L3.44,10.89 L2.73,9.18 L1.07,8.98 L1.07,7.02 L2.73,6.82 L3.44,5.11 L2.41,3.79 L3.79,2.41 L5.11,3.44 L6.82,2.73 L7.02,1.07 L8.98,1.07 L9.18,2.73 L10.89,3.44 L12.21,2.41 L13.59,3.79 L12.56,5.11Z" />
    <circle cx="8" cy="8" r="2.2" />
  </Svg>
);

// Results
export const SortIcon = () => <Svg><path d="M5 3v10M2.5 10.5L5 13l2.5-2.5M11 13V3M8.5 5.5L11 3l2.5 2.5" /></Svg>;
export const SortUpIcon = () => <Svg><path d="M8 13V3M4.5 6.5L8 3l3.5 3.5" /></Svg>;
export const SortDownIcon = () => <Svg><path d="M8 3v10M4.5 9.5L8 13l3.5-3.5" /></Svg>;
export const FilterIcon = () => <Svg><path d="M2.5 3.5h11l-4.2 5v4l-2.6 1.2V8.5z" /></Svg>;
/** A sort arrow inside { }: order of attributes within sets. */
export const SetOrderIcon = () => (
  <Svg>
    <path d="M5 2.5c-1.5 0-1.5 1-1.5 2.5s-.2 2.5-1.5 3c1.3.5 1.5 1.5 1.5 3s0 2.5 1.5 2.5M11 2.5c1.5 0 1.5 1 1.5 2.5s.2 2.5 1.5 3c-1.3.5-1.5 1.5-1.5 3s0 2.5-1.5 2.5M8 4.5v7M6.3 9.8L8 11.5l1.7-1.7" />
  </Svg>
);
