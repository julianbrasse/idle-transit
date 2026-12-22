import {
  AlertTriangle,
  Anchor,
  ArrowDown,
  ArrowUp,
  Building2,
  BusFront,
  CheckCircle2,
  ClipboardList,
  Compass,
  Crosshair,
  Crown,
  Flame,
  FlaskConical,
  GitBranch,
  MapPinPlus,
  Minus,
  Moon,
  Move,
  Navigation,
  Newspaper,
  PencilRuler,
  Plus,
  RotateCcw,
  Route,
  ShieldCheck,
  Ship,
  Sun,
  TrainFront,
  TramFront,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { EmblemId, TransitMode } from '../sim/types';

export {
  AlertTriangle as IconWarning,
  ArrowDown as IconDown,
  ArrowUp as IconUp,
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
  PencilRuler as IconEditRoute,
  Plus as IconPlus,
  RotateCcw as IconReset,
  Route as IconLines,
  ShieldCheck as IconCompany,
  Ship as IconFerry,
  Sun as IconSun,
  TrainFront as IconMetro,
  TramFront as IconTram,
  Trash2 as IconTrash,
  Trophy as IconTrophy,
  Users as IconUsers,
  Volume2 as IconSound,
  VolumeX as IconMute,
  Wrench as IconWrench,
  X as IconClose,
  Zap as IconBolt,
};

export function ModeIcon({ mode, size = 16 }: { mode: TransitMode; size?: number }) {
  if (mode === 'tram') return <TramFront size={size} strokeWidth={2.2} />;
  if (mode === 'ferry') return <Ship size={size} strokeWidth={2.2} />;
  if (mode === 'metro') return <TrainFront size={size} strokeWidth={2.2} />;
  return <BusFront size={size} strokeWidth={2.2} />;
}

export function IconEmblem({ id, size = 20 }: { id: EmblemId; size?: number }) {
  switch (id) {
    case 'tram':
      return <TramFront size={size} strokeWidth={2.2} />;
    case 'anchor':
      return <Anchor size={size} strokeWidth={2.2} />;
    case 'crown':
      return <Crown size={size} strokeWidth={2.2} />;
    case 'flame':
      return <Flame size={size} strokeWidth={2.2} />;
    case 'navigation':
      return <Navigation size={size} strokeWidth={2.2} />;
    case 'compass':
    default:
      return <Compass size={size} strokeWidth={2.2} />;
  }
}
