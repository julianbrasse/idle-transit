import {
  AlertTriangle,
  Anchor,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Building2,
  BusFront,
  CableCar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Compass,
  Crosshair,
  Crown,
  Download,
  FastForward,
  Flame,
  FlaskConical,
  Gauge,
  GitBranch,
  Map as MapIcon,
  MapPinPlus,
  Minus,
  Moon,
  Move,
  Navigation,
  Newspaper,
  Pencil,
  PencilRuler,
  Plus,
  Repeat,
  RotateCcw,
  Route,
  ShieldCheck,
  Ship,
  Sparkles,
  Sun,
  TrainFront,
  TrainTrack,
  TramFront,
  Trash2,
  Trophy,
  Upload,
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
  BarChart3 as IconAnalytics,
  Building2 as IconCity,
  BusFront as IconBus,
  CableCar as IconCable,
  CheckCircle2 as IconCheck,
  ChevronRight as IconChevronRight,
  ClipboardList as IconContracts,
  Clock as IconClock,
  Crosshair as IconRecenter,
  Download as IconDownload,
  FastForward as IconMaglev,
  Flame as IconHeatmap,
  FlaskConical as IconResearch,
  Gauge as IconHsr,
  GitBranch as IconConcourse,
  MapIcon as IconMiniMap,
  MapPinPlus as IconStation,
  Minus as IconMinus,
  Moon as IconMoon,
  Move as IconMove,
  Newspaper as IconGazette,
  Pencil as IconRename,
  PencilRuler as IconEditRoute,
  Plus as IconPlus,
  Repeat as IconLoop,
  RotateCcw as IconReset,
  Route as IconLines,
  ShieldCheck as IconCompany,
  Ship as IconFerry,
  Sparkles as IconPrestige,
  Sun as IconSun,
  TrainFront as IconMetro,
  TrainTrack as IconRail,
  TramFront as IconTram,
  Trash2 as IconTrash,
  Trophy as IconTrophy,
  Upload as IconUpload,
  Users as IconUsers,
  Volume2 as IconSound,
  VolumeX as IconMute,
  Wrench as IconWrench,
  X as IconClose,
  Zap as IconBolt,
};

export function ModeIcon({ mode, size = 16 }: { mode: TransitMode; size?: number }) {
  if (mode === 'tram') return <TramFront size={size} strokeWidth={2.2} />;
  if (mode === 'cable') return <CableCar size={size} strokeWidth={2.2} />;
  if (mode === 'ferry') return <Ship size={size} strokeWidth={2.2} />;
  if (mode === 'metro') return <TrainFront size={size} strokeWidth={2.2} />;
  if (mode === 'rail') return <TrainTrack size={size} strokeWidth={2.2} />;
  if (mode === 'hsr') return <Gauge size={size} strokeWidth={2.2} />;
  if (mode === 'maglev') return <FastForward size={size} strokeWidth={2.2} />;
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
