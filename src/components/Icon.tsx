/**
 * One small, consistent icon set (24-unit grid, 1.75 stroke, currentColor). Icons are decorative:
 * every one is aria-hidden, and the control or heading beside it carries the accessible name.
 */
const PATHS = {
  document: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h4',
  upload: 'M12 16V4 M7 9l5-5 5 5 M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3',
  shield: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z M9 12l2 2 4-4',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4l9 16H3z M12 10v4 M12 17.2v.1',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5 M12 7.8v.1',
  x: 'M6 6l12 12 M18 6L6 18',
  history: 'M3.5 12a8.5 8.5 0 1 0 2.5-6 M3.5 4v4h4 M12 8v4.5l3 2',
  copy: 'M9 9h10v12H9z M5 15V3h10',
  download: 'M12 4v12 M7 11l5 5 5-5 M5 20h14',
  building: 'M4 21V5l8-2v18 M12 9h8v12 M4 21h17 M7.5 8h1 M7.5 12h1 M7.5 16h1 M15.5 13h1 M15.5 17h1',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.5 21a7.5 7.5 0 0 1 15 0',
  list: 'M9 6h11 M9 12h11 M9 18h11 M4.5 6h.1 M4.5 12h.1 M4.5 18h.1',
  coins: 'M9 10a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M14.5 4.3A5 5 0 1 1 16 14 M9 13.5v3',
  calendar: 'M4 6h16v15H4z M4 10h16 M8 3v4 M16 3v4',
  tag: 'M3 12V4h8l10 10-8 8z M7.5 8.2v.1',
  details: 'M4 5h16v14H4z M8 9h8 M8 13h8 M8 17h5',
  spark: 'M12 3v4 M12 17v4 M3 12h4 M17 12h4',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ''}`}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
