import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MenuCharacterRain } from './MenuCharacterRain.jsx';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth } from '../../store/AuthProvider.jsx';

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
  const { pathname, search } = useLocation();
  const { user } = useAuth();
  // Все подписи хедера меняются синхронно с общим языком сайта.
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentHash, setCurrentHash] = useState(() => window.location.hash);
  const menuPanel = useRef(null);
  const menuButton = useRef(null);
  const platformHref = pathname === '/' ? '#platform' : '/#platform';
  // Чужая роль сначала открывает нужную форму входа, а не возвращает пользователя назад.
  const studentHref = user?.role === 'student' ? '/student' : '/login?role=student';
  const teacherHref = user && user.role !== 'student' ? '/teacher' : '/login?role=teacher';
  const loginRole = pathname === '/login' ? new URLSearchParams(search).get('role') : null;
  const activeSection = pathname === '/' && currentHash === '#platform' ? 'platform'
    : pathname === '/student' || loginRole === 'student' ? 'student'
      : pathname === '/teacher' || loginRole === 'teacher' ? 'teacher'
        : pathname === '/login' ? 'login' : null;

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
      <header className="landing-header">
        <Link className="landing-brand" to="/">SpeakQuick</Link>
        <nav aria-label={t('header.navigation')}>
          <a href={platformHref} aria-current={activeSection === 'platform' ? 'location' : undefined}><AnimatedNavLabel>{t('header.platform')}</AnimatedNavLabel></a>
          <Link to={studentHref} aria-current={activeSection === 'student' ? 'page' : undefined}><AnimatedNavLabel>{t('header.student')}</AnimatedNavLabel></Link>
          <Link to={teacherHref} aria-current={activeSection === 'teacher' ? 'page' : undefined}><AnimatedNavLabel>{t('header.teacher')}</AnimatedNavLabel></Link>
          <Link className="nav-login" to="/login" aria-current={activeSection === 'login' ? 'page' : undefined}><AnimatedNavLabel>{t('header.login')}</AnimatedNavLabel></Link>
        </nav>
        <button ref={menuButton} className="landing-menu-button" type="button" aria-label={t(menuOpen ? 'header.menuClose' : 'header.menuOpen')} aria-expanded={menuOpen} aria-controls="landing-menu" onClick={() => setMenuOpen(value => !value)}>
          <span className="landing-menu-glyph" aria-hidden="true"><Menu /><X /></span>
        </button>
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
                <Link to={studentHref} aria-current={activeSection === 'student' ? 'page' : undefined} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.student')}</AnimatedNavLabel></Link>
                <Link to={teacherHref} aria-current={activeSection === 'teacher' ? 'page' : undefined} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.teacher')}</AnimatedNavLabel></Link>
                <Link to="/login" aria-current={activeSection === 'login' ? 'page' : undefined} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.login')}</AnimatedNavLabel></Link>
              </nav>
              <p>{t('header.slogan')}</p>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
