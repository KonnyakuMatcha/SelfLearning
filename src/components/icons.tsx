import React from 'react';

type IconProps = React.SVGProps<SVGSVGElement>;

const Base: React.FC<IconProps & { children: React.ReactNode }> = ({
  children,
  className = 'w-4 h-4',
  ...rest
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...rest}
  >
    {children}
  </svg>
);

export const Play: React.FC<IconProps> = (p) => (
  <Base {...p}><polygon points="6 3 20 12 6 21 6 3" /></Base>
);
export const Pause: React.FC<IconProps> = (p) => (
  <Base {...p}><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></Base>
);
export const SkipBack: React.FC<IconProps> = (p) => (
  <Base {...p}><polygon points="19 20 9 12 19 4 19 20" /><line x1="5" y1="19" x2="5" y2="5" /></Base>
);
export const SkipForward: React.FC<IconProps> = (p) => (
  <Base {...p}><polygon points="5 4 15 12 5 20 5 4" /><line x1="19" y1="5" x2="19" y2="19" /></Base>
);
export const RotateCcw: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></Base>
);
export const Cpu: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <rect x="9" y="9" width="6" height="6" />
    <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
  </Base>
);
export const Sparkles: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
  </Base>
);
export const Code2: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="m18 16 4-4-4-4" /><path d="m6 8-4 4 4 4" /><path d="m14.5 4-5 16" /></Base>
);
export const Copy: React.FC<IconProps> = (p) => (
  <Base {...p}><rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></Base>
);
export const Check: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M20 6 9 17l-5-5" /></Base>
);
export const Terminal: React.FC<IconProps> = (p) => (
  <Base {...p}><polyline points="4 17 10 11 4 5" /><line x1="12" x2="20" y1="19" y2="19" /></Base>
);
export const Trophy: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </Base>
);
export const CheckCircle2: React.FC<IconProps> = (p) => (
  <Base {...p}><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></Base>
);
export const XCircle: React.FC<IconProps> = (p) => (
  <Base {...p}><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></Base>
);
export const Compass: React.FC<IconProps> = (p) => (
  <Base {...p}><circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" /></Base>
);
export const GitFork: React.FC<IconProps> = (p) => (
  <Base {...p}><circle cx="12" cy="18" r="3" /><circle cx="6" cy="6" r="3" /><circle cx="18" cy="6" r="3" /><path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9" /><path d="M12 12v3" /></Base>
);
export const Plus: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M5 12h14" /><path d="M12 5v14" /></Base>
);
export const Trash2: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></Base>
);
export const Edit3: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></Base>
);
export const GitBranch: React.FC<IconProps> = (p) => (
  <Base {...p}><line x1="6" x2="6" y1="3" y2="15" /><circle cx="18" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M18 9a9 9 0 0 1-9 9" /></Base>
);
export const Zap: React.FC<IconProps> = (p) => (
  <Base {...p}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></Base>
);
export const FastForward: React.FC<IconProps> = (p) => (
  <Base {...p}><polygon points="13 19 22 12 13 5 13 19" /><polygon points="2 19 11 12 2 5 2 19" /></Base>
);
export const Layers: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" /><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" /><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" /></Base>
);
export const Server: React.FC<IconProps> = (p) => (
  <Base {...p}><rect width="20" height="8" x="2" y="2" rx="2" /><rect width="20" height="8" x="2" y="14" rx="2" /><line x1="6" x2="6.01" y1="6" y2="6" /><line x1="6" x2="6.01" y1="18" y2="18" /></Base>
);
export const Laptop: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16" /></Base>
);
export const Network: React.FC<IconProps> = (p) => (
  <Base {...p}><rect x="16" y="16" width="6" height="6" rx="1" /><rect x="2" y="16" width="6" height="6" rx="1" /><rect x="9" y="2" width="6" height="6" rx="1" /><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" /><path d="M12 12V8" /></Base>
);
export const ArrowRight: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></Base>
);
export const BookOpen: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></Base>
);
export const ChevronRight: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="m9 18 6-6-6-6" /></Base>
);
export const ChevronLeft: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="m15 18-6-6 6-6" /></Base>
);
export const Flame: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></Base>
);
export const Lightbulb: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" /><path d="M9 18h6" /><path d="M10 22h4" /></Base>
);
export const ExternalLink: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></Base>
);
export const Menu: React.FC<IconProps> = (p) => (
  <Base {...p}><line x1="4" x2="20" y1="12" y2="12" /><line x1="4" x2="20" y1="6" y2="6" /><line x1="4" x2="20" y1="18" y2="18" /></Base>
);
export const X: React.FC<IconProps> = (p) => (
  <Base {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Base>
);
export const Clock: React.FC<IconProps> = (p) => (
  <Base {...p}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></Base>
);
