import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowUpRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Pencil, Plus, Trash2, Undo2, UserCheck, UserX, Video, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { LessonForm } from './LessonForm.jsx';
import './lesson-calendar.css';

const startOfMonth = date => new Date(date.getFullYear(), date.getMonth(), 1);
const shiftMonth = (date, count) => new Date(date.getFullYear(), date.getMonth() + count, 1);
const pad = value => String(value).padStart(2, '0');
const dayKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const lessonEnd = lesson => new Date(lesson.startsAt).getTime() + lesson.durationMinutes * 60000;
// Урок прошёл, но учитель его не закрыл — с абонемента он ещё не списан.
const needsClosing = lesson => lesson.status === 'scheduled' && lessonEnd(lesson) < Date.now();

// Месяц всегда занимает шесть недель с понедельника, поэтому сетка не прыгает по высоте.
function monthGrid(month) {
  const offset = (month.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + index));
}

function useMonthLessons(month, version) {
  const days = useMemo(() => monthGrid(month), [month]);
  const [state, setState] = useState({ month: null, lessons: [], error: '' });
  useEffect(() => {
    const controller = new AbortController();
    const last = days[days.length - 1];
    const query = new URLSearchParams({
      from: days[0].toISOString(),
      to: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1).toISOString(),
    });
    apiRequest(`/workspace/lessons?${query}`, { signal: controller.signal })
      .then(result => setState({ month, lessons: result.lessons, error: '' }))
      .catch(error => { if (error.name !== 'AbortError') setState(current => ({ ...current, error: error.message })); });
    return () => controller.abort();
    // version меняется после каждого обновления кабинета — календарь подтягивает свежие отметки.
  }, [days, month, version]);
  const byDay = useMemo(() => state.lessons.reduce((groups, lesson) => {
    const key = dayKey(new Date(lesson.startsAt));
    (groups[key] ||= []).push(lesson);
    return groups;
  }, {}), [state.lessons]);
  return { days, byDay, lessons: state.lessons, loading: state.month !== month, error: state.error };
}

// Все запланированные уроки на два месяца вперёд — список под календарём.
const UPCOMING_DAYS = 60;
function useUpcomingLessons(version) {
  const [state, setState] = useState({ lessons: [], loaded: false });
  useEffect(() => {
    const controller = new AbortController();
    const from = new Date(Date.now() - 4 * 3600000);
    const to = new Date(Date.now() + UPCOMING_DAYS * 86400000);
    apiRequest(`/workspace/lessons?${new URLSearchParams({ from: from.toISOString(), to: to.toISOString() })}`, { signal: controller.signal })
      .then(result => setState({ lessons: result.lessons.filter(lesson => lesson.status === 'scheduled'), loaded: true }))
      .catch(error => { if (error.name !== 'AbortError') setState(current => ({ ...current, loaded: true })); });
    return () => controller.abort();
  }, [version]);
  return state;
}

function useWeekdays(language) {
  return useMemo(() => {
    const formatter = new Intl.DateTimeFormat(language, { weekday: 'short' });
    // 5 января 2026 — понедельник, от него строится шапка недели.
    return Array.from({ length: 7 }, (_, index) => formatter.format(new Date(2026, 0, 5 + index)));
  }, [language]);
}

// Мини-календарь на странице учителя: текущий месяц, дни с уроками и вход в полный календарь.
export function CalendarCard({ version, awaitingClose = 0, onOpen }) {
  const { language, t } = useI18n();
  const month = useMemo(() => startOfMonth(new Date()), []);
  const { days, byDay, lessons } = useMonthLessons(month, version);
  const weekdays = useWeekdays(language);
  const today = dayKey(new Date());
  const inMonth = lessons.filter(lesson => lesson.status !== 'cancelled' && new Date(lesson.startsAt).getMonth() === month.getMonth()).length;

  // На телефоне календарь открывается с короткой паузой, чтобы было видно, как выросла нажатая цифра.
  const pointerType = useRef('mouse');
  // Нажатая цифра открывает календарь сразу на этом дне; нажатие мимо цифр — на сегодняшнем.
  const open = event => {
    const day = event.target instanceof Element ? event.target.closest('[data-day]')?.dataset.day ?? null : null;
    const touch = pointerType.current !== 'mouse';
    pointerType.current = 'mouse';
    if (touch) setTimeout(() => onOpen(day), 260);
    else onOpen(day);
  };

  return <button type="button" className="calendar-card" onPointerDown={event => { pointerType.current = event.pointerType; }} onClick={open} aria-label={t('calendar.open')}>
    <span className="calendar-card-head">
      <small>{t('calendar.label')}</small>
      <strong>{new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(month)}</strong>
      <ArrowUpRight size={20} />
    </span>
    <span className="calendar-card-grid" aria-hidden="true">
      {weekdays.map(day => <span className="calendar-card-weekday" key={day}>{day.slice(0, 2)}</span>)}
      {days.map(day => {
        const key = dayKey(day);
        const active = byDay[key]?.some(lesson => lesson.status !== 'cancelled');
        return <span key={key} data-day={key} className={['calendar-card-day', day.getMonth() !== month.getMonth() && 'outside', key === today && 'today', active && 'busy'].filter(Boolean).join(' ')}>{day.getDate()}</span>;
      })}
    </span>
    <span className="calendar-card-foot">
      <span>{t('calendar.monthLessons', { count: inMonth })}</span>
      {awaitingClose > 0 && <span className="calendar-card-alert"><AlertCircle size={14} />{t('calendar.awaitingClose', { count: awaitingClose })}</span>}
    </span>
  </button>;
}

// Полный календарь открывается отдельным окном: сетка месяца слева, уроки выбранного дня справа.
// initialDay — день (YYYY-MM-DD), на который нажали в мини-календаре; без него окно открывается на сегодня.
export function CalendarWindow({ teacher, contacts = [], balances = [], version, initialDay = null, onSaved, onClose }) {
  const { language, t } = useI18n();
  const [month, setMonth] = useState(() => startOfMonth(initialDay ? new Date(`${initialDay}T00:00`) : new Date()));
  const [selected, setSelected] = useState(() => initialDay || dayKey(new Date()));
  const [planStartsAt, setPlanStartsAt] = useState(null);
  const [actionError, setActionError] = useState('');
  const [busyLesson, setBusyLesson] = useState(null);
  // Урок, открытый на правку в форме.
  const [editingLesson, setEditingLesson] = useState(null);
  const { days, byDay, lessons, loading, error } = useMonthLessons(month, version);
  const upcoming = useUpcomingLessons(version);
  const bodyRef = useRef(null);
  const weekdays = useWeekdays(language);
  const today = dayKey(new Date());
  const timeFormatter = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' });
  const selectedDate = new Date(`${selected}T00:00`);
  const dayLessons = byDay[selected] || [];
  const statusLabels = {
    scheduled: t('calendar.statusScheduled'),
    completed: t('calendar.statusCompleted'),
    cancelled: t('calendar.statusCancelled'),
  };
  const monthLessons = lessons.filter(lesson => new Date(lesson.startsAt).getMonth() === month.getMonth());
  const summary = {
    scheduled: monthLessons.filter(lesson => lesson.status === 'scheduled' && !needsClosing(lesson)).length,
    completed: monthLessons.filter(lesson => lesson.status === 'completed').length,
    awaiting: monthLessons.filter(needsClosing).length,
  };

  // Фон не прокручивается всё время, пока открыт календарь, включая форму нового урока поверх него.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);
  useEffect(() => {
    const onKey = event => {
      if (event.key !== 'Escape') return;
      if (planStartsAt) setPlanStartsAt(null);
      else if (editingLesson) setEditingLesson(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [planStartsAt, editingLesson, onClose]);

  const goToMonth = next => {
    setMonth(next);
    const now = new Date();
    setSelected(dayKey(next.getMonth() === now.getMonth() && next.getFullYear() === now.getFullYear() ? now : next));
  };
  const selectDay = day => {
    setSelected(dayKey(day));
    if (day.getMonth() !== month.getMonth()) setMonth(startOfMonth(day));
  };
  // Урок из списка ниже открывает свой день в календаре и возвращает окно наверх.
  const showLessonDay = lesson => {
    const day = new Date(lesson.startsAt);
    setSelected(dayKey(day));
    setMonth(startOfMonth(day));
    bodyRef.current?.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  // На сегодня форма предлагает ближайший целый час, на другие дни — 10:00.
  const openPlanner = () => {
    const now = new Date();
    const hour = selected === today ? Math.min(now.getHours() + 1, 23) : 10;
    setPlanStartsAt(`${selected}T${pad(hour)}:00`);
  };
  const lessonDate = lesson => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(lesson.startsAt));
  // Общий обработчик кнопок урока: запрос, обновление, ошибка под заголовком дня.
  const runLesson = async (id, request) => {
    setActionError('');
    setBusyLesson(id);
    try {
      await request();
      await onSaved();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyLesson(null);
    }
  };
  // Ученик не пришёл: урок закрывается как проведённый (списывается), но зачёркнут.
  const markNoShow = lesson => {
    if (!window.confirm(t('calendar.confirmNoShow', { date: lessonDate(lesson) }))) return;
    runLesson(lesson.id, () => apiRequest(`/workspace/lessons/${lesson.id}/status`, { method: 'PATCH', body: { status: 'completed', noShow: true } }));
  };
  const toggleNoShow = lesson => runLesson(lesson.id, () => apiRequest(`/workspace/lessons/${lesson.id}/no-show`, { method: 'PATCH', body: { noShow: !lesson.noShow } }));
  const deleteLesson = lesson => {
    const question = t('calendar.confirmDelete', { date: lessonDate(lesson) }) + (lesson.status === 'completed' && lesson.paidFromPackage ? ' ' + t('calendar.confirmRefund') : '');
    if (!window.confirm(question)) return;
    runLesson(lesson.id, () => apiRequest(`/workspace/lessons/${lesson.id}`, { method: 'DELETE' }));
  };
  const closeLesson = async (id, status) => {
    setActionError('');
    setBusyLesson(id);
    try {
      await apiRequest(`/workspace/lessons/${id}/status`, { method: 'PATCH', body: { status } });
      await onSaved();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyLesson(null);
    }
  };
  // Исправление ошибочной отметки: проведённый урок возвращается на абонемент, отменённый засчитывается.
  const correctLesson = async (lesson, status) => {
    const date = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(lesson.startsAt));
    const question = status === 'cancelled'
      ? t('calendar.confirmNotHeld', { date }) + (lesson.paidFromPackage ? ' ' + t('calendar.confirmRefund') : '')
      : t('calendar.confirmHeld', { date });
    if (!window.confirm(question)) return;
    setActionError('');
    setBusyLesson(lesson.id);
    try {
      await apiRequest(`/workspace/lessons/${lesson.id}/correction`, { method: 'PATCH', body: { status } });
      await onSaved();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyLesson(null);
    }
  };
  const balanceHint = lesson => {
    if (!teacher) return null;
    const balance = balances.find(item => item.counterpart.id === lesson.student?.id);
    if (!balance) return null;
    return balance.remaining > 0
      ? <span className="calendar-lesson-balance">{t('calendar.balanceLeft', { count: balance.remaining })}</span>
      : <span className="calendar-lesson-balance empty">{t('calendar.balanceEmpty')}</span>;
  };

  // Форма урока рендерится рядом с окном, а не внутри размытого фона: backdrop-filter сбил бы её fixed-позицию.
  return <><div className="workspace-panel-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="workspace-panel calendar-window" role="dialog" aria-modal="true" aria-labelledby="calendar-title">
      <header className="workspace-panel-header calendar-window-header">
        <div className="workspace-panel-heading">
          <span className="workspace-panel-index"><CalendarDays size={30} /></span>
          <div>
            <small>{t('calendar.label')}</small>
            <h2 id="calendar-title">{new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(month)}</h2>
          </div>
        </div>
        <div className="calendar-nav">
          <button type="button" className="workspace-panel-back" onClick={() => goToMonth(shiftMonth(month, -1))} aria-label={t('calendar.previous')}><ChevronLeft size={19} /></button>
          <button type="button" className="calendar-today" onClick={() => goToMonth(startOfMonth(new Date()))}>{t('calendar.today')}</button>
          <button type="button" className="workspace-panel-back" onClick={() => goToMonth(shiftMonth(month, 1))} aria-label={t('calendar.next')}><ChevronRight size={19} /></button>
          <button type="button" className="workspace-panel-close" onClick={onClose} aria-label={t('common.close')}><X size={22} /></button>
        </div>
      </header>

      <div className="calendar-body" ref={bodyRef}>
        <div className="calendar-top">
        <div className="calendar-month">
          <p className="calendar-summary" aria-live="polite">
            <span><i className="scheduled" />{t('calendar.summaryScheduled', { count: summary.scheduled })}</span>
            <span><i className="completed" />{t('calendar.summaryCompleted', { count: summary.completed })}</span>
            {summary.awaiting > 0 && <span><i className="awaiting" />{t('calendar.summaryAwaiting', { count: summary.awaiting })}</span>}
          </p>
          <div className={`calendar-grid ${loading ? 'loading' : ''}`}>
            {weekdays.map(day => <span className="calendar-weekday" aria-hidden="true" key={day}>{day}</span>)}
            {days.map(day => {
              const key = dayKey(day);
              const items = byDay[key] || [];
              const classes = ['calendar-day', day.getMonth() !== month.getMonth() && 'outside', key === today && 'today', key === selected && 'selected', key < today && 'past'];
              return <button type="button" key={key} className={classes.filter(Boolean).join(' ')} aria-pressed={key === selected} onClick={() => selectDay(day)}
                aria-label={`${new Intl.DateTimeFormat(language, { dateStyle: 'full' }).format(day)} — ${t('calendar.dayLessons', { count: items.length })}`}>
                <span className="calendar-day-number">{day.getDate()}</span>
                <span className="calendar-day-lessons">
                  {items.slice(0, 2).map(lesson => {
                    const counterpart = teacher ? lesson.student : lesson.teacher;
                    return <span key={lesson.id} className={`calendar-chip ${needsClosing(lesson) ? 'awaiting' : lesson.noShow ? 'completed missed' : lesson.status}`}>
                      <b>{timeFormatter.format(new Date(lesson.startsAt))}</b> {counterpart?.name?.split(' ')[0]}
                    </span>;
                  })}
                  {items.length > 2 && <span className="calendar-chip more">{t('calendar.more', { count: items.length - 2 })}</span>}
                </span>
              </button>;
            })}
          </div>
          {error && <p className="workspace-error" role="alert">{error}</p>}
        </div>

        <aside className="calendar-agenda" aria-labelledby="calendar-agenda-title">
          <header>
            <div>
              <small>{new Intl.DateTimeFormat(language, { weekday: 'long' }).format(selectedDate)}</small>
              <h3 id="calendar-agenda-title">{new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long' }).format(selectedDate)}</h3>
            </div>
            {teacher && selected >= today && <button type="button" className="schedule-add" onClick={openPlanner} disabled={!contacts.length}><Plus size={18} /><span>{t('calendar.planHere')}</span></button>}
          </header>
          {actionError && <p className="workspace-error" role="alert">{actionError}</p>}
          {dayLessons.length ? <ol className="calendar-agenda-list">
            {dayLessons.map(lesson => {
              const startsAt = new Date(lesson.startsAt);
              const counterpart = teacher ? lesson.student : lesson.teacher;
              const state = needsClosing(lesson) ? 'awaiting' : lesson.status;
              const busy = busyLesson === lesson.id;
              return <li key={lesson.id} className={`calendar-lesson ${state}${lesson.noShow ? ' missed' : ''}`}>
                <div className="calendar-lesson-time">
                  <strong>{timeFormatter.format(startsAt)}</strong>
                  <span>{timeFormatter.format(new Date(lessonEnd(lesson)))}</span>
                </div>
                <div className="calendar-lesson-main">
                  <span className={`calendar-status ${lesson.noShow ? 'missed' : state}`}>{lesson.noShow ? t('calendar.statusMissed') : state === 'awaiting' ? t('calendar.statusAwaiting') : statusLabels[lesson.status]}</span>
                  <strong>{counterpart?.name || t('common.accountUnavailable')}</strong>
                  <span className="calendar-lesson-meta"><Clock3 size={13} />{t('schedule.minutes', { count: lesson.durationMinutes })}</span>
                  {lesson.notes && <p>{lesson.notes}</p>}
                  {lesson.status === 'completed' && <span className={`calendar-lesson-balance ${lesson.paidFromPackage ? '' : 'empty'}`}>{t(lesson.paidFromPackage ? 'calendar.fromPackage' : 'calendar.withoutPackage')}</span>}
                  {lesson.status === 'scheduled' && balanceHint(lesson)}
                  {teacher && lesson.status === 'completed' && <span className="calendar-fixes">
                    <button type="button" className="calendar-fix" disabled={busy} onClick={() => correctLesson(lesson, 'cancelled')}><Undo2 size={14} />{t('calendar.notHeld')}</button>
                    <button type="button" className="calendar-fix" disabled={busy} onClick={() => toggleNoShow(lesson)}>{lesson.noShow ? <><UserCheck size={14} />{t('calendar.attended')}</> : <><UserX size={14} />{t('calendar.noShow')}</>}</button>
                  </span>}
                  {teacher && lesson.status === 'cancelled' && startsAt <= new Date() && <button type="button" className="calendar-fix" disabled={busyLesson === lesson.id} onClick={() => correctLesson(lesson, 'completed')}><Check size={14} />{t('calendar.wasHeld')}</button>}
                </div>
                <div className="calendar-lesson-actions">
                  {lesson.zoomUrl && lesson.status === 'scheduled' && <a href={lesson.zoomUrl} target="_blank" rel="noreferrer" className="workspace-icon" title={t('schedule.openZoom')} aria-label={t('schedule.openZoom')}><Video size={17} /></a>}
                  {teacher && lesson.status === 'scheduled' && <>
                    <button type="button" className="workspace-icon" disabled={busy} title={t('schedule.complete')} aria-label={t('schedule.complete')} onClick={() => closeLesson(lesson.id, 'completed')}><Check size={17} /></button>
                    {startsAt <= new Date() && <button type="button" className="workspace-icon" disabled={busy} title={t('calendar.noShow')} aria-label={t('calendar.noShow')} onClick={() => markNoShow(lesson)}><UserX size={17} /></button>}
                    <button type="button" className="workspace-icon danger" disabled={busy} title={t('schedule.cancelLesson')} aria-label={t('schedule.cancelLesson')} onClick={() => closeLesson(lesson.id, 'cancelled')}><X size={17} /></button>
                  </>}
                  {teacher && <>
                    <button type="button" className="workspace-icon" disabled={busy} title={t('schedule.editTitle')} aria-label={t('schedule.editTitle')} onClick={() => setEditingLesson(lesson)}><Pencil size={16} /></button>
                    <button type="button" className="workspace-icon danger" disabled={busy} title={t('calendar.delete')} aria-label={t('calendar.delete')} onClick={() => deleteLesson(lesson)}><Trash2 size={16} /></button>
                  </>}
                </div>
              </li>;
            })}
          </ol> : <div className="calendar-agenda-empty"><CalendarDays size={22} /><p>{t(loading ? 'common.loading' : 'calendar.emptyDay')}</p></div>}
        </aside>
        </div>

        {/* Ниже календаря — все запланированные уроки по порядку; нажатие открывает день урока. */}
        <section className="calendar-upcoming" aria-labelledby="calendar-upcoming-title">
          <h3 id="calendar-upcoming-title">{t('calendar.upcoming')} <span>{upcoming.lessons.length}</span></h3>
          {upcoming.lessons.length ? <ol className="calendar-upcoming-list">
            {upcoming.lessons.map(lesson => {
              const startsAt = new Date(lesson.startsAt);
              const counterpart = teacher ? lesson.student : lesson.teacher;
              return <li key={lesson.id} className={`calendar-upcoming-item ${dayKey(startsAt) === selected ? 'is-selected' : ''}`}>
                <button type="button" className="calendar-upcoming-open" onClick={() => showLessonDay(lesson)}>
                  <span className="calendar-upcoming-date">
                    <strong>{startsAt.getDate()}</strong>
                    <small>{new Intl.DateTimeFormat(language, { month: 'short' }).format(startsAt)}</small>
                  </span>
                  <span className="calendar-upcoming-main">
                    <strong>{counterpart?.name || t('common.accountUnavailable')}</strong>
                    <span>{new Intl.DateTimeFormat(language, { weekday: 'long' }).format(startsAt)}, {timeFormatter.format(startsAt)}–{timeFormatter.format(new Date(lessonEnd(lesson)))}</span>
                  </span>
                </button>
                <span className="calendar-upcoming-actions">
                  {lesson.zoomUrl && <a href={lesson.zoomUrl} target="_blank" rel="noreferrer" className="workspace-icon" title={t('schedule.openZoom')} aria-label={t('schedule.openZoom')}><Video size={17} /></a>}
                  {teacher && <button type="button" className="workspace-icon" disabled={busyLesson === lesson.id} title={t('schedule.editTitle')} aria-label={t('schedule.editTitle')} onClick={() => setEditingLesson(lesson)}><Pencil size={16} /></button>}
                  {teacher && <button type="button" className="workspace-icon danger" disabled={busyLesson === lesson.id} title={t('schedule.cancelLesson')} aria-label={t('schedule.cancelLesson')} onClick={() => closeLesson(lesson.id, 'cancelled')}><X size={17} /></button>}
                </span>
              </li>;
            })}
          </ol> : <p className="calendar-upcoming-empty">{t(upcoming.loaded ? 'schedule.empty' : 'common.loading')}</p>}
        </section>
      </div>
    </section>
  </div>
  {planStartsAt && <LessonForm contacts={contacts} defaultStartsAt={planStartsAt} onClose={() => setPlanStartsAt(null)} onSaved={onSaved} />}
  {editingLesson && <LessonForm key={editingLesson.id} contacts={contacts} editing={editingLesson} onClose={() => setEditingLesson(null)} onSaved={onSaved} />}
  </>;
}
