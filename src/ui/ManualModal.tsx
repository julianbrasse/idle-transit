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
                <span>Expands platform queues so busy stops do not spill over into Transit Crisis fines.</span>
              </div>
              <div className="manual-card">
                <strong>Speed (Fleet Speed)</strong>
                <span>Accelerates vehicles across every line, cutting rider wait times and raising throughput.</span>
              </div>
              <div className="manual-card">
                <strong>Hub (Hub Clearing)</strong>
                <span>Clears incoming riders at your Central Interchange and turns queued tickets into operating cash.</span>
              </div>
            </div>
            <p className="manual-tip">
              Overfilled stops (95%+ for 12s) trigger a Transit Crisis that slows earnings and adds fines. Upgrade Platforms, add a vehicle, or call a Staff boost to clear the jam.
            </p>
          </div>
        )}

        {section === 'editor' && (
          <div className="manual-section">
            <h3>2. Plan & Build Editor</h3>
            <p>
              The simulation keeps running while you draft so you can earn funds while previewing new corridors. Changes only charge money when you tap Build / Apply.
            </p>
            <div className="manual-grid">
              <div className="manual-card">
                <strong>Add Stop</strong>
                <span>Click solid land (or shoreline for Ferry) to drop a new draft stop and append it to the route.</span>
              </div>
              <div className="manual-card">
                <strong>Move</strong>
                <span>Drag any existing or draft station to relocate it. Hub and Gateway stay anchored.</span>
              </div>
              <div className="manual-card">
                <strong>Route</strong>
                <span>Click existing stations to toggle them on or off the active line and build shared Interchanges.</span>
              </div>
              <div className="manual-card">
                <strong>Bend</strong>
                <span>Drag midpoint handles between stops to bend corridors along scenic streets or avoid traffic.</span>
              </div>
            </div>
            <p className="manual-tip">
              <strong>Road Snap Toggle:</strong> With <em>Snap: Road</em> enabled, Bus and Tram stops magnetically anchor to the roadside curb (16px offset) with a curb connector dot on the road where vehicles actually stop. Switch to <em>Snap: Free</em> to place anywhere on solid land.
            </p>
          </div>
        )}

        {section === 'modes' && (
          <div className="manual-section">
            <h3>3. Transit Modes, Priority Lanes & Terrain</h3>
            <p>
              Start with Bus (or Tram at founding) and unlock more modes in the permanent <strong>Research Tree</strong> using Blueprints and Cash.
            </p>
            <div className="manual-grid">
              <div className="manual-card">
                <strong>Bus & Tram (Surface)</strong>
                <span>Follow real roads and bridges. Affected by street traffic unless upgraded with Priority Lanes.</span>
              </div>
              <div className="manual-card">
                <strong>Ferry & Cable Car</strong>
                <span>Ferry docks hug shorelines; Cable Cars cross water and ridges overhead — completely traffic-free.</span>
              </div>
              <div className="manual-card">
                <strong>Metro & Elevated Rail</strong>
                <span>Grade-separated high-capacity rapid corridors with zero street traffic and premium fare yields.</span>
              </div>
            </div>
            <h4>Priority Lanes (Bus & Tram — 3 Physical Tiers)</h4>
            <ul className="manual-list">
              <li><strong>Mixed Traffic (0):</strong> Shares lanes with cars; full traffic delays apply.</li>
              <li><strong>Painted Transit Lane (1):</strong> -35% traffic delay.</li>
              <li><strong>Signal Priority (2):</strong> -70% traffic delay via green-wave lights.</li>
              <li><strong>Separated Transitway (3):</strong> -100% traffic-immune. Unlocks via <em>Dedicated Transitways</em> Research.</li>
            </ul>
            <h4>Terrain Mode Restrictions (Outer Districts)</h4>
            <ul className="manual-list">
              <li><strong>Car-Free Historic Zone:</strong> No Buses allowed (use Tram, Metro, Ferry, Cable Car, or Elevated Rail).</li>
              <li><strong>Steep Alpine Ridge:</strong> No Trams allowed (use Bus, Cable Car, Metro, or Elevated Rail).</li>
            </ul>
          </div>
        )}

        {section === 'economy' && (
          <div className="manual-section">
            <h3>4. Economy, Fares & Commuter Happiness</h3>
            <p>
              Real ticket income is collected when riders alight or clear through the Central Hub. Adjust ticket prices per mode in the <strong>Stats &gt; Fares</strong> tab — lower fares boost ridership and Happiness, while higher fares raise revenue per ticket.
            </p>
            <div className="manual-grid">
              <div className="manual-card">
                <strong>Commuter Happiness</strong>
                <span>Moves between 0.75× and 1.25× fare yield. Influenced by wait times, ticket price, traffic, breakdowns, and interchanges.</span>
              </div>
              <div className="manual-card">
                <strong>Rush Hours & Traffic</strong>
                <span>Morning (07:00–10:00) and Evening (16:30–19:30) peaks raise demand and road congestion.</span>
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
            <h3>5. Contracts, Staff, Gateways, Prestige & Achievements</h3>
            <ul className="manual-list">
              <li><strong>Daily Contracts (4/day):</strong> Four tiered objectives (Easy, Standard, Hard, Major) refresh each calendar day with zero infinite respawn. Claim all 4 to unlock the <strong>Daily Sweep Bonus (+$3,500 · +4 BP)</strong>.</li>
              <li><strong>Staff:</strong> Hire and promote 4 specialists (Corridor Chief, Hub Director, Fleet Engineer, Revenue Director). Assign them to a line or the Hub for passive boosts and triggerable active abilities.</li>
              <li><strong>International Gateways:</strong> Upgrade your city&apos;s Airport, Cruise Port, or Euro-Rail terminal to Lv 1 to unlock switching across all 4 cities (including <em>Solara Peninsula</em>), boost tourism fares, and wire funds between cities.</li>
              <li><strong>Whole-Company Prestige:</strong> Once at least 3 cities have a Lv 1+ Gateway and your network meets the cumulative rider/cash targets, reset all cities together for a permanent <strong>+35% global fare multiplier per Prestige</strong> and Blueprints. Research (including <strong>Offline Vault Cap</strong>: 2h → 6h → 12h → 24h → Unlimited), unlocked modes, vehicle models, ranks, Blueprints, and Achievements are kept forever.</li>
              <li><strong>Mode Conversion &amp; Local Alerts:</strong> Convert any unlocked land line between modes inside Line Details (Routes/lanes adjust safely). Opt in to offline-earnings and Daily Contract notifications under <strong>Settings &amp; HQ</strong>.</li>
              <li><strong>Tiered Achievements (I–V):</strong> Eight long-horizon 5-tier chains spanning multi-city play, mode unlocks, Daily Contracts, and Whole-Company Prestige cycles.</li>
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
