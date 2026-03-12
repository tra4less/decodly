import { DEFAULT_SETTINGS, Settings } from './types';

export async function getSettings(): Promise<Settings> {
  try {
    const result = await chrome.storage.sync.get('settings');
    return (result.settings as Settings) || DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ settings });
  chrome.runtime.sendMessage({ type: 'settingsChanged', settings });
}
