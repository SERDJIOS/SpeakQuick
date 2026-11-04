import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, BadgeCheck, BookOpen, LogIn, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../store/AuthProvider.jsx';
// Тот же файл каталога, что у сервера: цены видны сразу, даже пока сервер просыпается.
import { getCatalog } from '../../../../backend/src/config/course-catalog.js';
import './course-purchase.css';

const INTENT_KEY = 'speakquick_purchase_intent';

// Выбор гостя переживает регистрацию: кабинет ученика откроет то же окно с тем же пакетом.
export function savePurchaseIntent(intent) {
  try { sessionStorage.setItem(INTENT_KEY, JSON.stringify(intent)); } catch { /* приватный режим */ }
}
function readPurchaseIntent() {
  try { return JSON.parse(sessionStorage.getItem(INTENT_KEY) || 'null'); } catch { return null; }
}
function clearPurchaseIntent() {
  try { sessionStorage.removeItem(INTENT_KEY); } catch { /* приватный режим */ }
}

export const BUNDLED_CATALOG = getCatalog();

// Ответ сервера заменяет встроенный каталог; при оформлении заказа цену всё равно считает сервер.
export function loadCatalog(signal) {
  return apiRequest('/catalog', { signal });
}

export function CoursePurchase({ course, initialLessons, onClose, onPurchased }) {
  const { language, t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState(initialLessons || course.plans[0].lessons);
  const [state, setState] = useState({ status: 'idle', error: '' });
  const plan = course.plans.find(item => item.lessons === lessons) || course.plans[0];
  const money = (value, currency) => new Intl.NumberFormat(language, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
  const title = `${t('landing.' + course.language)} ${course.level}`;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const continueAsGuest = path => {
    savePurchaseIntent({ language: course.language, level: course.level, lessons: plan.lessons });
    navigate(path);
  };
  const order = async () => {
    setState({ status: 'sending', error: '' });
    try {
      await apiRequest('/workspace/purchases', { method: 'POST', body: { language: course.language, level: course.level, lessons: plan.lessons } });
      setState({ status: 'done', error: '' });
      await onPurchased?.();
    } catch (error) {
      setState({ status: 'idle', error: error.message });
    }
  };

  // Портал выводит окно поверх всей страницы, независимо от липкой галереи курсов.
  return createPortal(<div className="course-purchase-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="course-purchase" role="dialog" aria-modal="true" aria-labelledby="course-purchase-title">
      <header className={`course-purchase-hero course-purchase-hero--${course.language}`}>
        <div>
          <span>{t('purchase.eyebrow')}</span>
          <h2 id="course-purchase-title">{title}</h2>
          <p>{t('courses.goal' + course.level)}</p>
        </div>
        <BookOpen size={40} strokeWidth={1.4} aria-hidden="true" />
        <button type="button" className="course-purchase-close" onClick={onClose} aria-label={t('common.close')}><X size={20} /></button>
      </header>

      {state.status === 'done' ? <div className="course-purchase-done" role="status">
        <BadgeCheck size={34} />
        <h3>{t('purchase.doneTitle')}</h3>
        <p>{t('purchase.doneText', { count: plan.lessons, price: money(plan.price, plan.currency) })}</p>
        <div className="course-purchase-actions">
          {onPurchased
            ? <button type="button" className="button primary" onClick={onClose}>{t('purchase.toBalance')}<ArrowRight size={17} /></button>
            : <button type="button" className="button primary" onClick={() => navigate('/student')}>{t('purchase.toWorkspace')}<ArrowRight size={17} /></button>}
        </div>
      </div> : <>
        <fieldset className="course-purchase-plans">
          <legend>{t('purchase.choose')}</legend>
          <div className="course-purchase-plan-grid">
          {course.plans.map(item => <label key={item.lessons} className={item.lessons === plan.lessons ? 'active' : ''}>
            <input type="radio" name="course-plan" value={item.lessons} checked={item.lessons === plan.lessons} onChange={() => setLessons(item.lessons)} />
            <strong>{item.lessons}</strong>
            <span>{t('purchase.lessons')}</span>
            <b>{money(item.price, item.currency)}</b>
            <small>{t('purchase.perLesson', { price: money(item.price / item.lessons, item.currency) })}</small>
          </label>)}
          </div>
        </fieldset>

        <footer className="course-purchase-footer">
          <p>{t(user?.role === 'student' ? 'purchase.howItWorks' : user ? 'purchase.teacherNote' : 'purchase.guestNote')}</p>
          {state.error && <p className="course-purchase-error" role="alert">{state.error}</p>}
          <div className="course-purchase-actions">
            {!user && <>
              <button type="button" className="button secondary" onClick={() => continueAsGuest('/login?role=student')}><LogIn size={17} />{t('purchase.haveAccount')}</button>
              <button type="button" className="button primary" onClick={() => continueAsGuest('/register')}>{t('purchase.registerAndOrder')}<ArrowRight size={17} /></button>
            </>}
            {user?.role === 'student' && <button type="button" className="button primary" disabled={state.status === 'sending'} onClick={order}>
              {t(state.status === 'sending' ? 'purchase.sending' : 'purchase.order', { price: money(plan.price, plan.currency) })}<ArrowRight size={17} />
            </button>}
          </div>
        </footer>
      </>}
    </section>
  </div>, document.body);
}

// В кабинете ученика доводит до конца выбор, сделанный до регистрации или входа.
export function PendingPurchase({ onPurchased }) {
  // Намерение стирается только после закрытия окна, чтобы двойной вызов StrictMode его не потерял.
  const [intent] = useState(readPurchaseIntent);
  const [course, setCourse] = useState(null);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!intent) return undefined;
    const controller = new AbortController();
    const pick = catalog => setCourse(catalog.courses.find(item => item.language === intent.language && item.level === intent.level) || null);
    pick(BUNDLED_CATALOG);
    loadCatalog(controller.signal).then(pick).catch(() => {});
    return () => controller.abort();
  }, [intent]);
  if (!course || closed) return null;
  const close = () => { clearPurchaseIntent(); setClosed(true); };
  const purchased = async () => { clearPurchaseIntent(); await onPurchased(); };
  return <CoursePurchase course={course} initialLessons={intent.lessons} onPurchased={purchased} onClose={close} />;
}
