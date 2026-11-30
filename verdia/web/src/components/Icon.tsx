import type { CSSProperties, ReactNode } from "react";

// Hand-drawn 24px stroke icons (original set, no external assets).
const P: Record<string, ReactNode> = {
  today: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="4" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
      <path d="m9 15 2 2 4-4.5" />
    </>
  ),
  garden: (
    <>
      <path d="M12 21v-8" />
      <path d="M12 13c0-4.5 3-7 7.5-7 0 4.5-3 7-7.5 7Z" />
      <path d="M12 16c0-3.4-2.3-5.5-6-5.5 0 3.5 2.3 5.5 6 5.5Z" />
    </>
  ),
  scan: (
    <>
      <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  chat: (
    <>
      <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
      <path d="M8 10h8M8 13h5" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c.9-3.6 3.9-5.5 7.5-5.5s6.6 1.9 7.5 5.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  back: <path d="m15 5-7 7 7 7" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  down: <path d="m5 9 7 7 7-7" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <circle cx="19" cy="12" r="1.2" fill="currentColor" />
    </>
  ),
  edit: <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" />,
  trash: <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6" />,
  camera: (
    <>
      <path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.6" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="9" cy="10" r="1.7" />
      <path d="m4 17 5-4.5 3.5 3 3-2.5 4.5 4" />
    </>
  ),
  bell: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2ZM10 21h4" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.6 2.4 3.6 5.2 3.6 8.5s-1 6.1-3.6 8.5c-2.6-2.4-3.6-5.2-3.6-8.5S9.4 5.9 12 3.5Z" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4 2.8 19.5h18.4L12 4Z" />
      <path d="M12 10v4.5M12 17.2v.1" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8v.1" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.400 12 20 12 20Z" />,
  book: (
    <>
      <path d="M5 4.5h10.5a2.5 2.5 0 0 1 2.5 2.5v13H7.500A2.500 2.500 0 0 1 5 17.500V4.500Z" />
      <path d="M5 17.500A2.500 2.500 0 0 1 7.500 15H18" />
    </>
  ),
  star: <path d="m12 3.800 2.400 5 5.400.7-4 3.800 1 5.400-4.800-2.700-4.800 2.700 1-5.400-4-3.800 5.400-.7 2.400-5Z" />,
  crown: <path d="M4 18.500 3 8l5 4 4-6.500 4 6.500 5-4-1 10.500H4ZM5 21h14" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800" />
    </>
  ),
  flame: <path d="M12 21c-3.900 0-6.500-2.600-6.500-6 0-3 2-4.700 3.300-6.800.8 1.500 1.400 2 2.200 2.400C11 7.500 12.500 5 14 3.500c.4 2.800 4.500 5 4.500 11.500 0 3.400-2.600 6-6.500 6Z" />,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4.500 15v3.500a1.500 1.500 0 0 0 1.500 1.500h12a1.500 1.500 0 0 0 1.500-1.500V15" />,
  download: <path d="M12 4v12M7 11l5 5 5-5M4.500 19.500h15" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M5.300 18.700l1.800-1.800M16.900 7.100l1.800-1.800" />
    </>
  ),
  cloud: <path d="M7 18.500a4 4 0 0 1-.6-7.950A5.500 5.500 0 0 1 17 9.500a4.500 4.500 0 0 1 .5 9H7Z" />,
  rain: (
    <>
      <path d="M7 15a4 4 0 0 1-.6-7.950A5.500 5.500 0 0 1 17 6a4.500 4.500 0 0 1 .5 9H7Z" />
      <path d="M8.500 18.500 7.500 21M12.500 18.500l-1 2.500M16.500 18.500l-1 2.500" />
    </>
  ),
  snow: (
    <>
      <path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9" />
    </>
  ),
  storm: (
    <>
      <path d="M7 14.500a4 4 0 0 1-.6-7.950A5.500 5.500 0 0 1 17 5.500a4.500 4.500 0 0 1 .5 9H7Z" />
      <path d="m12.500 13-2.500 4h3.500l-2 4" />
    </>
  ),
  fog: <path d="M4 9h16M6 13h12M4 17h16" />,
  drop: <path d="M12 3.500s6 6.200 6 10.500a6 6 0 0 1-12 0c0-4.300 6-10.500 6-10.500Z" />,
  fertilize: (
    <>
      <path d="M8 4h8l1.500 4H6.500L8 4Z" />
      <path d="M6.500 8h11l-1 12.500h-9L6.500 8ZM10 13h4M12 11v4" />
    </>
  ),
  mist: (
    <>
      <path d="M5 11h5.500V8.500H8L5 11Z" />
      <path d="M13 8.500h4M13 11.500h6M13 14.500h4M7.500 15v.1M10 17.500v.1M5.500 17.500v.1" />
    </>
  ),
  prune: (
    <>
      <circle cx="6.500" cy="6.500" r="2.800" />
      <circle cx="6.500" cy="17.500" r="2.800" />
      <path d="M8.800 8.200 20 18M8.800 15.800 20 6" />
    </>
  ),
  rotate: <path d="M20 12a8 8 0 1 1-2.500-5.800M20 4v4.500h-4.500" />,
  repot: (
    <>
      <path d="M5 10h14l-1.500 9.500h-11L5 10Z" />
      <path d="M4 10h16M12 10V6c0-1.500 1-2.500 3-2.500" />
    </>
  ),
  treatment: (
    <>
      <rect x="3.500" y="9" width="17" height="6" rx="3" transform="rotate(-35 12 12)" />
      <path d="m9.500 9.500 5 5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  skip: <path d="m6 5 8 7-8 7V5ZM18 5v14" />,
  paw: (
    <>
      <circle cx="7" cy="10" r="1.700" />
      <circle cx="11" cy="6.500" r="1.700" />
      <circle cx="16" cy="7" r="1.700" />
      <circle cx="19" cy="11.500" r="1.700" />
      <path d="M12.500 12c-3 0-5.500 3.500-4.500 6 .8 2 3 1.500 4.500 1.500s3.700.500 4.500-1.500c1-2.500-1.500-6-4.500-6Z" />
    </>
  ),
  sparkle: <path d="M12 3c.6 4.200 1.800 5.400 6 6-4.200.6-5.400 1.800-6 6-.6-4.200-1.800-5.400-6-6 4.200-.6 5.400-1.800 6-6ZM18.500 15.500c.3 2 .9 2.700 3 3-2.100.3-2.700 1-3 3-.3-2-.9-2.700-3-3 2.100-.3 2.700-1 3-3Z" />,
  lock: (
    <>
      <rect x="5" y="10.500" width="14" height="10" rx="3" />
      <path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" />
    </>
  ),
  list: <path d="M8.500 6.500H20M8.500 12H20M8.500 17.500H20M4 6.500h.1M4 12h.1M4 17.500h.1" />,
  flask: <path d="M9.500 3.500h5M10.500 3.500v6L5 19a1.500 1.500 0 0 0 1.300 2.200h11.400A1.500 1.500 0 0 0 19 19l-5.500-9.500v-6" />,
  home: <path d="m3.500 11 8.500-7 8.500 7M6 9.500V20h12V9.500" />,
};

export type IconName = keyof typeof P;

export function Icon({
  name,
  size = 24,
  className,
  style,
  strokeWidth = 1.9,
}: {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
}) {
  return (
    <svg
      className={"icon" + (className ? " " + className : "")}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={style}
    >
      {P[name]}
    </svg>
  );
}
