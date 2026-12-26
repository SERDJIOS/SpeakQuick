import { supportedLanguages } from './translations.js';

// Язык живёт в начале адреса: /de/tutor, /es/courses/spanish, /ru. Так у каждой языковой версии
// свой адрес — его можно отправить человеку, и Google видит все четыре версии сайта по отдельности.
export const LANGUAGE_CODES = supportedLanguages.map(item => item.code);

// '/de/tutor' → { language: 'de', path: '/tutor' }; '/tutor' → { language: null, path: '/tutor' }.
export function splitLanguagePath(pathname = '/') {
  const match = /^\/([a-z]{2})(?=\/|$)(.*)$/.exec(pathname);
  if (match && LANGUAGE_CODES.includes(match[1])) return { language: match[1], path: match[2] || '/' };
  return { language: null, path: pathname || '/' };
}

// Добавляет язык к адресу страницы сайта: '/tutor' → '/de/tutor', '/#courses' → '/de#courses'.
// Адрес, где язык уже есть, относительные ссылки, почта, телефон и внешние сайты не меняются.
export function localizePath(to, language) {
  if (to && typeof to === 'object') {
    return typeof to.pathname === 'string' ? { ...to, pathname: localizePath(to.pathname, language) } : to;
  }
  if (typeof to !== 'string' || !to.startsWith('/') || to.startsWith('//')) return to;
  const [, pathname, rest] = /^([^?#]*)(.*)$/.exec(to);
  if (splitLanguagePath(pathname).language) return to;
  return (pathname === '/' || pathname === '' ? `/${language}` : `/${language}${pathname}`) + rest;
}
