import type { CityId } from '../sim/types';

interface CityMiniMapProps {
  cityId: CityId;
  className?: string;
  preserveAspectRatio?: string;
}

export function CityMiniMap({
  cityId,
  className = 'city-mini-map',
  preserveAspectRatio = 'xMidYMid slice',
}: CityMiniMapProps) {
  if (cityId === 'vespera-bay') {
    return (
      <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
        <rect width="240" height="120" fill="#060D17" />
        <path d="M0 0 H116 C126 24 114 48 122 68 C118 82 95 85 78 96 C55 108 26 112 0 120 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <path d="M104 86 C120 78 144 82 149 94 C149 108 130 115 110 110 C98 104 97 92 104 86 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <path d="M158 0 H240 V120 H188 C176 102 162 82 164 62 C156 42 162 20 158 0 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <line x1="118" y1="38" x2="160" y2="38" stroke="#577CA8" strokeWidth="3.5" />
        <line x1="106" y1="74" x2="115" y2="86" stroke="#577CA8" strokeWidth="3" />
        <line x1="147" y1="95" x2="173" y2="90" stroke="#577CA8" strokeWidth="3" />
        <circle cx="129" cy="18" r="2.2" fill="#10B981" />
        <circle cx="133" cy="64" r="2.2" fill="#EF4444" />
        <path d="M49 78 L86 55 L86 24" fill="none" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="86" cy="55" r="5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2.5" />
        <circle cx="49" cy="78" r="3.5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2" />
        <circle cx="86" cy="24" r="3.5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2" />
      </svg>
    );
  }
  if (cityId === 'montclair-basin') {
    // Swiss Alpine Horseshoe Glacial Lake opening east + Chapel Islet
    return (
      <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
        <rect width="240" height="120" fill="#08192A" />
        {/* Glacial lake shimmer */}
        <ellipse cx="188" cy="61" rx="76" ry="30" fill="#0F3352" opacity="0.7" />
        {/* C-shaped Alpine Mainland */}
        <path
          d="M0 0 H240 V38 L188 35 C140 34 102 38 82 52 C74 58 74 66 84 74 C106 84 148 85 194 86 L240 87 V120 H0 Z"
          fill="#1B2836"
          stroke="#54738C"
          strokeWidth="1.5"
        />
        {/* Contour ridges */}
        <path d="M6 12 H78 C84 22 44 26 8 28 Z" fill="#25384B" stroke="#4C6E8A" strokeWidth="0.9" opacity="0.8" />
        <path d="M160 8 H234 V22 C196 24 166 18 160 8 Z" fill="#25384B" stroke="#4C6E8A" strokeWidth="0.9" opacity="0.8" />
        {/* Chapel Islet */}
        <path d="M150 57 C158 51 180 51 189 58 C191 65 182 72 166 72 C154 71 148 64 150 57 Z" fill="#1B2836" stroke="#54738C" strokeWidth="1.5" />
        {/* Lake bridges */}
        <line x1="114" y1="39" x2="114" y2="82" stroke="#86AECF" strokeWidth="2.8" />
        <line x1="170" y1="34" x2="170" y2="54" stroke="#86AECF" strokeWidth="2.8" />
        <line x1="170" y1="71" x2="170" y2="86" stroke="#86AECF" strokeWidth="2.8" />
        <line x1="208" y1="34" x2="208" y2="87" stroke="#86AECF" strokeWidth="2.8" />
        {/* Cable ridge + main line */}
        <path d="M56 16 L170 16" fill="none" stroke="#C084FC" strokeWidth="2.2" strokeDasharray="4 3" />
        <path d="M114 25 L114 60 L56 60 L114 96" fill="none" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="56" cy="60" r="5" fill="#0A141F" stroke="#38BDF8" strokeWidth="2.5" />
        <circle cx="114" cy="25" r="3" fill="#0A141F" stroke="#38BDF8" strokeWidth="2" />
        <circle cx="114" cy="96" r="3" fill="#0A141F" stroke="#38BDF8" strokeWidth="2" />
        <circle cx="170" cy="62" r="2.8" fill="#0A141F" stroke="#38BDF8" strokeWidth="1.8" />
      </svg>
    );
  }
  // Aurelia Crossing — Warm Venetian Diagonal S-Curve + Twin Islands
  return (
    <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
      <rect width="240" height="120" fill="#071A21" />
      {/* Lagoon shallow bands */}
      <path d="M36 0 C54 34 86 48 134 62 C180 76 212 96 240 112" fill="none" stroke="#0E3B42" strokeWidth="36" />
      {/* NE Mainland */}
      <path d="M46 0 H240 V98 C206 82 178 62 152 46 C126 36 94 32 70 22 C56 14 50 6 46 0 Z" fill="#2A211D" stroke="#6F5847" strokeWidth="1.5" />
      {/* SW Mainland */}
      <path d="M0 0 H14 C22 26 38 48 58 66 C80 82 114 90 158 96 C192 100 220 110 236 120 H0 Z" fill="#2A211D" stroke="#6F5847" strokeWidth="1.5" />
      {/* Historic Old Island */}
      <path d="M68 48 C82 37 110 38 124 50 C123 64 108 70 92 69 C76 66 66 57 68 48 Z" fill="#322621" stroke="#8C6E57" strokeWidth="1.5" />
      {/* Diamond Delta Island */}
      <path d="M142 66 C158 56 180 58 189 72 C186 85 166 89 148 83 C138 78 137 70 142 66 Z" fill="#322621" stroke="#8C6E57" strokeWidth="1.5" />
      {/* 7 bridges */}
      <line x1="79" y1="26" x2="94" y2="41" stroke="#A6886D" strokeWidth="2.5" />
      <line x1="46" y1="53" x2="70" y2="53" stroke="#A6886D" strokeWidth="2.5" />
      <line x1="94" y1="67" x2="94" y2="85" stroke="#A6886D" strokeWidth="2.5" />
      <line x1="119" y1="60" x2="144" y2="67" stroke="#A6886D" strokeWidth="2.5" />
      <line x1="166" y1="50" x2="166" y2="62" stroke="#A6886D" strokeWidth="2.5" />
      <line x1="166" y1="82" x2="166" y2="95" stroke="#A6886D" strokeWidth="2.5" />
      <line x1="208" y1="68" x2="208" y2="104" stroke="#A6886D" strokeWidth="2.5" />
      {/* Amber route across twin islands */}
      <path d="M122 22 L94 53 L46 70 L166 71" fill="none" stroke="#F59E0B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="94" cy="53" r="5" fill="#140F0D" stroke="#FBBF24" strokeWidth="2.5" />
      <circle cx="122" cy="22" r="3" fill="#140F0D" stroke="#F59E0B" strokeWidth="2" />
      <circle cx="166" cy="71" r="3" fill="#140F0D" stroke="#F59E0B" strokeWidth="2" />
    </svg>
  );
}
