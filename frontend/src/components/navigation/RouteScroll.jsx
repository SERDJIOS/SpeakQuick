import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { splitLanguagePath } from '../../i18n/paths.js';

const FORM_PAGES = ['/register', '/login', '/forgot-password'];

// Переходы по сайту: новая страница открывается сверху, а на страницах входа и регистрации
// экран сам подводит к форме, форма «въезжает» с зелёной подсветкой и получает фокус.
// Зависимость от location.key — повторный клик по той же ссылке тоже срабатывает.
// Внутри кабинета окна (задание, уведомление, раздел) меняют только параметры адреса (?homework=…):
// это не новая страница, поэтому прокрутка остаётся там, где человек был.
export function RouteScroll() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef({ pathname: location.pathname, search: location.search });

  useEffect(() => {
    const before = previous.current;
    previous.current = { pathname: location.pathname, search: location.search };
    const page = splitLanguagePath(location.pathname).path;
    // Сменили только язык (/ru/tutor → /de/tutor) — это та же страница, прокрутка остаётся на месте.
    if (before.pathname !== location.pathname && splitLanguagePath(before.pathname).path === page && before.search === location.search) return undefined;
    // Кнопки «назад/вперёд» браузер прокручивает сам.
    if (navigationType === 'POP') return undefined;
    // Та же страница, поменялись только параметры или адрес заменён окном (открыли или закрыли окно) —
    // прокрутку не трогаем.
    const samePage = !location.hash && before.pathname === location.pathname;
    if (samePage && (navigationType === 'REPLACE' || before.search !== location.search)) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer = 0;
    let frame = 0;

    if (location.hash) {
      // Якорь (#courses и т.п.): ждём, пока блок появится, и плавно едем к нему.
      let tries = 0;
      const seek = () => {
        const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        else if (tries++ < 30) frame = requestAnimationFrame(seek);
      };
      seek();
      return () => cancelAnimationFrame(frame);
    }

    if (!FORM_PAGES.includes(page)) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return undefined;
    }

    frame = requestAnimationFrame(() => {
      const form = document.querySelector('.auth-card');
      if (!form) { window.scrollTo({ top: 0, behavior: 'instant' }); return; }
      const box = form.getBoundingClientRect();
      const header = document.querySelector('.landing-header')?.offsetHeight ?? 80;
      const top = Math.max(0, window.scrollY + box.top - header - 16);
      window.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' });
      // Перезапуск анимации даже при повторном клике по той же ссылке.
      form.classList.remove('is-arriving');
      void form.offsetWidth;
      form.classList.add('is-arriving');
      // На компьютере курсор сразу в первом поле; на телефоне не открываем клавиатуру без спроса.
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        timer = window.setTimeout(() => form.querySelector('input:not([type="hidden"])')?.focus({ preventScroll: true }), reduced ? 0 : 650);
      }
    });
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, [location.key, location.pathname, location.search, location.hash, navigationType]);

  return null;
}
