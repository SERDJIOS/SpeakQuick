import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supportedLanguages, translations } from './translations.js';

const LANGUAGE_STORAGE_KEY = 'speakquick-language';
const I18nContext = createContext(null);

function getInitialLanguage() {
  // Выбор языка читается безопасно даже при запрете браузером локального хранилища.
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (translations[saved]) return saved;
  } catch {
    // В приватном режиме используем язык браузера без сохранения.
  }
  const browserLanguage = window.navigator.language?.slice(0, 2);
  return translations[browserLanguage] ? browserLanguage : 'en';
}

export function I18nProvider({ children }) {
  const [language, setLanguageState] = useState(getInitialLanguage);
  const setLanguage = nextLanguage => {
    if (!translations[nextLanguage]) return;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
    } catch {
      // Интерфейс всё равно переключается, если localStorage недоступен.
    }
    setLanguageState(nextLanguage);
  };

  useEffect(() => {
    // Язык документа помогает браузеру, экранным дикторам и встроенной проверке орфографии.
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(() => ({
    language,
    languages: supportedLanguages,
    setLanguage,
    t: (key, variables = {}) => {
      const template = translations[language][key] ?? translations.en[key] ?? key;
      return Object.entries(variables).reduce(
        (text, [name, replacement]) => text.replaceAll('{' + name + '}', String(replacement)),
        template,
      );
    },
  }), [language]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
