export const PRIVACY_STORAGE_KEY = 'speakquick_privacy';
const VERSION = 1;
const RETENTION_MS = 180 * 24 * 60 * 60 * 1000;

export function readPrivacyChoice() {
  try {
    const choice = JSON.parse(localStorage.getItem(PRIVACY_STORAGE_KEY));
    if (
      choice?.version !== VERSION ||
      !['accepted', 'essential'].includes(choice.choice) ||
      !Number.isFinite(choice.savedAt) ||
      choice.savedAt > Date.now() ||
      Date.now() - choice.savedAt >= RETENTION_MS
    ) return null;
    return choice;
  } catch {
    return null;
  }
}

export function savePrivacyChoice(value) {
  const choice = { version: VERSION, choice: value, savedAt: Date.now() };
  try {
    localStorage.setItem(PRIVACY_STORAGE_KEY, JSON.stringify(choice));
    return { choice, persisted: true };
  } catch {
    return { choice, persisted: false };
  }
}

// Футер и юридические страницы открывают тот же диалог настроек, что и угловая кнопка.
export const PRIVACY_SETTINGS_EVENT = 'speakquick:privacy-settings';
export function openPrivacySettings() {
  window.dispatchEvent(new Event(PRIVACY_SETTINGS_EVENT));
}
