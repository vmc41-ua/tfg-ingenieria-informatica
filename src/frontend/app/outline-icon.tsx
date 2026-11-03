import type { ReactNode } from "react";

const drawings: Record<string, ReactNode> = {
  gallery: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8" cy="8" r="1.5" /><path d="m3 17 5-5 4 4 4-6 5 7" /></>,
  favorite: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z" />,
  archive: <><rect x="4" y="8" width="16" height="13" rx="2" /><rect x="3" y="3" width="18" height="5" rx="1" /><path d="M9 12h6" /></>,
  gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v9h14v-9M12 8v13" /><path d="M12 8H8a3 3 0 1 1 3-3Zm0 0h4a3 3 0 1 0-3-3Z" /></>,
  trash: <><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></>,
  filters: <><path d="M4 6h7M15 6h5M4 12h2M10 12h10M4 18h10M18 18h2M11 3v6M6 9v6M14 15v6" /></>,
  collection: <><path d="M5 4v16M3 6h2M3 10h2M3 14h2M3 18h2" /><rect x="5" y="3" width="15" height="18" rx="2" /><path d="M9 7h7M9 11h5" /></>,
  profile: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 4v2" /></>,
  account: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></>,
  place: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z" /><circle cx="12" cy="10" r="2" /></>,
  tag: <><path d="M3 3h7l11 11-7 7L3 10Z" /><circle cx="7" cy="7" r="1" /></>,
  crop: <path d="M6 3v15h15M3 6h15v15" />,
  rotateLeft: <><path d="M3 10a9 9 0 1 1 2 9M3 4v6h6" /></>,
  rotateRight: <><path d="M21 10a9 9 0 1 0-2 9M21 4v6h-6" /></>,
  light: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5" /></>,
  effects: <><circle cx="9" cy="9" r="5" /><circle cx="15" cy="9" r="5" /><circle cx="12" cy="15" r="5" /></>,
  edit: <><path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14Z" /></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" /></>,
  expand: <path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6" />,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  back: <path d="m14 5-7 7 7 7M7 12h14" />,
  next: <path d="m9 5 7 7-7 7" />,
  previous: <path d="m15 5-7 7 7 7" />,
  audio: <><path d="M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
};

export default function OutlineIcon({ name, className = "" }: { name: keyof typeof drawings; className?: string }) {
  return <svg className={`outline-icon ${className}`} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{drawings[name]}</svg>;
}
