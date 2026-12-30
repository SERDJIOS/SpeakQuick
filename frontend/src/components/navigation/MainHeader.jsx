import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MenuCharacterRain } from './MenuCharacterRain.jsx';
import { Link, useLocalizedHref, usePagePath } from '../../i18n/routing.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth, workspacePath } from '../../store/AuthProvider.jsx';
import { tutor } from '../../config/tutor.js';

// Значок Telegram (самолётик): в lucide нет логотипов брендов, поэтому свой контур.
function TelegramIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d="M21.94 4.3 18.7 19.6c-.24 1.07-.88 1.33-1.78.83l-4.93-3.63-2.38 2.29c-.26.26-.48.48-.99.48l.35-5.02 9.14-8.26c.4-.35-.09-.55-.61-.2L6.3 13.2l-4.86-1.52c-1.06-.33-1.08-1.06.22-1.57L20.66 2.9c.88-.33 1.65.2 1.28 1.4Z" />
    </svg>
  );
}

// Разделяем подпись на буквы, чтобы общая анимация хедера работала на каждой странице.
function AnimatedNavLabel({ children }) {
  return (
    <>
      <span className="nav-label" aria-hidden="true">
        {Array.from(children).map((letter, index) => (
          <span className="nav-letter" style={{ '--letter-index': index }} key={`${letter}-${index}`}>
            {letter === ' ' ? '\u00a0' : letter}
          </span>
        ))}
      </span>
      <span className="visually-hidden">{children}</span>
    </>
  );
}

export function MainHeader() {
  // Адрес без языка: '/de/tutor' → '/tutor', чтобы сравнивать страницы на любом языке.
  const pathname = usePagePath();
  const href = useLocalizedHref();
  const { user } = useAuth();
  // Все подписи хедера меняются синхронно с общим языком сайта.
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [currentHash, setCurrentHash] = useState(() => window.location.hash);
  const menuPanel = useRef(null);
  const menuButton = useRef(null);
  // Оборот логотипа запускается наведением и всегда доигрывает до конца, даже если курсор ушёл.
  const [brandTurning, setBrandTurning] = useState(false);
  const platformHref = pathname === '/' ? '#platform' : href('/#platform');
  const coursesHref = pathname === '/' ? '#courses' : href('/#courses');
  // Вошедший пользователь видит вместо «Войти» ссылку в свой кабинет.
  const accountHref = user ? workspacePath(user) : '/login';
  // В меню всегда «Войти»; вошедший пользователь по этой ссылке сразу попадает в свой кабинет.
  const accountLabel = t('header.login');
  const activeSection = pathname === '/' && currentHash === '#platform' ? 'platform'
    : (pathname === '/' && currentHash === '#courses') || pathname.startsWith('/courses/') ? 'courses'
      : pathname === '/tutor' ? 'tutor'
        : ['/login', '/student', '/teacher'].includes(pathname) ? 'account' : null;

  useEffect(() => {
    const updateHash = () => setCurrentHash(window.location.hash);
    updateHash();
    window.addEventListener('hashchange', updateHash);
    return () => window.removeEventListener('hashchange', updateHash);
  }, [pathname]);

  // При переходе из мобильного меню закрываем панель без задержки маршрута.
  const handleMobileNavigation = () => {
    setMenuOpen(false);
  };

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // После небольшой прокрутки хедер становится прозрачнее.
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    // Фокус остаётся внутри меню, фон не прокручивается, Escape возвращает к кнопке хедера.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    menuPanel.current?.querySelector('button')?.focus();
    const handleKey = event => {
      if (event.key === 'Escape') setMenuOpen(false);
      if (event.key !== 'Tab') return;
      const controls = menuPanel.current?.querySelectorAll('a[href], button');
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      menuButton.current?.focus({ preventScroll: true });
    };
  }, [menuOpen]);

  return (
    <>
      {/* Один закреплённый хедер используется на главной, у студента и у учителя. */}
      <header className={`landing-header ${scrolled ? 'is-scrolled' : ''}`}>
        <Link className="landing-brand" to="/"
          onPointerEnter={event => { if (event.pointerType === 'mouse') setBrandTurning(true); }}
          onPointerDown={event => { if (event.pointerType !== 'mouse') setBrandTurning(true); }}
          onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setBrandTurning(true); }}>
          <span className={`landing-brand-word${brandTurning ? ' is-turning' : ''}`} onAnimationEnd={() => setBrandTurning(false)}>SpeakQuick</span>
        </Link>
        <nav aria-label={t('header.navigation')}>
          <a href={platformHref} aria-current={activeSection === 'platform' ? 'location' : undefined}><AnimatedNavLabel>{t('header.platform')}</AnimatedNavLabel></a>
          <Link to="/tutor" aria-current={activeSection === 'tutor' ? 'page' : undefined}><AnimatedNavLabel>{t('header.tutor')}</AnimatedNavLabel></Link>
          <a href={coursesHref} aria-current={activeSection === 'courses' ? 'location' : undefined}><AnimatedNavLabel>{t('header.courses')}</AnimatedNavLabel></a>
          <Link className="nav-login" to={accountHref} aria-current={activeSection === 'account' ? 'page' : undefined}><AnimatedNavLabel>{accountLabel}</AnimatedNavLabel></Link>
        </nav>
        {/* Справа: написать преподавателю в Telegram и кнопка меню — одинаковые квадратные кнопки. */}
        <div className="landing-header-actions">
          {tutor.telegram && <a className="landing-menu-button landing-telegram" href={tutor.telegram} target="_blank" rel="noopener noreferrer" aria-label={t('tutor.ctaTelegram')} title={t('tutor.ctaTelegram')}><TelegramIcon /></a>}
          <button ref={menuButton} className="landing-menu-button" type="button" aria-label={t(menuOpen ? 'header.menuClose' : 'header.menuOpen')} aria-expanded={menuOpen} aria-controls="landing-menu" onClick={() => setMenuOpen(value => !value)}>
            <span className="landing-menu-glyph" aria-hidden="true"><Menu /><X /></span>
          </button>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.button className="landing-menu-backdrop" type="button" aria-label={t('header.menuClose')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenuOpen(false)} />
            <motion.aside ref={menuPanel} id="landing-menu" className="landing-menu-panel" role="dialog" aria-modal="true" aria-label={t('header.navigation')} initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
              {/* Декоративный дождь расположен за ссылками и не перехватывает нажатия. */}
              <MenuCharacterRain />
              <button className="landing-menu-close" type="button" aria-label={t('header.menuClose')} onClick={() => setMenuOpen(false)}><X size={24} /></button>
              <nav>
                <a href={platformHref} aria-current={activeSection === 'platform' ? 'location' : undefined} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.platform')}</AnimatedNavLabel></a>
                <Link to="/tutor" aria-current={activeSection === 'tutor' ? 'page' : undefined} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.tutorShort')}</AnimatedNavLabel></Link>
                <a href={coursesHref} aria-current={activeSection === 'courses' ? 'location' : undefined} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.courses')}</AnimatedNavLabel></a>
                <Link to={accountHref} aria-current={activeSection === 'account' ? 'page' : undefined} onClick={handleMobileNavigation}><AnimatedNavLabel>{accountLabel}</AnimatedNavLabel></Link>
              </nav>
              <p>{t('header.slogan')}</p>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
