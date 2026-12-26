import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from './I18nProvider.jsx';
import { LANGUAGE_CODES, localizePath, splitLanguagePath } from './paths.js';
import { OG_LOCALES, pageSeo } from './seo.js';

const SITE = 'https://speakquick.online';

// Находит тег в <head> или создаёт его, если в index.html такого нет.
function headTag(selector, create) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = create();
    document.head.append(element);
  }
  return element;
}

function setMeta(attribute, name, content) {
  headTag(`meta[${attribute}="${name}"]`, () => {
    const meta = document.createElement('meta');
    meta.setAttribute(attribute, name);
    return meta;
  }).setAttribute('content', content);
}

// Заголовок, описание и языковые версии страницы для Google и превью ссылок.
// hreflang связывает /ru/tutor, /de/tutor, /en/tutor и /es/tutor как одну страницу на разных языках,
// x-default — адрес без языка: он сам открывает язык браузера посетителя.
export function SeoHead() {
  const { pathname } = useLocation();
  const { language, t } = useI18n();
  const path = splitLanguagePath(pathname).path;

  useEffect(() => {
    const seo = pageSeo(path, language, t);
    const url = SITE + localizePath(path, language);
    document.title = seo.title;
    setMeta('name', 'description', seo.description);
    setMeta('name', 'robots', seo.indexable ? 'index, follow' : 'noindex, follow');
    setMeta('property', 'og:title', seo.title);
    setMeta('property', 'og:description', seo.description);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:locale', OG_LOCALES[language]);

    document.head.querySelectorAll('link[data-seo]').forEach(link => link.remove());
    if (!seo.indexable) return;
    const links = [
      ['canonical', null, url],
      ...LANGUAGE_CODES.map(code => ['alternate', code, SITE + localizePath(path, code)]),
      ['alternate', 'x-default', SITE + (path === '/' ? '/' : path)],
    ];
    for (const [rel, hreflang, href] of links) {
      const link = document.createElement('link');
      link.rel = rel;
      if (hreflang) link.hreflang = hreflang;
      link.href = href;
      link.dataset.seo = '';
      document.head.append(link);
    }
  }, [path, language, t]);

  return null;
}
