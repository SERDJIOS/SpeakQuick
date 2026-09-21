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

// Любая основная ссылка хедера запускает общий экран загрузки перед открытием раздела.
function startPageLoading() {
  window.dispatchEvent(new Event('speakquick:loading'));
}

export function MainHeader() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  // Все подписи хедера меняются синхронно с общим языком сайта.
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuPanel = useRef(null);
  const menuButton = useRef(null);
  const platformHref = pathname === '/' ? '#platform' : '/#platform';
  // Чужая роль сначала открывает нужную форму входа, а не возвращает пользователя назад.
  const studentHref = user?.role === 'student' ? '/student' : '/login?role=student';
  const teacherHref = user && user.role !== 'student' ? '/teacher' : '/login?role=teacher';

  // В мобильном меню одновременно закрываем панель и запускаем фирменную загрузку.
  const handleMobileNavigation = () => {
    setMenuOpen(false);
    startPageLoading();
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
        <Link className="landing-brand" to="/" onClick={startPageLoading}>SpeakQuick</Link>
        <nav aria-label={t('header.navigation')}>
          <a href={platformHref} onClick={startPageLoading}><AnimatedNavLabel>{t('header.platform')}</AnimatedNavLabel></a>
          <Link to={studentHref} onClick={startPageLoading}><AnimatedNavLabel>{t('header.student')}</AnimatedNavLabel></Link>
          <Link to={teacherHref} onClick={startPageLoading}><AnimatedNavLabel>{t('header.teacher')}</AnimatedNavLabel></Link>
          <Link className="nav-login" to="/login" onClick={startPageLoading}><AnimatedNavLabel>{t('header.login')}</AnimatedNavLabel></Link>
        </nav>
        <button ref={menuButton} className="landing-menu-button" type="button" aria-label={t(menuOpen ? 'header.menuClose' : 'header.menuOpen')} aria-expanded={menuOpen} aria-controls="landing-menu" onClick={() => setMenuOpen(value => !value)}>
          {menuOpen ? <X size={30} aria-hidden="true" /> : <Menu size={32} aria-hidden="true" />}
          {/* Точка проходит по ступеням и связывает анимацию кнопки с цветом меню. */}
          <span className="landing-menu-dot" aria-hidden="true" />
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
                <Link to="/" onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.home')}</AnimatedNavLabel></Link>
                <a href={platformHref} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.platform')}</AnimatedNavLabel></a>
                <Link to={studentHref} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.student')}</AnimatedNavLabel></Link>
                <Link to={teacherHref} onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.teacher')}</AnimatedNavLabel></Link>
                <Link to="/login" onClick={handleMobileNavigation}><AnimatedNavLabel>{t('header.login')}</AnimatedNavLabel></Link>
              </nav>
              <p>{t('header.slogan')}</p>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
