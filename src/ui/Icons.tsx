import type { EmblemId } from '../sim/types';

interface IconProps {
  size?: number;
  className?: string;
}

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true,
});

export function IconBus({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="4" y="4" width="16" height="14" rx="3" />
      <path d="M4 11h16" />
      <circle cx="8" cy="15" r="1" />
      <circle cx="16" cy="15" r="1" />
      <path d="M7 18v2M17 18v2" />
    </svg>
  );
}

export function IconTram({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 2v3M8 2h8" />
      <rect x="5" y="5" width="14" height="13" rx="3" />
      <path d="M5 11h14M9 18l-2 4M15 18l2 4" />
      <circle cx="9" cy="14.5" r="1" />
      <circle cx="15" cy="14.5" r="1" />
    </svg>
  );
}

export function IconStation({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}

export function IconHub({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M6.3 6.3l3 3M17.7 17.7l-3-3M17.7 6.3l-3 3M6.3 17.7l3-3" />
    </svg>
  );
}

export function IconFleet({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 7h12a3 3 0 0 1 3 3v6H4V7z" />
      <path d="M4 12h15M8 16v2M15 16v2" />
      <path d="M2 10h2" />
    </svg>
  );
}

export function IconConcourse({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3 10l9-6 9 6" />
      <path d="M5 10v9M19 10v9M3 19h18" />
      <circle cx="10" cy="13.5" r="1.2" />
      <circle cx="14" cy="13.5" r="1.2" />
    </svg>
  );
}

export function IconBolt({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" />
    </svg>
  );
}

export function IconPlus({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconMinus({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function IconGazette({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 5h13a1 1 0 0 1 1 1v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5z" />
      <path d="M18 9h2v9a2 2 0 0 1-2 2" />
      <path d="M8 9h6M8 13h6M8 16h4" />
    </svg>
  );
}

export function IconCity({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3 20h18M5 20V8l5-3v15M10 20V11l4-2v11M14 20V6l5 2v12" />
    </svg>
  );
}

export function IconUsers({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19a6 6 0 0 1 12 0" />
      <circle cx="17" cy="9" r="2.2" />
      <path d="M16 14.5a4.8 4.8 0 0 1 5 4.5" />
    </svg>
  );
}

export function IconCompany({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3l7 4v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V7l7-4z" />
      <path d="M9.5 12l2 2 3.5-4" />
    </svg>
  );
}

export function IconSound({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.8a9 9 0 0 1 0 12.4" />
    </svg>
  );
}

export function IconMute({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M22 9l-6 6M16 9l6 6" />
    </svg>
  );
}

export function IconWarning({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3L2.5 20h19L12 3z" />
      <path d="M12 9v5M12 17h.01" />
    </svg>
  );
}

export function IconWrench({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.3 2.3-2-2 1.3-3.3z" />
    </svg>
  );
}

export function IconClose({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function IconRecenter({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  );
}

export function IconTrophy({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4z" />
      <path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3" />
      <path d="M12 13v4M9 20h6M10 17h4" />
    </svg>
  );
}

export function IconEmblem({ id, size = 20 }: { id: EmblemId; size?: number }) {
  if (id === 'diamond') {
    return (
      <svg {...base(size)}>
        <path d="M12 3l9 9-9 9-9-9 9-9z" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    );
  }
  if (id === 'arch') {
    return (
      <svg {...base(size)}>
        <path d="M3 18h18M4 18a8 8 0 0 1 16 0" />
        <path d="M8 18v-5M12 18v-8M16 18v-5" />
      </svg>
    );
  }
  if (id === 'hexagon') {
    return (
      <svg {...base(size)}>
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    );
  }
  return (
    <svg {...base(size)}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 6l2.5 6-2.5 6-2.5-6L12 6z" />
    </svg>
  );
}
