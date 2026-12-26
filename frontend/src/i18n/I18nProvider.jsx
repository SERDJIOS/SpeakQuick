import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supportedLanguages, translations } from './translations.js';
import { localizePath, splitLanguagePath } from './paths.js';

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

function saveLanguage(language) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Интерфейс всё равно переключается, если localStorage недоступен.
  }
}

export function I18nProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  // Главный источник языка — адрес (/de/…). Сохранённый выбор нужен, когда языка в адресе нет:
  // например, человек открыл speakquick.online или старую ссылку из письма.
  const urlLanguage = splitLanguagePath(location.pathname).language;
  const [storedLanguage, setStoredLanguage] = useState(getInitialLanguage);
  const language = urlLanguage ?? storedLanguage;
  // Ссылки на текущий адрес и navigate не пересоздают общий контекст при каждом переходе.
  const current = useRef({ location, navigate });
  current.current = { location, navigate };

  useEffect(() => {
    // Пришли по ссылке /es/… — запоминаем испанский и для следующих визитов.
    if (!urlLanguage) return;
    saveLanguage(urlLanguage);
    setStoredLanguage(urlLanguage);
  }, [urlLanguage]);

  useEffect(() => {
    // Язык документа помогает браузеру, экранным дикторам и встроенной проверке орфографии.
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(() => ({
    language,
    languages: supportedLanguages,
    setLanguage: nextLanguage => {
      if (!translations[nextLanguage]) return;
      saveLanguage(nextLanguage);
      setStoredLanguage(nextLanguage);
      // Та же страница на другом языке: /ru/tutor → /de/tutor. Параметры, якорь и состояние окна сохраняются,
      // замена адреса не добавляет лишний шаг в «Назад».
      const { pathname, search, hash, state } = current.current.location;
      const { language: pathLanguage, path } = splitLanguagePath(pathname);
      if (pathLanguage && pathLanguage !== nextLanguage) {
        current.current.navigate(localizePath(path, nextLanguage) + search + hash, { replace: true, state, preventScrollReset: true });
      }
    },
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
