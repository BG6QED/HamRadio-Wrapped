import type { ReactNode } from 'react';

const P = {
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  prev: (
    <>
      <path d="M6 5.5v13" />
      <path d="M18 6.2v11.6L9.2 12z" fill="currentColor" stroke="none" />
    </>
  ),
  next: (
    <>
      <path d="M18 5.5v13" />
      <path d="M6 6.2v11.6L14.8 12z" fill="currentColor" stroke="none" />
    </>
  ),
  replay: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4" />
      <path d="M4.5 4.8v3.7h3.7" />
    </>
  ),
  download: (
    <>
      <path d="M12 4.5v10.2" />
      <path d="M7.6 10.4 12 14.8l4.4-4.4" />
      <path d="M5 19.5h14" />
    </>
  ),
  share: (
    <>
      <path d="M12 15.5V4.8" />
      <path d="M7.8 8.8 12 4.6l4.2 4.2" />
      <path d="M5 13.5v5.2h14v-5.2" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="10.5" height="11" rx="2.2" />
      <path d="M5 15.5V6.7A2.2 2.2 0 0 1 7.2 4.5h8.3" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M3.8 12h16.4" />
      <path d="M12 3.8c2.4 2.2 3.6 4.9 3.6 8.2s-1.2 6-3.6 8.2c-2.4-2.2-3.6-4.9-3.6-8.2s1.2-6 3.6-8.2z" />
    </>
  ),
  expand: (
    <>
      <path d="M4.5 9.2V4.8h4.4" />
      <path d="M19.5 9.2V4.8h-4.4" />
      <path d="M4.5 14.8v4.4h4.4" />
      <path d="M19.5 14.8v4.4h-4.4" />
    </>
  ),
  shrink: (
    <>
      <path d="M9.2 4.5v4.7H4.5" />
      <path d="M14.8 4.5v4.7h4.7" />
      <path d="M9.2 19.5v-4.7H4.5" />
      <path d="M14.8 19.5v-4.7h4.7" />
    </>
  ),
  image: (
    <>
      <rect x="3.8" y="5" width="16.4" height="14" rx="2.4" />
      <circle cx="8.8" cy="9.8" r="1.5" />
      <path d="m4.5 17 4.6-4.2 3.2 2.8 2.5-2.2 4.7 4" />
    </>
  ),
  film: (
    <>
      <rect x="3.8" y="5" width="16.4" height="14" rx="2.4" />
      <path d="M8 5v14M16 5v14M3.8 9.7h4.2M3.8 14.3h4.2M16 9.7h4.2M16 14.3h4.2" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: (
    <>
      <path d="M4.8 7h14.4" />
      <path d="M9.5 7V4.8h5V7" />
      <path d="m6.6 7 .8 12.2h9.2L17.4 7" />
      <path d="M10.2 10.5v5.4M13.8 10.5v5.4" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M4.5 12h14.5" />
      <path d="m13.2 6.2 6 5.8-6 5.8" />
    </>
  ),
  arrowLeft: (
    <>
      <path d="M19.5 12H5" />
      <path d="m10.8 6.2-6 5.8 6 5.8" />
    </>
  ),
  check: <path d="m5 12.6 4.4 4.4L19 7.4" />,
  upload: (
    <>
      <path d="M12 15.5V5.4" />
      <path d="M7.8 9.4 12 5.2l4.2 4.2" />
      <path d="M5 19.2h14" />
    </>
  ),
  link: (
    <>
      <path d="M10.2 13.8a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
      <path d="M13.8 10.2a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.2-1.2" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5c.7 4.7 2.3 6.4 7 7-4.7.6-6.3 2.3-7 7-.7-4.7-2.3-6.4-7-7 4.7-.6 6.3-2.3 7-7z" />
      <path d="M18.5 15.5c.3 1.8 1 2.5 2.8 2.8-1.8.3-2.5 1-2.8 2.8-.3-1.8-1-2.5-2.8-2.8 1.8-.3 2.5-1 2.8-2.8z" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.8 5 6.4v5.4c0 4.1 2.7 7 7 8.4 4.3-1.4 7-4.3 7-8.4V6.4z" />
      <path d="m8.8 11.8 2.3 2.3 4.2-4.4" />
    </>
  ),
  chevronDown: <path d="m6.5 9.2 5.5 5.4 5.5-5.4" />,
  chevronLeft: <path d="m14.8 6.5-5.5 5.5 5.5 5.5" />,
  chevronRight: <path d="m9.2 6.5 5.5 5.5-5.5 5.5" />,
  external: (
    <>
      <path d="M13.5 5h5.5v5.5" />
      <path d="M18.5 5.5 11 13" />
      <path d="M10 6.5H6.8a2 2 0 0 0-2 2v8.7a2 2 0 0 0 2 2h8.7a2 2 0 0 0 2-2V14" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 7.2V12l3.3 2" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h7.2" />
      <path d="M16.8 7H20" />
      <circle cx="14" cy="7" r="2.6" />
      <path d="M4 17h3.2" />
      <path d="M12.8 17H20" />
      <circle cx="10" cy="17" r="2.6" />
    </>
  ),
  eye: (
    <>
      <path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M4 4.5 20 19.5" />
      <path d="M9.9 6.2A9.6 9.6 0 0 1 12 5.8c5.8 0 9.2 6.2 9.2 6.2a16 16 0 0 1-2.7 3.5M6.3 7.7A16 16 0 0 0 2.8 12S6.2 18.2 12 18.2a9 9 0 0 0 3.7-.8" />
      <path d="M10.2 10.3a2.6 2.6 0 0 0 3.5 3.5" />
    </>
  ),
  layers: (
    <>
      <path d="m12 4 8.5 4.4L12 12.8 3.5 8.4z" />
      <path d="m4 12.4 8 4.2 8-4.2" />
      <path d="m4 16.2 8 4.2 8-4.2" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof P;

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {P[name]}
    </svg>
  );
}
