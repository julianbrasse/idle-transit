import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { CITY_LIST } from '../sim/cities';
import { formatMoney, getOfflineCapSeconds } from '../sim/engine';
import type { GameState } from '../sim/types';

const NOTIF_OFFLINE_ID = 1001;
const NOTIF_CONTRACTS_ID = 1002;

function hasWebNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      const res = await LocalNotifications.requestPermissions();
      return res.display === 'granted';
    }
    if (hasWebNotifications()) {
      if (Notification.permission === 'granted') return true;
      const perm = await Notification.requestPermission();
      return perm === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

export async function cancelPendingNotifications(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await LocalNotifications.cancel({
        notifications: [{ id: NOTIF_OFFLINE_ID }, { id: NOTIF_CONTRACTS_ID }],
      });
    }
  } catch {
    // Ignore on unsupported platforms
  }
}

export async function scheduleBackgroundNotifications(state: GameState): Promise<void> {
  if (!state.company?.notificationsEnabled) return;
  if (!Capacitor.isNativePlatform()) return;

  try {
    await cancelPendingNotifications();

    const nowMs = Date.now();
    const capSec = getOfflineCapSeconds(state.company);
    const delaySec = capSec === null ? 4 * 3600 : Math.max(15 * 60, capSec);
    const offlineMult = 1 + (state.company.masterplanRanks?.['night-shift'] ?? 0) * 0.15;

    let estCashPerSec = 0;
    for (const def of CITY_LIST) {
      const city = state.cities[def.id];
      if (!city?.founded) continue;
      estCashPerSec += Math.max(2, (city.lastSafeBackgroundCashPerSec || 2) * 0.8 * offlineMult);
    }
    const estCash = Math.round(estCashPerSec * delaySec);
    const offlineAt = new Date(nowMs + delaySec * 1000);

    // Next local 08:00 AM for fresh Daily Contracts
    const contractsAt = new Date(nowMs);
    contractsAt.setHours(8, 0, 0, 0);
    if (contractsAt.getTime() <= nowMs + 60_000) {
      contractsAt.setDate(contractsAt.getDate() + 1);
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: NOTIF_OFFLINE_ID,
          title: capSec === null ? 'Offline Earnings Ready' : 'Offline Vault Full',
          body:
            capSec === null
              ? `Your transit network earned ~${formatMoney(estCash)} while away — tap to claim!`
              : `Your transit network earned ~${formatMoney(estCash)} (cap reached) — tap to claim & resume!`,
          schedule: { at: offlineAt },
        },
        {
          id: NOTIF_CONTRACTS_ID,
          title: 'New Daily Contracts Available',
          body: '4 fresh Daily Contracts and a Sweep Bonus are ready for dispatch.',
          schedule: { at: contractsAt },
        },
      ],
    });
  } catch {
    // Never interrupt gameplay if OS denies scheduling
  }
}
