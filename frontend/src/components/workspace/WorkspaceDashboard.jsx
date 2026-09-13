import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, Plus, RefreshCw, Radio, UserPlus, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth } from '../../store/AuthProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { useWorkspace } from '../../hooks/useWorkspace.js';
import { DataTable } from '../ui/DataTable.jsx';
import { AddStudentForm, AssignHomeworkForm } from './HomeworkForms.jsx';
import { HomeworkDetail } from './HomeworkDetail.jsx';
import { ScheduleOverview } from './ScheduleOverview.jsx';
import './workspace.css';

export function WorkspaceDashboard() {
  const { user } = useAuth();
  // Подписи, статусы и даты кабинета зависят от выбранной локали.
  const { language, t } = useI18n();
  const teacher = user.role !== 'student';
  const [search, setSearch] = useSearchParams();
  const [filter, setFilter] = useState('all');
  const [activeSection, setActiveSection] = useState(search.get('homework') ? 'homework' : null);
  const [form, setForm] = useState(null);
  const [actionError, setActionError] = useState('');
  const { data, error, connected, refreshing, refresh } = useWorkspace();
  const items = data?.homework || [];
  const selected = items.find(item => item.id === search.get('homework'));
  const statusLabels = {
    assigned: t('workspace.assigned'),
    submitted: t('workspace.awaitingReview'),
    reviewed: t('workspace.reviewed'),
  };
  const workTypeLabels = { homework: t('workspace.homework'), classwork: t('workspace.classwork') };
  const emailLabels = {
    queued: t('workspace.emailPending'),
    sending: t('workspace.emailSending'),
    sent: t('workspace.emailSent'),
    failed: t('workspace.emailFailed'),
  };
  const formatDate = value => value
    ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : t('workspace.noDueDate');
  // Ссылка из email сразу открывает нужное задание, а закрытие очищает URL.
  const selectHomework = id => {
    setSearch(id ? { homework: id } : {}, { replace: true });
    if (id) setActiveSection('homework');
  };
  const closeSection = () => {
    setActiveSection(null);
    setForm(null);
    selectHomework(null);
  };
  useEffect(() => {
    if (!activeSection && !form) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeTopLayer = event => {
      if (event.key !== 'Escape') return;
      if (form) setForm(null);
      else closeSection();
    };
    // Пока окно открыто, фон не прокручивается, а Escape закрывает верхний слой.
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeTopLayer);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeTopLayer);
    };
  }, [activeSection, form]);
  const columns = [
    {
      accessorKey: 'title',
      header: t('workspace.assignmentColumn'),
      cell: ({ row }) => {
        const materialCount = [row.original.attachment, row.original.resourceUrl, row.original.zoomUrl].filter(Boolean).length;
        return <div className="workspace-title-cell">
          <button className="workspace-title-link" onClick={() => selectHomework(row.original.id)}>{row.original.title}</button>
          <small>{materialCount ? t('workspace.materialCount', { count: materialCount }) : t('workspace.textInstructions')}</small>
        </div>;
      },
    },
    { accessorKey: 'workType', header: t('workspace.typeColumn'), cell: ({ getValue }) => <span className={`work-type-badge ${getValue() || 'homework'}`}>{workTypeLabels[getValue()] || workTypeLabels.homework}</span> },
    { accessorKey: 'person', header: t(teacher ? 'header.student' : 'header.teacher'), cell: ({ row }) => (teacher ? row.original.student?.name : row.original.teacher?.name) || t('common.accountUnavailable') },
    { accessorKey: 'dueAt', header: t('workspace.dueColumn'), cell: ({ getValue }) => formatDate(getValue()) },
    { accessorKey: 'status', header: t('workspace.status'), cell: ({ getValue }) => <span className={`homework-status ${getValue()}`}>{statusLabels[getValue()]}</span> },
    { accessorKey: 'open', header: '', cell: ({ row }) => <button className="workspace-icon workspace-open-eye" title={t('workspace.homework')} aria-label={t('workspace.openHomework', { title: row.original.title })} onClick={() => selectHomework(row.original.id)}><Eye size={19} /></button> },
  ];
  const openNotification = async notification => {
    setActionError('');
    selectHomework(notification.homeworkId);
    setActiveSection('homework');
    if (!notification.readAt) {
      try { await apiRequest(`/workspace/notifications/${notification.id}/read`, { method: 'PATCH' }); await refresh(); }
      catch (error) { setActionError(error.message); }
    }
  };

  // Отдельный класс позволяет улучшать teacher-интерфейс, не меняя кабинет ученика.
  return <main className={`learning-workspace ${teacher ? 'teacher-workspace' : 'student-workspace'}`}>
    {/* Компактная шапка кабинета оставляет внимание трём основным разделам. */}
    <section className="workspace-intro">
      <div><p className="workspace-eyebrow">{t(teacher ? 'workspace.teacher' : 'workspace.student')}</p><h1>{t('workspace.hello', { name: user.name.split(' ')[0] })}</h1></div>
      <div className="workspace-intro-status">
        <span className={`workspace-connection ${connected ? 'connected' : ''}`} role="status"><Radio size={15} />{t(connected ? 'workspace.live' : 'workspace.reconnecting')}</span>
        <button className="workspace-icon" title={t('workspace.refresh')} aria-label={t('workspace.refresh')} disabled={refreshing} onClick={refresh}><RefreshCw size={18} /></button>
      </div>
    </section>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {actionError && <p className="workspace-error" role="alert">{actionError}</p>}
    {!data && !error && <p role="status">{t('workspace.loading')}</p>}
    {/* Расписание всегда видно в обоих кабинетах до перехода в рабочие разделы. */}
    {data && <ScheduleOverview lessons={data.lessons} lessonsRemaining={data.lessonsRemaining} contacts={data.contacts} teacher={teacher} onSaved={refresh} />}
    {/* Три объёмные плитки открывают только выбранную часть кабинета. */}
    <nav className="workspace-portals" aria-label={t('workspace.sections')}>
      <button className={activeSection === 'homework' ? 'active' : ''} onClick={() => setActiveSection('homework')}>
        {/* Обложка раздела остаётся декоративной, название доступно отдельно в подписи. */}
        <img src="/images/workspace/homework.png" alt="" />
        <span className="workspace-portal-meta"><small>01</small><strong>{t('workspace.homework')}</strong><em>{t('workspace.tasks', { count: items.length })}</em></span>
      </button>
      <button className={activeSection === 'notifications' ? 'active' : ''} onClick={() => setActiveSection('notifications')}>
        <img src="/images/workspace/notifications.png" alt="" />
        <span className="workspace-portal-meta"><small>02</small><strong>{t('workspace.notifications')}</strong><em>{t('workspace.newCount', { count: data?.unreadCount ?? 0 })}</em></span>
      </button>
      <button className={activeSection === 'contacts' ? 'active' : ''} onClick={() => setActiveSection('contacts')}>
        <img src="/images/workspace/people.png" alt="" />
        <span className="workspace-portal-meta"><small>03</small><strong>{t(teacher ? 'workspace.students' : 'workspace.teachers')}</strong><em>{t('workspace.connected', { count: data?.contacts.length ?? 0 })}</em></span>
      </button>
    </nav>

    {/* Под обложками нет контента: выбранный раздел открывается отдельным рабочим окном. */}
    {activeSection && <div className="workspace-panel-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeSection(); }}>
      <section className="workspace-panel" role="dialog" aria-modal="true" aria-labelledby="workspace-panel-title">
        <header className="workspace-panel-header">
          <div className="workspace-panel-heading">
            {activeSection === 'homework' && selected && <button className="workspace-panel-back" onClick={() => selectHomework(null)} aria-label={t('workspace.backAssignments')}><ArrowLeft size={19} /></button>}
            <span>0{activeSection === 'homework' ? 1 : activeSection === 'notifications' ? 2 : 3}</span>
            <div>
              <small>{t('workspace.workspace')}</small>
              <h2 id="workspace-panel-title">{activeSection === 'homework' ? t(selected ? 'workspace.assignment' : 'workspace.homework') : activeSection === 'notifications' ? t('workspace.notifications') : t(teacher ? 'workspace.students' : 'workspace.teachers')}</h2>
            </div>
          </div>
          <button className="workspace-panel-close" onClick={closeSection} aria-label={t('workspace.closeSection')}><X size={22} /></button>
        </header>

        <div className="workspace-panel-body">
          {activeSection === 'homework' && (selected
            ? <HomeworkDetail key={selected.id} homework={selected} teacher={teacher} onSaved={refresh} />
            : <>
              <div className="workspace-section-heading">
                <p>{t('workspace.assignmentsCount', { count: items.length })}</p>
                <div className="workspace-actions">
                  <label className="workspace-filter">{t('workspace.status')}<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">{t('workspace.all')}</option>{Object.entries(statusLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}</select></label>
                  {teacher && <button className="button primary" onClick={() => setForm('homework')} disabled={!data?.contacts.length}><Plus size={18} />{t('workspace.newAssignment')}</button>}
                </div>
              </div>
              <DataTable columns={columns} data={items.filter(item => filter === 'all' || item.status === filter)} emptyMessage={data ? t('workspace.noHomework') : t('common.loading')} />
              {search.get('homework') && data && !selected && <p className="workspace-error">{t('workspace.unavailableHomework')}</p>}
            </>)}

          {activeSection === 'notifications' && <div className="workspace-inbox" aria-label={t('workspace.notifications')}>
            <div className="workspace-section-heading"><p>{t('workspace.updates')}</p><span className="workspace-unread">{data?.unreadCount ?? 0}</span></div>
            {data?.notifications.length ? <ol>{data.notifications.map(notification => <li key={notification.id} className={notification.readAt ? '' : 'unread'}>
              <button onClick={() => openNotification(notification)}><strong>{notification.title}</strong><span>{notification.message}</span><time dateTime={notification.createdAt}>{formatDate(notification.createdAt)}</time><small>{emailLabels[notification.emailStatus]}</small></button>
            </li>)}</ol> : <p>{t('workspace.noNotifications')}</p>}
          </div>}

          {activeSection === 'contacts' && <div className="workspace-contacts">
            <div className="workspace-section-heading"><p>{t('workspace.connectedPeople', { count: data?.contacts.length ?? 0, people: t(teacher ? 'workspace.students' : 'workspace.teachers').toLocaleLowerCase(language) })}</p>{teacher && <button className="button secondary" onClick={() => setForm(form === 'student' ? null : 'student')}><UserPlus size={17} />{t('workspace.addStudent')}</button>}</div>
            {teacher && form === 'student' && <AddStudentForm onSaved={async () => { await refresh(); setForm(null); }} />}
            {data?.contacts.length ? <ul>{data.contacts.map(contact => <li key={contact.id}><strong>{contact.name}</strong><span>{contact.email}</span></li>)}</ul> : <p>{t('workspace.noPeople', { people: t(teacher ? 'workspace.students' : 'workspace.teachers').toLocaleLowerCase(language) })}</p>}
          </div>}
        </div>
      </section>
    </div>}

    {/* Редактор задания остаётся отдельной сценой поверх окна Homework. */}
    {teacher && form === 'homework' && <div className="assignment-studio-backdrop" role="dialog" aria-modal="true" aria-label={t('workspace.createAssignment')} onMouseDown={event => { if (event.target === event.currentTarget) setForm(null); }}><AssignHomeworkForm contacts={data.contacts} onCancel={() => setForm(null)} onSaved={async id => { await refresh(); setForm(null); selectHomework(id); }} /></div>}
  </main>;
}
