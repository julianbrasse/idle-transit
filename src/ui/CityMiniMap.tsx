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
    // 4 connected estuary islands surrounded by ocean
    return (
      <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
        <rect width="240" height="120" fill="#060D17" />
        {/* West Island */}
        <path d="M16 10 H96 L108 26 V64 L96 82 L64 98 L40 110 H16 L10 90 V28 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.4" />
        {/* East Island */}
        <path d="M138 10 H218 L230 30 V60 L216 74 H156 L136 58 V30 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.4" />
        {/* Harbor Island */}
        <path d="M96 80 L118 76 L138 82 L144 96 L136 108 L114 112 L94 106 L88 92 Z" fill="#15283E" stroke="#365E8A" strokeWidth="1.4" />
        {/* Airport Island */}
        <path d="M164 86 H222 L230 98 L226 111 H166 L158 100 Z" fill="#172A40" stroke="#365E8A" strokeWidth="1.4" />
        <line x1="172" y1="99" x2="216" y2="99" stroke="#64748B" strokeWidth="2.4" strokeDasharray="4 2" />
        {/* 6 bridges */}
        <line x1="104" y1="27" x2="138" y2="27" stroke="#577CA8" strokeWidth="2.4" />
        <line x1="106" y1="50" x2="138" y2="50" stroke="#577CA8" strokeWidth="2.4" />
        <line x1="80" y1="78" x2="96" y2="87" stroke="#577CA8" strokeWidth="2.1" />
        <line x1="138" y1="84" x2="154" y2="68" stroke="#577CA8" strokeWidth="2.1" />
        <line x1="196" y1="70" x2="196" y2="86" stroke="#577CA8" strokeWidth="2.2" />
        <line x1="142" y1="96" x2="160" y2="98" stroke="#577CA8" strokeWidth="2.1" />
        <path d="M65 27 L65 72" fill="none" stroke="#22D3EE" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="65" cy="50" r="4.5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2.2" />
        <circle cx="194" cy="99" r="3.4" fill="#FBBF24" stroke="#060D17" strokeWidth="1.2" />
      </svg>
    );
  }
  if (cityId === 'montclair-basin') {
    // True C-shaped alpine island + 2 forested islets
    return (
      <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
        <rect width="240" height="120" fill="#08192A" />
        <path
          d="M14 12 H222 L230 28 V36 H112 C82 36 70 46 70 60 C70 74 82 84 118 84 H230 V98 L222 111 H14 L10 86 V34 Z"
          fill="#1B2836"
          stroke="#54738C"
          strokeWidth="1.4"
        />
        <path d="M105 49 H149 L153 60 L144 71 H110 L100 60 Z" fill="#1E3042" stroke="#5E85A3" strokeWidth="1.3" />
        <path d="M174 49 H216 L220 60 L210 71 H178 L168 60 Z" fill="#1E3042" stroke="#5E85A3" strokeWidth="1.3" />
        <line x1="74" y1="60" x2="102" y2="60" stroke="#86AECF" strokeWidth="2.2" />
        <line x1="126" y1="34" x2="126" y2="50" stroke="#86AECF" strokeWidth="2.2" />
        <line x1="126" y1="70" x2="126" y2="85" stroke="#86AECF" strokeWidth="2.2" />
        <line x1="152" y1="60" x2="170" y2="60" stroke="#86AECF" strokeWidth="2.1" />
        <line x1="196" y1="34" x2="196" y2="50" stroke="#86AECF" strokeWidth="2.2" />
        <line x1="196" y1="70" x2="196" y2="85" stroke="#86AECF" strokeWidth="2.2" />
        <path d="M43 22 L43 97" fill="none" stroke="#22D3EE" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="43" cy="60" r="4.5" fill="#0A141F" stroke="#38BDF8" strokeWidth="2.2" />
        <circle cx="210" cy="22" r="3.4" fill="#FBBF24" stroke="#08192A" strokeWidth="1.2" />
      </svg>
    );
  }
  // Aurelia Crossing — organic Venetian lagoon archipelago + waterfront Cruise Port
  return (
    <svg viewBox="0 0 240 120" preserveAspectRatio={preserveAspectRatio} className={className} aria-hidden="true">
      <rect width="240" height="120" fill="#071A21" />
      {/* Asymmetric Northern Crescent Mainland */}
      <path d="M12 18 L52 8 L118 10 L176 20 L226 14 L232 34 L204 46 L154 38 L108 42 L60 52 L16 48 Z" fill="#2A211D" stroke="#6F5847" strokeWidth="1.4" />
      {/* Organic Southern L-Peninsula curving to SE Harbor Pier */}
      <path d="M10 78 L58 84 L106 78 L152 86 L202 74 L228 84 L220 108 L162 112 L94 110 L28 112 L8 96 Z" fill="#2A211D" stroke="#6F5847" strokeWidth="1.4" />
      {/* 3 varied Lagoon Islands */}
      <path d="M40 58 L70 50 L98 56 L92 73 L58 76 L34 68 Z" fill="#322621" stroke="#8C6E57" strokeWidth="1.3" />
      <path d="M114 52 L144 46 L168 56 L158 74 L120 71 Z" fill="#322621" stroke="#8C6E57" strokeWidth="1.3" />
      <path d="M180 51 L204 48 L220 58 L210 69 L184 67 Z" fill="#322621" stroke="#8C6E57" strokeWidth="1.3" />
      {/* Arched canal bridges */}
      <line x1="68" y1="48" x2="70" y2="54" stroke="#A6886D" strokeWidth="2.1" />
      <line x1="68" y1="74" x2="68" y2="83" stroke="#A6886D" strokeWidth="2.1" />
      <line x1="96" y1="62" x2="116" y2="61" stroke="#A6886D" strokeWidth="2.1" />
      <line x1="140" y1="40" x2="140" y2="48" stroke="#A6886D" strokeWidth="2.1" />
      <line x1="139" y1="72" x2="139" y2="84" stroke="#A6886D" strokeWidth="2.1" />
      <line x1="166" y1="60" x2="181" y2="59" stroke="#A6886D" strokeWidth="2.1" />
      <line x1="202" y1="44" x2="202" y2="50" stroke="#A6886D" strokeWidth="2.1" />
      <line x1="204" y1="67" x2="206" y2="76" stroke="#A6886D" strokeWidth="2.1" />
      <path d="M68 24 L68 95" fill="none" stroke="#F59E0B" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="68" cy="63" r="4.5" fill="#140F0D" stroke="#FBBF24" strokeWidth="2.2" />
      {/* Waterfront Cruise Port + moored ship */}
      <circle cx="206" cy="100" r="3.4" fill="#FBBF24" stroke="#071A21" strokeWidth="1.2" />
      <ellipse cx="222" cy="106" rx="6" ry="2.2" fill="#E2E8F0" />
    </svg>
  );
}
