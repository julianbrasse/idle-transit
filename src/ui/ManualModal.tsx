import { useState } from 'react';
import { IconBook } from './Icons';
import { Modal } from './kit';

interface ManualModalProps {
  onClose: () => void;
}

type ManualSectionId = 'pipeline' | 'editor' | 'modes' | 'economy' | 'progression' | 'controls';

const SECTIONS: Array<{ id: ManualSectionId; label: string }> = [
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'editor', label: 'Build Editor' },
  { id: 'modes', label: 'Modes & Terrain' },
  { id: 'economy', label: 'Economy' },
  { id: 'progression', label: 'Progression' },
  { id: 'controls', label: 'Controls' },
];

export function ManualModal({ onClose }: ManualModalProps) {
  const [section, setSection] = useState<ManualSectionId>('pipeline');

  return (
    <Modal
      id="manual-modal"
      title="Transit Field Manual"
      icon={<IconBook size={18} />}
      onClose={onClose}
      closeLabel="Close Manual"
    >
      <div className="manual-tabs" role="tablist" aria-label="Manual Sections">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            id={`manual-tab-${s.id}`}
            type="button"
            role="tab"
            aria-selected={section === s.id}
            className={`manual-tab ${section === s.id ? 'is-active' : ''}`}
            onClick={() => setSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="manual-body">
        {section === 'pipeline' && (
          <div className="manual-section">
            <h3>1. Core Loop & 3-Stage Pipeline</h3>
            <p>
              Every city runs a continuous 3-stage commuter flow. Upgrading the narrowest stage clears bottlenecks and unlocks steady cash flow without dark patterns, ads, or wait timers.
            </p>
            <div className="manual-grid">
              <div className="manual-card">
                <strong>Platforms (Station Capacity)</strong>
                <span>+25% platform queue capacity and +8% ticket fare yield per level across the city.</span>
              </div>
              <div className="manual-card">
                <strong>Speed (Fleet Speed)</strong>
                <span>Compounding ×1.12 speed multiplier and -5% station dwell time per level (capped -40%).</span>
              </div>
              <div className="manual-card">
                <strong>Hub (Hub Clearing)</strong>
                <span>+30% Central Hub clearing throughput and +5% transfer bonus per level on 2+ line stops.</span>
              </div>
            </div>
            <p className="manual-tip">
              Overfilled stops (95%+ for 12s) trigger a Transit Crisis that slows earnings and adds fines. Upgrade Platforms, boost the unified Station Level (Lv 0–8), add a vehicle, or call a Staff boost to clear the jam.
            </p>
          </div>
        )}

        {section === 'editor' && (
          <div className="manual-section">
            <h3>2. Plan &amp; Build Editor</h3>
            <p>
              The simulation keeps running while you draft so you can earn funds while previewing new corridors. Panning, zooming, and drafting all work while paused too. Changes only charge money when you tap Apply.
            </p>
            <div className="manual-grid">
              <div className="manual-card">
                <strong>Dynamic Infra &amp; Flat Fleet Cost</strong>
                <span>New/moved corridors scale with horizontal distance × mode cost (-45% shared-corridor discount). Vehicle purchases are <strong>flat per-unit prices</strong>.</span>
              </div>
              <div className="manual-card">
                <strong>Physical Depots &amp; Bays</strong>
                <span>Place &amp; upgrade Fleet Depots (Lv 1–5) on the map to expand citywide bay capacity. Lv 2+ Depots auto-repair broken vehicles — zero upkeep taxes!</span>
              </div>
              <div className="manual-card">
                <strong>Time-of-Day Schedules</strong>
                <span>Tune each line with 5 presets or per-period multipliers (Morning / Midday / Evening / Night at 0.5×–1.6×). Off-peak periods regenerate reliability.</span>
              </div>
              <div className="manual-card">
                <strong>Adjacency District Charters</strong>
                <span>Non-overlapping neighborhoods unlock outward from your starter core. Tap any locked district to inspect landmarks, restrictions, and adjacent links.</span>
              </div>
            </div>
            <p className="manual-tip">
              <strong>Map Studio (Custom Maps):</strong> Build Island or Landlocked River Valley cities in the standalone <strong>Map Studio</strong> and import them via Settings or Cities.
            </p>
          </div>
        )}

        {section === 'modes' && (
          <div className="manual-section">
            <h3>3. Transit Modes, Priority Lanes &amp; Terrain</h3>
            <p>
              Start with Bus (or Tram at founding) and unlock more modes in the permanent <strong>Research Tree</strong> using Blueprints and Cash. Locked modes stay collapsed until unlocked or expanded.
            </p>
            <div className="manual-grid">
              <div className="manual-card">
                <strong>Bus &amp; Tram (Surface)</strong>
                <span>Follow real roads and bridges. Affected by street traffic unless upgraded with Shared Priority Lanes.</span>
              </div>
              <div className="manual-card">
                <strong>Ferry &amp; Cable Car</strong>
                <span>Ferry docks hug shorelines/lakes; Cable Cars cross water and steep ridges overhead — completely traffic-free.</span>
              </div>
              <div className="manual-card">
                <strong>Metro &amp; Elevated Rail</strong>
                <span>Grade-separated high-capacity rapid corridors with zero street traffic and premium fare yields.</span>
              </div>
            </div>
            <h4>Shared Priority Lanes (Bus &amp; Tram — 3 Tiers)</h4>
            <ul className="manual-list">
              <li><strong>Mixed Traffic (0):</strong> Shares lanes with cars; full traffic delays apply.</li>
              <li><strong>Painted Transit Lane (1):</strong> -35% traffic delay across all surface lines.</li>
              <li><strong>Signal Priority (2):</strong> -70% traffic delay via green-wave lights.</li>
              <li><strong>Separated Transitway (3):</strong> -100% traffic-immune. Unlocks via <em>Dedicated Transitways</em> Research.</li>
            </ul>
            <h4>Terrain Mode Restrictions (Outer Districts)</h4>
            <ul className="manual-list">
              <li><strong>Car-Free Historic Zone:</strong> No Buses allowed (use Tram, Metro, Ferry, Cable Car, or Elevated Rail).</li>
              <li><strong>Steep Alpine Ridge:</strong> No Trams allowed; steep grades add climb distance &amp; build cost (Cable Car shines!).</li>
            </ul>
          </div>
        )}

        {section === 'economy' && (
          <div className="manual-section">
            <h3>4. Economy, Depots &amp; Commuter Happiness</h3>
            <p>
              Real ticket income is collected when riders alight or clear through the Central Hub. Adjust ticket prices per mode in <strong>Stats &gt; Fares</strong> — lower fares boost ridership and Happiness, while higher fares raise revenue per ticket.
            </p>
            <div className="manual-grid">
              <div className="manual-card">
                <strong>Depots &amp; Schedules (Mid-Game)</strong>
                <span>Unlocks after Gateway Lv 1 or your 2nd mode. Upgrade City Depots (Lv 0–6) for +1 unit/line every 2 levels, auto-repairs, and -8% upkeep/lv. Pick <strong>All-Day</strong>, <strong>Rush+</strong>, or <strong>Eco</strong> schedules per line.</span>
              </div>
              <div className="manual-card">
                <strong>Fair Upkeep Guarantee</strong>
                <span>Active maintenance is capped at 35% of gross revenue, never pushes cash below $0, and is strictly <strong>$0 offline</strong>.</span>
              </div>
              <div className="manual-card">
                <strong>Offline Progress (100% Safe)</strong>
                <span>Uses monotonic UTC timestamps so clock rollbacks never exploit rewards. Cities never lose cash or enter crisis offline.</span>
              </div>
            </div>
          </div>
        )}

        {section === 'progression' && (
          <div className="manual-section">
            <h3>5. Contracts, Staff, Gateways, Prestige &amp; Achievements</h3>
            <ul className="manual-list">
              <li><strong>5 Built-In Cities + Custom Maps:</strong> Vespera Bay, Aurelia Crossing, Montclair Basin, Solara Peninsula, and landlocked <strong>Valenbrook Valley</strong> — plus any custom Island or Landlocked map built in <strong>Map Studio</strong>.</li>
              <li><strong>Dynamic Fleet Pricing:</strong> Switching a line&apos;s vehicle model or transit mode charges the fair price delta across your fleet &amp; corridor infrastructure.</li>
              <li><strong>Daily Contracts (4/day):</strong> Four tiered objectives refresh each calendar day. Claim all 4 for the <strong>Daily Sweep Bonus (+$3,500 · +4 BP)</strong>.</li>
              <li><strong>Staff:</strong> Hire and promote 4 specialists (Corridor Chief, Hub Director, Fleet Engineer, Revenue Director). Assign them to a line or the Hub for passive boosts and active abilities.</li>
              <li><strong>International Gateways:</strong> Upgrade your city&apos;s Airport, Cruise Port, Euro-Rail, or Highway terminal to Lv 1 to unlock multi-city switching, tourism boosts, and cash transfers.</li>
              <li><strong>Whole-Company Prestige:</strong> Once 3+ cities have a Lv 1+ Gateway and network targets are met, reset all cities together for a permanent <strong>+35% global fare multiplier per Prestige</strong> and Blueprints. Research, modes, vehicle models/ranks, Blueprints, and Achievements persist forever.</li>
            </ul>
          </div>
        )}

        {section === 'controls' && (
          <div className="manual-section">
            <h3>6. Controls & Keyboard Shortcuts</h3>
            <div className="manual-shortcuts">
              <div className="shortcut-row"><kbd>Space</kbd><span>Hold-to-Boost (ramps speed &amp; income; settles at 25% sustain floor while held)</span></div>
              <div className="shortcut-row"><kbd>P</kbd><span>Pause / Resume simulation</span></div>
              <div className="shortcut-row"><kbd>E</kbd><span>Open / Close Plan &amp; Build Editor</span></div>
              <div className="shortcut-row"><kbd>?</kbd><span>Open this Field Manual</span></div>
              <div className="shortcut-row"><kbd>Esc</kbd><span>Close active modal or exit Editor</span></div>
              <div className="shortcut-row"><kbd>Scroll / Pinch</kbd><span>Zoom map in &amp; out smoothly</span></div>
              <div className="shortcut-row"><kbd>Drag</kbd><span>Pan across the island &amp; harbor</span></div>
            </div>
            <p className="manual-tip">
              Tap aerial Courier Drones (or Golden Drones for 2× fares!) whenever they fly overhead for instant cash bursts.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
