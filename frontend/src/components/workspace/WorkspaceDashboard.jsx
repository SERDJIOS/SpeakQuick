import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, BookOpenCheck, Eye, FolderOpen, Pencil, Plus, UserPlus, Users, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth } from '../../store/AuthProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { useWorkspace } from '../../hooks/useWorkspace.js';
import { usePointerGlow } from '../../hooks/usePointerGlow.js';
import { DataTable } from '../ui/DataTable.jsx';
import { AddStudentForm, AssignHomeworkForm } from './HomeworkForms.jsx';
import { HomeworkDetail } from './HomeworkDetail.jsx';
import { LessonBalance } from './LessonBalance.jsx';
import { ScheduleOverview } from './ScheduleOverview.jsx';
import { WorkspaceMaterials, WorkspaceTile } from './WorkspaceTiles.jsx';
import { WordClock } from './WordClock.jsx';
import { TeacherPeople } from './WorkspacePeople.jsx';
import { MaterialForm } from './MaterialForm.jsx';
import { Avatar } from '../profile/Avatar.jsx';
import { ProfileEditor } from '../profile/ProfileEditor.jsx';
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
  // Кому отправляется новое задание: 'student:<id>' или 'group:<id>' (выбор в разделе «Ученики / Группы»).
  const [recipient, setRecipient] = useState('');
  const [actionError, setActionError] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const panelBody = useRef(null);
  const homeworkListScroll = useRef(0);
  const introRef = usePointerGlow();
  const { data, error, refresh } = useWorkspace();
  const items = data?.homework || [];
  const selected = items.find(item => item.id === search.get('homework'));
  const materialsCount = data?.materials?.length ?? 0;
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
    if (id && activeSection === 'homework' && !search.get('homework')) {
      homeworkListScroll.current = panelBody.current?.scrollTop ?? 0;
    }
    setSearch(id ? { homework: id } : {}, { replace: true });
    if (id) setActiveSection('homework');
  };
  const closeSection = () => {
    homeworkListScroll.current = 0;
    setActiveSection(null);
    setForm(null);
    selectHomework(null);
  };
  useLayoutEffect(() => {
    if (!panelBody.current) return;
    panelBody.current.scrollTop = activeSection === 'homework' && !selected ? homeworkListScroll.current : 0;
  }, [activeSection, selected?.id]);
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
    { accessorKey: 'person', header: t(teacher ? 'header.student' : 'header.teacher'), cell: ({ row }) => {
      const person = teacher ? row.original.student : row.original.teacher;
      return <span className="workspace-person"><Avatar person={person} size={28} />{person?.name || t('common.accountUnavailable')}</span>;
    } },
    { accessorKey: 'dueAt', header: t('workspace.dueColumn'), cell: ({ getValue }) => formatDate(getValue()) },
    { accessorKey: 'status', header: t('workspace.status'), cell: ({ getValue }) => <span className={`homework-status ${getValue()}`}>{statusLabels[getValue()]}</span> },
    { accessorKey: 'open', header: '', cell: ({ row }) => <button className="workspace-icon workspace-open-eye" title={t('workspace.homework')} aria-label={t('workspace.openHomework', { title: row.original.title })} onClick={() => selectHomework(row.original.id)}><Eye size={19} /></button> },
  ];
  const openNotification = async notification => {
    setActionError('');
    // Уведомление о пробном уроке не связано с домашним заданием — оно просто отмечается прочитанным.
    if (notification.homeworkId) {
      selectHomework(notification.homeworkId);
      setActiveSection('homework');
    } else if (notification.materialId && !teacher) {
      setActiveSection('materials');
    }
    if (!notification.readAt) {
      try { await apiRequest(`/workspace/notifications/${notification.id}/read`, { method: 'PATCH' }); await refresh(); }
      catch (error) { setActionError(error.message); }
    }
  };

  // Отдельный класс позволяет улучшать teacher-интерфейс, не меняя кабинет ученика.
  return <main className={`learning-workspace ${teacher ? 'teacher-workspace' : 'student-workspace'}`}>
    {/* Тёмная шапка повторяет hero главной страницы: моно-подпись, крупное приветствие и дата. */}
    <section ref={introRef} className="workspace-intro pointer-glow">
      <div className="workspace-intro-person">
        {/* Своё фото открывает редактор профиля: его же видит собеседник в расписании и абонементах. */}
        <button type="button" className="workspace-intro-avatar" onClick={() => setProfileOpen(true)} title={t('profile.edit')} aria-label={t('profile.edit')}>
          <Avatar person={user} size={104} />
          <span className="workspace-intro-avatar-edit" aria-hidden="true"><Pencil size={16} /></span>
        </button>
        <div>
          <p className="workspace-eyebrow">SpeakQuick / {t(teacher ? 'workspace.teacher' : 'workspace.student')}</p>
          <h1>{t('workspace.hello', { name: user.name.split(' ')[0] })}</h1>
          <p className="workspace-intro-date">{new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
        </div>
      </div>
      {/* Справа в шапке — часы из слов в реальном времени. */}
      <WordClock />
    </section>
    {error && data && <p className="workspace-error" role="alert">{error}</p>}
    {actionError && <p className="workspace-error" role="alert">{actionError}</p>}
    {/* Расписание всегда видно в обоих кабинетах до перехода в рабочие разделы. */}
    {data
      ? <>
        <ScheduleOverview lessons={data.lessons} lessonsScheduled={data.lessonsScheduled} lessonsAwaitingClose={data.lessonsAwaitingClose}
          balances={data.balances} contacts={data.contacts} teacher={teacher} version={data} onSaved={refresh} />
        {/* Абонементы и остаток уроков видны сразу, без перехода в разделы. */}
        <LessonBalance balances={data.balances} contacts={data.contacts} teacher={teacher} onSaved={refresh} />
      </>
      : <section className="schedule-overview schedule-overview-loading" role={error ? 'alert' : 'status'}>{error || t('workspace.loading')}</section>}
    {/* Три объёмные плитки открывают только выбранную часть кабинета. */}
    <nav className="workspace-portals workspace-tiles" aria-label={t('workspace.sections')}>
      <WorkspaceTile index={1} icon={BookOpenCheck} title={t('workspace.homework')} meta={t('workspace.tasks', { count: items.length })} active={activeSection === 'homework'} onOpen={() => setActiveSection('homework')} />
      <WorkspaceTile index={2} icon={Bell} title={t('workspace.notifications')} meta={t('workspace.newCount', { count: data?.unreadCount ?? 0 })} active={activeSection === 'notifications'} onOpen={() => setActiveSection('notifications')} />
      {/* Ученику третьим разделом нужны материалы уроков, учителю — список учеников. */}
      {teacher
        ? <WorkspaceTile index={3} icon={Users} title={t('workspace.studentsGroups')} meta={t('workspace.peopleMeta', { students: data?.contacts.length ?? 0, groups: data?.groups?.length ?? 0 })} active={activeSection === 'contacts'} onOpen={() => setActiveSection('contacts')} />
        : <WorkspaceTile index={3} icon={FolderOpen} title={t('workspace.materials')} meta={t('workspace.materialsCount', { count: materialsCount })} active={activeSection === 'materials'} onOpen={() => setActiveSection('materials')} />}
    </nav>

    {/* Под обложками нет контента: выбранный раздел открывается отдельным рабочим окном. */}
    {activeSection && <div className="workspace-panel-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeSection(); }}>
      <section className="workspace-panel" role="dialog" aria-modal="true" aria-labelledby="workspace-panel-title">
        <header className="workspace-panel-header">
          <div className="workspace-panel-heading">
            {activeSection === 'homework' && <span className="workspace-panel-back-slot">
              {selected && <button className="workspace-panel-back" onClick={() => selectHomework(null)} aria-label={t('workspace.backAssignments')}><ArrowLeft size={19} /></button>}
            </span>}
            <span className="workspace-panel-index">0{activeSection === 'homework' ? 1 : activeSection === 'notifications' ? 2 : 3}</span>
            <div>
              <small>{t('workspace.workspace')}</small>
              <h2 id="workspace-panel-title">{activeSection === 'homework' ? t(selected ? 'workspace.assignment' : 'workspace.homework') : activeSection === 'notifications' ? t('workspace.notifications') : activeSection === 'materials' ? t('workspace.materials') : t(teacher ? 'workspace.studentsGroups' : 'workspace.teachers')}</h2>
            </div>
          </div>
          <button className="workspace-panel-close" onClick={closeSection} aria-label={t('workspace.closeSection')}><X size={22} /></button>
        </header>

        <div className="workspace-panel-body" ref={panelBody}>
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

          {activeSection === 'materials' && <WorkspaceMaterials materials={data?.materials ?? []} />}

          {activeSection === 'contacts' && teacher && <TeacherPeople contacts={data?.contacts ?? []} groups={data?.groups ?? []} materials={data?.materials ?? []} onChanged={refresh}
            onSend={(target, kind) => { setRecipient(target); setForm(kind); }} />}
          {activeSection === 'contacts' && !teacher && <div className="workspace-contacts">
            <div className="workspace-section-heading"><p>{t('workspace.connectedPeople', { count: data?.contacts.length ?? 0, people: t(teacher ? 'workspace.students' : 'workspace.teachers').toLocaleLowerCase(language) })}</p>{teacher && <button className="button secondary" onClick={() => setForm(form === 'student' ? null : 'student')}><UserPlus size={17} />{t('workspace.addStudent')}</button>}</div>
            {teacher && form === 'student' && <AddStudentForm onSaved={async () => { await refresh(); setForm(null); }} />}
            {data?.contacts.length ? <ul>{data.contacts.map(contact => <li key={contact.id}><strong>{contact.name}</strong><span>{contact.email}</span></li>)}</ul> : <p>{t('workspace.noPeople', { people: t(teacher ? 'workspace.students' : 'workspace.teachers').toLocaleLowerCase(language) })}</p>}
          </div>}
        </div>
      </section>
    </div>}

    {/* Абонемент, выбранный на главной до входа, оформляется сразу после попадания в кабинет. */}

    {/* Редактор задания остаётся отдельной сценой поверх окна Homework. */}
    {teacher && form === 'homework' && <div className="assignment-studio-backdrop" role="dialog" aria-modal="true" aria-label={t('workspace.createAssignment')} onMouseDown={event => { if (event.target === event.currentTarget) setForm(null); }}><AssignHomeworkForm contacts={data.contacts} groups={data.groups ?? []} initialRecipient={recipient} onCancel={() => { setForm(null); setRecipient(''); }} onSaved={async id => { await refresh(); setForm(null); setRecipient(''); setActiveSection('homework'); selectHomework(id); }} /></div>}
    {teacher && form === 'material' && <div className="assignment-studio-backdrop" role="dialog" aria-modal="true" aria-label={t('materialForm.title')} onMouseDown={event => { if (event.target === event.currentTarget) { setForm(null); setRecipient(''); } }}><MaterialForm contacts={data.contacts} groups={data.groups ?? []} initialRecipient={recipient} onCancel={() => { setForm(null); setRecipient(''); }} onSaved={async () => { await refresh(); setForm(null); setRecipient(''); }} /></div>}
    {profileOpen && <ProfileEditor onClose={closeProfile} />}
  </main>;
}
