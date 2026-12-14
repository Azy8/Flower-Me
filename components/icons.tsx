import type { SVGProps } from "react";

// Stroke icons from the design. Decorative by default (aria-hidden); label the parent control instead.
const paths = {
  leaf: "M5 19C5 10 10 5 20 4c0 10-5 15-15 15zM5 19l8-8",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z",
  chat: "M4 5h16v11H9l-5 4z",
  back: "M15 5l-7 7 7 7",
  chevron: "M9 5l7 7-7 7",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5",
  plus: "M12 5v14M5 12h14",
  store: "M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  check: "M5 12l5 5 9-10",
  close: "M6 6l12 12M18 6L6 18",
  image: "M4 5h16v14H4zM4 15l5-5 5 5M14 13l2-2 4 4M15 9h.01",
  lock: "M5 11h14v10H5zM8 11V8a4 4 0 018 0v3",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  palette: "M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2.2-.5-1.3.3-2.3 1.7-2.3H18a3 3 0 003-3c0-5-4-10.5-9-10.5zM7.5 11h.01M10 7h.01M15 7h.01",
  link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  box: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8",
  tag: "M3 12V4h8l10 10-8 8zM7.5 8.5h.01",
  tiktok: "M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.6 2.6 2.4 4.4 5 4.8",
  music: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  play: "M7 4l13 8-13 8z",
  pause: "M7 4h3v16H7zM14 4h3v16h-3z",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  printer: "M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  pin: "M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12zM12 6.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  mail: "M3 6h18v12H3zM3 6l9 7 9-7",
  cart: "M3 4h2l2.4 11h10.8L21 7H6.2M10 20h.01M17 20h.01",
  calendar: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      <path d={paths[name]} />
    </svg>
  );
}
