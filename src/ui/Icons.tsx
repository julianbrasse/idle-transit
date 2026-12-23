import {
  AlertTriangle,
  Anchor,
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  BarChart3,
  BookOpen,
  Building2,
  BusFront,
  CableCar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  Compass,
  Crosshair,
  Crown,
  Download,
  FastForward,
  Flame,
  FlaskConical,
  GitBranch,
  Globe,
  HelpCircle,
  Landmark,
  Lock,
  Magnet,
  Map as MapIcon,
  MapPinPlus,
  Minus,
  Moon,
  Move,
  Navigation,
  Newspaper,
  Pencil,
  PencilRuler,
  Plane,
  Plus,
  Repeat,
  RotateCcw,
  Route,
  Settings,
  ShieldCheck,
  Ship,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Sun,
  TrainFront,
  TramFront,
  Trash2,
  TrendingUp,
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
  Anchor as IconAnchor,
  ArrowDown as IconDown,
  ArrowRightLeft as IconTransfer,
  ArrowUp as IconUp,
  BarChart3 as IconAnalytics,
  BookOpen as IconBook,
  Building2 as IconCity,
  BusFront as IconBus,
  CableCar as IconCable,
  CheckCircle2 as IconCheck,
  ChevronDown as IconChevronDown,
  ChevronRight as IconChevronRight,
  ChevronUp as IconChevronUp,
  ClipboardList as IconContracts,
  Clock as IconClock,
  Crosshair as IconRecenter,
  Download as IconDownload,
  FastForward as IconElevated,
  Flame as IconHeatmap,
  FlaskConical as IconResearch,
  GitBranch as IconConcourse,
  Globe as IconGlobe,
  HelpCircle as IconHelp,
  Landmark as IconLandmark,
  Lock as IconLock,
  Magnet as IconMagnet,
  MapIcon as IconMiniMap,
  MapPinPlus as IconStation,
  Minus as IconMinus,
  Moon as IconMoon,
  Move as IconMove,
  Newspaper as IconGazette,
  Pencil as IconRename,
  PencilRuler as IconEditRoute,
  Plane as IconPlane,
  Plus as IconPlus,
  Repeat as IconLoop,
  RotateCcw as IconReset,
  Route as IconLines,
  Settings as IconSettings,
  ShieldCheck as IconCompany,
  Ship as IconFerry,
  SlidersHorizontal as IconSliders,
  Smile as IconHappiness,
  Sparkles as IconPrestige,
  Sun as IconSun,
  TrainFront as IconMetro,
  TramFront as IconTram,
  Trash2 as IconTrash,
  TrendingUp as IconTrending,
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
  if (mode === 'elevated') return <FastForward size={size} strokeWidth={2.2} />;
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
