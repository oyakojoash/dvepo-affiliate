import { settings as defaultSettings } from "../data/mock/settings";

export const DEMO_SETTINGS_STORAGE_KEY = "dvepo-affiliate-demo-settings";

export function getDefaultDemoSettings() {
  return {
    payoutMethod: defaultSettings.payoutMethod,
    notifications: { ...defaultSettings.notifications },
    privacy: { ...defaultSettings.privacy },
  };
}

export function getDemoPayoutDetails(method) {
  return defaultSettings.payoutDetails[method] ?? null;
}

export function getDemoSettingsSnapshot() {
  try {
    return window.sessionStorage.getItem(DEMO_SETTINGS_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function subscribeToDemoSettings(callback) {
  const handleStorage = (event) => {
    if (event.key === DEMO_SETTINGS_STORAGE_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

export function getDemoSettingsFromSnapshot(snapshot) {
  if (!snapshot) return getDefaultDemoSettings();
  try {
    return mergeDemoSettings(getDefaultDemoSettings(), JSON.parse(snapshot));
  } catch {
    return getDefaultDemoSettings();
  }
}

export function mergeDemoSettings(current, updates = {}) {
  return {
    payoutMethod: updates.payoutMethod ?? current.payoutMethod,
    notifications: { ...current.notifications, ...updates.notifications },
    privacy: { ...current.privacy, ...updates.privacy },
  };
}

export function saveDemoSettings(storage, current, updates) {
  try {
    let savedSettings = getDefaultDemoSettings();
    const stored = storage.getItem(DEMO_SETTINGS_STORAGE_KEY);
    if (stored) savedSettings = mergeDemoSettings(savedSettings, JSON.parse(stored));
    const next = mergeDemoSettings(savedSettings, updates);
    // Only demo preference values are stored. Profile details are saved by the
    // authenticated affiliate profile API, not in this browser storage.
    storage.setItem(DEMO_SETTINGS_STORAGE_KEY, JSON.stringify({
      payoutMethod: next.payoutMethod,
      notifications: next.notifications,
      privacy: next.privacy,
    }));
    return next;
  } catch {
    return null;
  }
}
