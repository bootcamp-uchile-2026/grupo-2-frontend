const paths = {
  bookmark: 'M7 4h10v16l-5-3.5L7 20z',
  upload:
    'M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4',
  download:
    'M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M4 15v2a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2',
  save: 'M6 4h9l3 3v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM9 20v-5h6v5M9 4v3h5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  chevron: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01',
  logout: 'M10 4H6v16h4M14 8l4 4-4 4M18 12H9',
  leaf: 'M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7',
  recycle:
    'M8 7l2-3h4l2 3M6.5 11L4 15l2 3.5h4M17.5 11L20 15l-2 3.5h-4M9 4.5L7 8M14 18.5h-4',
  hand: 'M3 14h3l4 3h5a2 2 0 0 0 0-4h-3M6 14v5H3M16 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  star: 'M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5',
  camera: 'M4 8h3l2-2h6l2 2h3v11H4zM12 16.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  eyeOff:
    'M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.5 9 6-.3.8-1.3 2.4-2.9 3.8M6.6 7.6C4.6 9 3.4 11 3 12c.5 1.5 4 6 9 6 1.6 0 3-.4 4.2-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2',
  bag: 'M7 9V8a5 5 0 0 1 10 0v1M5 9h14l1 11H4z',
  eye: 'M3 12c.5-1.5 4-6 9-6s8.5 4.5 9 6c-.5 1.5-4 6-9 6s-8.5-4.5-9-6zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  folder:
    'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
} as const;

export type IconName = keyof typeof paths;

/** Ícono lineal decorativo del portal de productores. */
export function Icon({ name, size = 18, filled = false, }: { name: IconName; size?: number; filled?: boolean; }) {

  return (
    <svg
      className="producer-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name]} />
    </svg>
  );
}
