import {
  AlertTriangle,
  Building2,
  BusFront,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  GitBranch,
  MapPinPlus,
  Minus,
  Moon,
  Move,
  Newspaper,
  Plus,
  Route,
  ShieldCheck,
  Ship,
  Sun,
  Trash2,
  TrainFront,
  TrainTrack,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
  FlaskConical,
} from 'lucide-react';
import type { EmblemId, TransitMode } from '../sim/types';

export {
  AlertTriangle as IconWarning,
  Building2 as IconCity,
  BusFront as IconBus,
  CheckCircle2 as IconCheck,
  ClipboardList as IconContracts,
  Crosshair as IconRecenter,
  FlaskConical as IconResearch,
  GitBranch as IconConcourse,
  MapPinPlus as IconStation,
  Minus as IconMinus,
  Moon as IconMoon,
  Move as IconMove,
  Newspaper as IconGazette,
  Plus as IconPlus,
  Route as IconLines,
  ShieldCheck as IconCompany,
  Ship as IconFerry,
  Sun as IconSun,
  Trash2 as IconTrash,
  TrainFront as IconMetro,
  TrainTrack as IconTram,
  Trophy as IconTrophy,
  Users as IconUsers,
  Volume2 as IconSound,
  VolumeX as IconMute,
  Wrench as IconWrench,
  X as IconClose,
  Zap as IconBolt,
};

export function ModeIcon({ mode, size = 16 }: { mode: TransitMode; size?: number }) {
  if (mode === 'tram') return <TrainTrack size={size} strokeWidth={2.2} />;
  if (mode === 'ferry') return <Ship size={size} strokeWidth={2.2} />;
  if (mode === 'metro') return <TrainFront size={size} strokeWidth={2.2} />;
  return <BusFront size={size} strokeWidth={2.2} />;
}

export function IconEmblem({ id, size = 20 }: { id: EmblemId; size?: number }) {
  const base = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (id === 'diamond') {
    return (
      <svg {...base}>
        <path d="M12 3l9 9-9 9-9-9 9-9z" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    );
  }
  if (id === 'arch') {
    return (
      <svg {...base}>
        <path d="M3 18h18M4 18a8 8 0 0 1 16 0" />
        <path d="M8 18v-5M12 18v-8M16 18v-5" />
      </svg>
    );
  }
  if (id === 'hexagon') {
    return (
      <svg {...base}>
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    );
  }
  return (
    <svg {...base}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 6l2.5 6-2.5 6-2.5-6L12 6z" />
    </svg>
  );
}
