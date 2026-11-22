/** Fired whenever notifications are read, so the app icon badge updates at once. */
export const NOTIFICATIONS_CHANGED_EVENT = 'eb:notifications-changed';

export function notifyNotificationsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  }
}

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/**
 * Show a small count on the installed app icon; clear it at zero.
 * Supported on Android/Chrome and on iPhone home-screen apps in iOS 16.4+.
 * Browsers without the Badging API simply ignore this.
 */
export async function syncAppBadge(count: number) {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as BadgeNavigator;
  try {
    if (count > 0 && nav.setAppBadge) {
      await nav.setAppBadge(count);
    } else if (nav.clearAppBadge) {
      await nav.clearAppBadge();
    }
  } catch {
    // Badging is a nice-to-have; never let it break the app
  }
}
