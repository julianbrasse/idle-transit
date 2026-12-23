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
    // 3600x2600 Coastal Estuary + Harbor Island + SE Airport Peninsula
    return (
      <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
        <rect width="240" height="120" fill="#060D17" />
        {/* West Peninsula */}
        <path d="M0 0 H108 C113 24 105 46 110 66 C103 82 78 96 42 110 L0 120 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.4" />
        {/* East Highlands */}
        <path d="M135 0 H240 V82 L190 74 C166 68 144 60 135 42 C131 24 137 12 135 0 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.4" />
        {/* Harbor Island */}
        <path d="M88 78 C102 69 128 69 144 79 C148 92 134 106 108 106 C88 104 82 90 88 78 Z" fill="#15283E" stroke="#365E8A" strokeWidth="1.4" />
        {/* SE Airport Peninsula */}
        <path d="M162 84 H224 L234 98 L228 114 H164 L156 100 Z" fill="#172A40" stroke="#365E8A" strokeWidth="1.4" />
        {/* Runways */}
        <line x1="170" y1="101" x2="220" y2="101" stroke="#64748B" strokeWidth="2.5" strokeDasharray="4 2" />
        {/* 6 bridges */}
        <line x1="104" y1="26" x2="137" y2="26" stroke="#577CA8" strokeWidth="2.6" />
        <line x1="106" y1="46" x2="141" y2="46" stroke="#577CA8" strokeWidth="2.6" />
        <line x1="85" y1="77" x2="96" y2="81" stroke="#577CA8" strokeWidth="2.2" />
        <line x1="142" y1="87" x2="164" y2="91" stroke="#577CA8" strokeWidth="2.4" />
        <line x1="147" y1="58" x2="135" y2="74" stroke="#577CA8" strokeWidth="2.2" />
        <line x1="192" y1="70" x2="192" y2="84" stroke="#577CA8" strokeWidth="2.6" />
        {/* Diagonal Boulevard + Main route */}
        <path d="M49 68 L81 48 L58 29" fill="none" stroke="#22D3EE" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="81" cy="48" r="4.5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2.2" />
        <circle cx="196" cy="101" r="3.4" fill="#FBBF24" stroke="#060D17" strokeWidth="1.2" />
      </svg>
    );
  }
  if (cityId === 'montclair-basin') {
    // 3600x2600 Swiss Alpine Horseshoe Lake + Chapel & Glacier Islets + NE Euro-Rail
    return (
      <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
        <rect width="240" height="120" fill="#08192A" />
        <ellipse cx="182" cy="60" rx="78" ry="34" fill="#0F3352" opacity="0.65" />
        <path
          d="M0 0 H240 V34 L188 29 C144 28 102 32 82 46 C70 54 70 68 84 76 C106 86 150 86 196 87 L240 89 V120 H0 Z"
          fill="#1B2836"
          stroke="#54738C"
          strokeWidth="1.4"
        />
        {/* Chapel Islet */}
        <path d="M128 50 C140 44 162 44 170 53 C172 63 160 70 142 70 C128 68 124 58 128 50 Z" fill="#1E3042" stroke="#5E85A3" strokeWidth="1.3" />
        {/* Glacier Point Islet */}
        <path d="M192 50 C204 44 222 47 227 57 C226 67 212 72 198 69 C189 65 187 56 192 50 Z" fill="#1E3042" stroke="#5E85A3" strokeWidth="1.3" />
        {/* 5 lake crossings */}
        <line x1="112" y1="32" x2="112" y2="82" stroke="#86AECF" strokeWidth="2.6" />
        <line x1="149" y1="28" x2="149" y2="48" stroke="#86AECF" strokeWidth="2.2" />
        <line x1="149" y1="68" x2="149" y2="86" stroke="#86AECF" strokeWidth="2.2" />
        <line x1="209" y1="29" x2="209" y2="49" stroke="#86AECF" strokeWidth="2.3" />
        <line x1="209" y1="68" x2="209" y2="87" stroke="#86AECF" strokeWidth="2.3" />
        {/* Cable + Bus */}
        <path d="M32 12 L176 12" fill="none" stroke="#38BDF8" strokeWidth="2" strokeDasharray="4 3" />
        <path d="M112 18 L57 59 L112 101" fill="none" stroke="#22D3EE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="57" cy="59" r="4.5" fill="#0A141F" stroke="#38BDF8" strokeWidth="2.2" />
        <circle cx="221" cy="11" r="3.4" fill="#FBBF24" stroke="#08192A" strokeWidth="1.2" />
      </svg>
    );
  }
  // Aurelia Crossing — 3600x2600 3-island Diagonal Lagoon + Cruise Port
  return (
    <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
      <rect width="240" height="120" fill="#071A21" />
      <path d="M32 0 C64 38 118 58 240 104" fill="none" stroke="#0E3B42" strokeWidth="38" />
      <path d="M46 0 H240 V94 C204 78 176 58 148 44 C122 33 90 28 68 18 Z" fill="#2A211D" stroke="#6F5847" strokeWidth="1.4" />
      <path d="M0 0 H16 C22 24 38 48 58 66 C80 82 114 90 158 96 C192 100 220 110 238 120 H0 Z" fill="#2A211D" stroke="#6F5847" strokeWidth="1.4" />
      {/* 3 islands */}
      <path d="M64 44 C78 35 104 36 116 48 C114 60 98 66 82 64 C68 60 60 52 64 44 Z" fill="#322621" stroke="#8C6E57" strokeWidth="1.3" />
      <path d="M128 56 C144 48 166 50 174 63 C172 74 152 78 136 73 C126 68 124 61 128 56 Z" fill="#322621" stroke="#8C6E57" strokeWidth="1.3" />
      <path d="M184 72 C198 66 216 70 220 82 C216 92 198 94 186 88 C178 83 178 76 184 72 Z" fill="#322621" stroke="#8C6E57" strokeWidth="1.3" />
      {/* Bridges */}
      <line x1="69" y1="20" x2="83" y2="37" stroke="#A6886D" strokeWidth="2.2" />
      <line x1="44" y1="50" x2="64" y2="50" stroke="#A6886D" strokeWidth="2.2" />
      <line x1="89" y1="62" x2="89" y2="84" stroke="#A6886D" strokeWidth="2.2" />
      <line x1="113" y1="55" x2="128" y2="61" stroke="#A6886D" strokeWidth="2.2" />
      <line x1="152" y1="44" x2="152" y2="52" stroke="#A6886D" strokeWidth="2.2" />
      <line x1="152" y1="75" x2="152" y2="100" stroke="#A6886D" strokeWidth="2.2" />
      <line x1="203" y1="80" x2="203" y2="104" stroke="#A6886D" strokeWidth="2.2" />
      {/* Amber route + Cruise Port marker */}
      <path d="M112 20 L89 50 L42 85" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="89" cy="50" r="4.5" fill="#140F0D" stroke="#FBBF24" strokeWidth="2.2" />
      <circle cx="117" cy="103" r="3.4" fill="#FBBF24" stroke="#140F0D" strokeWidth="1.2" />
    </svg>
  );
}
