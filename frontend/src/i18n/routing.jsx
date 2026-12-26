import { forwardRef, useCallback } from 'react';
import { Link as RouterLink, Navigate as RouterNavigate, useLocation, useNavigate as useRouterNavigate } from 'react-router-dom';
import { useI18n } from './I18nProvider.jsx';
import { localizePath, splitLanguagePath } from './paths.js';

// Обёртки над react-router: страницы пишут ссылки как раньше ('/tutor'),
// а в адрес сам подставляется текущий язык ('/de/tutor').
export const Link = forwardRef(function Link({ to, ...props }, ref) {
  const { language } = useI18n();
  return <RouterLink ref={ref} to={localizePath(to, language)} {...props} />;
});

export function Navigate({ to, ...props }) {
  const { language } = useI18n();
  return <RouterNavigate to={localizePath(to, language)} {...props} />;
}

export function useNavigate() {
  const navigate = useRouterNavigate();
  const { language } = useI18n();
  return useCallback((to, options) => (typeof to === 'number' ? navigate(to) : navigate(localizePath(to, language), options)), [navigate, language]);
}

// Для обычных <a href>: якоря главной (#courses) тоже ведут на версию текущего языка.
export function useLocalizedHref() {
  const { language } = useI18n();
  return useCallback(to => localizePath(to, language), [language]);
}

// Адрес страницы без языка: '/de/tutor' → '/tutor'. Нужен там, где код сравнивает, какая страница открыта.
export function usePagePath() {
  return splitLanguagePath(useLocation().pathname).path;
}
