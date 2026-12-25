import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, BookOpenCheck, NotebookPen, Pencil, Plus, UserPlus, Users, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth } from '../../store/AuthProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { useWorkspace } from '../../hooks/useWorkspace.js';
import { usePointerGlow } from '../../hooks/usePointerGlow.js';
import { AddStudentForm } from './HomeworkForms.jsx';
import { HomeworkDetail } from './HomeworkDetail.jsx';
import { HomeworkList } from './HomeworkList.jsx';
import { NotificationList } from './NotificationList.jsx';
import { StudentPath } from './StudentPath.jsx';
import { LessonBalance } from './LessonBalance.jsx';
import { ScheduleOverview } from './ScheduleOverview.jsx';
import { WorkspaceMaterials, WorkspaceTile } from './WorkspaceTiles.jsx';
import { WordClock } from './WordClock.jsx';
import { TeacherPeople } from './WorkspacePeople.jsx';
import { SendForm } from './SendForm.jsx';
import { HomeworkStudents } from './HomeworkStudents.jsx';
import { StudentHistory } from './StudentHistory.jsx';
import { Avatar } from '../profile/Avatar.jsx';
import { ProfileEditor } from '../profile/ProfileEditor.jsx';
import './workspace.css';

export function WorkspaceDashboard() {
  const { user } = useAuth();
  // Подписи, статусы и даты кабинета зависят от выбранной локали.
  const { language, t } = useI18n();
  const teacher = user.role !== 'student';
  const [search, setSearch] = useSearchParams();
  const [activeSection, setActiveSection] = useState(search.get('homework') || search.get('student') ? 'homework' : null);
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
  // Задания одного ученика (только у учителя): ученики кабинета и те, у кого остались задания.
  const studentId = teacher ? search.get('student') : null;
  const studentChips = (() => {
    if (!teacher) return [];
    const byId = new Map((data?.contacts || []).map(person => [person.id, { person, count: 0, review: 0, linked: true }]));
    for (const item of items) {
      if (!item.student) continue;
      const entry = byId.get(item.student.id) || { person: item.student, count: 0, review: 0, former: true };
      entry.count += 1;
      if (item.status === 'submitted') entry.review += 1;
      byId.set(item.student.id, entry);
    }
    return [...byId.values()].filter(entry => !entry.former || entry.count);
  })();
  const studentPerson = studentChips.find(entry => entry.person.id === studentId)?.person;
  // Фильтр карточек «Истории» живёт здесь: открыл задание, вернулся — выбранный фильтр на месте.
  const [historyFilter, setHistoryFilter] = useState('all');
  useEffect(() => { setHistoryFilter('all'); }, [studentId]);
  // У ученика классная работа живёт в своём разделе (третья плитка), домашняя — в первом.
  const isClasswork = item => item?.workType === 'classwork';
  const homeworkItems = teacher ? items : items.filter(item => !isClasswork(item));
  const classworkItems = teacher ? [] : items.filter(isClasswork);
  const sectionOf = item => (!teacher && isClasswork(item) ? 'materials' : 'homework');
  // Что нового в каждом разделе — по непрочитанным уведомлениям. Плитка с новым подсвечивается.
  const unread = (data?.notifications || []).filter(item => !item.readAt);
  const workOf = notification => items.find(item => item.id === notification.homeworkId);
  // Считаются задания и материалы с новым, а не уведомления: у одного задания их бывает несколько.
  const distinct = list => new Set(list.map(item => item.homeworkId || item.materialId)).size;
  const homeworkNews = distinct(unread.filter(item => item.homeworkId && sectionOf(workOf(item)) === 'homework'));
  // Классная работа: новые классные задания и материалы от учителя.
  const materialsNews = teacher ? 0 : distinct(unread.filter(item => item.materialId || (item.homeworkId && sectionOf(workOf(item)) === 'materials')));
  const notificationsNews = data?.unreadCount ?? 0;
  // Заявки новых учеников горят, пока учитель их не добавит или не скроет.
  const peopleNews = teacher ? data?.studentRequests?.length ?? 0 : 0;
  const statusLabels = {
    assigned: t('workspace.assigned'),
    submitted: t('workspace.awaitingReview'),
    reviewed: t('workspace.reviewed'),
  };
  const workTypeLabels = { homework: t('workspace.homework'), classwork: t('workspace.classwork') };
  const gradeLabels = { excellent: t('grade.excellent'), good: t('grade.good'), needs_practice: t('grade.needsPractice') };
  const formatDate = value => value
    ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : t('workspace.noDueDate');
  // Ссылка из email сразу открывает нужное задание, а закрытие очищает URL.
  const selectHomework = id => {
    if (id && activeSection === 'homework' && !search.get('homework')) {
      homeworkListScroll.current = panelBody.current?.scrollTop ?? 0;
    }
    // Задание, открытое из истории ученика, возвращает «назад» в эту историю.
    const student = search.get('student');
    setSearch({ ...(student ? { student } : {}), ...(id ? { homework: id } : {}) }, { replace: true });
    if (id) setActiveSection(sectionOf(items.find(item => item.id === id)));
  };
  const openStudent = id => {
    homeworkListScroll.current = panelBody.current?.scrollTop ?? 0;
    setSearch(id ? { student: id } : {}, { replace: true });
    setActiveSection('homework');
  };
  const closeSection = () => {
    homeworkListScroll.current = 0;
    setActiveSection(null);
    setForm(null);
    setSearch({}, { replace: true });
  };
  useLayoutEffect(() => {
    if (!panelBody.current) return;
    // Общий список возвращается на прежнее место; история ученика и задание открываются сверху.
    panelBody.current.scrollTop = activeSection === 'homework' && !selected && !studentId ? homeworkListScroll.current : 0;
  }, [activeSection, selected?.id, studentId]);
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
  const openNotification = async notification => {
    setActionError('');
    // Уведомление о пробном уроке не связано с домашним заданием — оно просто отмечается прочитанным.
    if (notification.homeworkId) {
      selectHomework(notification.homeworkId);
    } else if (notification.materialId && !teacher) {
      setActiveSection('materials');
    } else if (teacher && ['trial_booked', 'course_booked', 'student_registered'].includes(notification.type)) {
      // Новая запись — ученик уже в разделе «Ученики / Группы».
      setActiveSection('contacts');
    }
    await readNotification(notification);
  };
  // Любое действие с уведомлением сразу обновляет кабинет; ошибка показывается над разделами.
  const notificationRequest = async (path, method) => {
    setActionError('');
    try { await apiRequest(path, { method }); await refresh(); }
    catch (error) { setActionError(error.message); }
  };
  const readNotification = async notification => {
    if (!notification.readAt) await notificationRequest(`/workspace/notifications/${notification.id}/read`, 'PATCH');
  };
  // Открыл задание или материалы — новое по ним просмотрено: уведомления отмечаются прочитанными,
  // и подсветка плитки гаснет. Уже отправленные отметки не повторяются, пока идёт обновление.
  // Ссылка из письма открывает раздел задания: классная работа ученика — в «Классной работе».
  useEffect(() => {
    if (selected && activeSection === 'homework' && sectionOf(selected) === 'materials') setActiveSection('materials');
  }, [selected?.id, activeSection]);
  // Открыл «Уведомления» — всё непрочитанное считается просмотренным, и счётчик на плитке обнуляется.
  // То, что было новым в этот заход, остаётся выделенным в списке, пока раздел открыт.
  const [freshNotifications, setFreshNotifications] = useState(() => new Set());
  const markingAll = useRef(false);
  useEffect(() => {
    if (activeSection !== 'notifications') { setFreshNotifications(new Set()); return; }
    if (!(data?.unreadCount > 0) || markingAll.current) return;
    setFreshNotifications(previous => new Set([...previous, ...unread.map(item => item.id)]));
    markingAll.current = true;
    apiRequest('/workspace/notifications/read-all', { method: 'PATCH' })
      .then(refresh)
      .catch(failure => setActionError(failure.message))
      .finally(() => { markingAll.current = false; });
  }, [activeSection, data]);
  const markingRead = useRef(new Set());
  useEffect(() => {
    const seen = unread.filter(item => !markingRead.current.has(item.id) && (
      (selected && item.homeworkId === selected.id) || (activeSection === 'materials' && item.materialId)
    ));
    if (!seen.length) return;
    seen.forEach(item => markingRead.current.add(item.id));
    Promise.all(seen.map(item => apiRequest(`/workspace/notifications/${item.id}/read`, { method: 'PATCH' })))
      .then(refresh)
      .catch(failure => setActionError(failure.message))
      .finally(() => seen.forEach(item => markingRead.current.delete(item.id)));
  }, [data, selected?.id, activeSection]);

  // Три объёмные плитки открывают только выбранную часть кабинета. У учителя они стоят сразу под шапкой, у ученика — под расписанием.
  const tiles = <nav className="workspace-portals workspace-tiles" aria-label={t('workspace.sections')}>
    <WorkspaceTile index={1} icon={BookOpenCheck} title={t(teacher ? 'workspace.assignmentsSection' : 'workspace.homework')} meta={homeworkNews ? `${t('workspace.newCount', { count: homeworkNews })} · ${t('workspace.tasks', { count: homeworkItems.length })}` : t('workspace.tasks', { count: homeworkItems.length })} news={homeworkNews} active={activeSection === 'homework'} onOpen={() => setActiveSection('homework')} />
    <WorkspaceTile index={2} icon={Bell} title={t('workspace.notifications')} meta={t('workspace.newCount', { count: notificationsNews })} news={notificationsNews} active={activeSection === 'notifications'} onOpen={() => setActiveSection('notifications')} />
    {/* Ученику третьим разделом нужны материалы уроков, учителю — список учеников. */}
    {teacher
      ? <WorkspaceTile index={3} icon={Users} title={t('workspace.studentsGroups')} meta={data?.studentRequests?.length ? t('people.requestsMeta', { count: data.studentRequests.length }) : t('workspace.peopleMeta', { students: data?.contacts.length ?? 0, groups: data?.groups?.length ?? 0 })} news={peopleNews} active={activeSection === 'contacts'} onOpen={() => setActiveSection('contacts')} />
      : <WorkspaceTile index={3} icon={NotebookPen} title={t('workspace.classwork')} meta={materialsNews ? `${t('workspace.newCount', { count: materialsNews })} · ${t('workspace.tasks', { count: classworkItems.length })}` : t('workspace.tasks', { count: classworkItems.length })} news={materialsNews} active={activeSection === 'materials'} onOpen={() => setActiveSection('materials')} />}
  </nav>;

  // Отдельный класс позволяет улучшать teacher-интерфейс, не меняя кабинет ученика.
  return <main className={`learning-workspace ${teacher ? 'teacher-workspace' : 'student-workspace'}`}>
    {/* Тёмная шапка повторяет hero главной страницы: моно-подпись, крупное приветствие и дата. */}
    <section ref={introRef} className="workspace-intro pointer-glow">
      <div className="workspace-intro-person">
        {/* Своё фото открывает редактор профиля: его же видит собеседник в расписании и абонементах. */}
        <button type="button" className="workspace-intro-avatar" onClick={() => setProfileOpen(true)} title={t('profile.edit')} aria-label={t('profile.edit')}>
          <Avatar person={user} size={208} />
          <span className="workspace-intro-avatar-edit" aria-hidden="true"><Pencil size={18} /></span>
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
    {teacher && tiles}
    {error && data && <p className="workspace-error" role="alert">{error}</p>}
    {actionError && <p className="workspace-error" role="alert">{actionError}</p>}
    {/* Расписание всегда видно в обоих кабинетах до перехода в рабочие разделы. */}
    {data
      ? <>
        <ScheduleOverview lessons={data.lessons} lessonsScheduled={data.lessonsScheduled} lessonsAwaitingClose={data.lessonsAwaitingClose}
          balances={data.balances} contacts={data.contacts} teacher={teacher} version={data} onSaved={refresh} />
        {/* Абонементы и остаток уроков видны сразу, без перехода в разделы. */}
        <LessonBalance balances={data.balances} contacts={data.contacts} levels={data.studentLevels} teacher={teacher} onSaved={refresh} />
      </>
      : <section className="schedule-overview schedule-overview-loading" role={error ? 'alert' : 'status'}>{error || t('workspace.loading')}</section>}
    {!teacher && tiles}
    {/* Внизу кабинета ученика — его путь: уровень, следующее задание, тема и ссылки на карточки. */}
    {!teacher && data && <StudentPath data={data} onOpenHomework={selectHomework} />}

    {/* Под обложками нет контента: выбранный раздел открывается отдельным рабочим окном. */}
    {activeSection && <div className="workspace-panel-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeSection(); }}>
      <section className="workspace-panel" role="dialog" aria-modal="true" aria-labelledby="workspace-panel-title">
        <header className="workspace-panel-header">
          <div className="workspace-panel-heading">
            {/* Стрелка «назад» появляется только внутри открытого задания, в списке место не занимает. */}
            {(activeSection === 'homework' || activeSection === 'materials') && (selected || studentId) && <span className="workspace-panel-back-slot">
              <button className="workspace-panel-back" onClick={() => (selected ? selectHomework(null) : openStudent(null))} aria-label={t(selected && studentId ? 'history.back' : 'workspace.backAssignments')}><ArrowLeft size={19} /></button>
            </span>}
            <span className="workspace-panel-index">0{activeSection === 'homework' ? 1 : activeSection === 'notifications' ? 2 : 3}</span>
            <div>
              <h2 id="workspace-panel-title">{activeSection === 'homework' ? t(selected ? 'workspace.assignment' : studentId ? 'history.title' : teacher ? 'workspace.assignmentsSection' : 'workspace.homework') : activeSection === 'notifications' ? t('workspace.notifications') : activeSection === 'materials' ? t(selected ? 'workspace.assignment' : 'workspace.classwork') : t(teacher ? 'workspace.studentsGroups' : 'workspace.teachers')}</h2>
            </div>
          </div>
          <button className="workspace-panel-close" onClick={closeSection} aria-label={t('workspace.closeSection')}><X size={22} /></button>
        </header>

        <div className="workspace-panel-body" ref={panelBody}>
          {activeSection === 'homework' && (selected
            ? <HomeworkDetail key={selected.id} homework={selected} teacher={teacher} onSaved={refresh} />
            : teacher && !studentId
              // У учителя раздел начинается со списка учеников, как «Ученики / Группы».
              ? <HomeworkStudents students={studentChips} loading={!data} canCreate={Boolean(data?.contacts.length)}
                onOpen={openStudent} onCreate={() => setForm('homework')}
                onSend={id => { setRecipient(`student:${id}`); setForm('homework'); }} />
              : studentId
                // «История» ученика: сводка, все задания с ответами и материалы.
                ? studentPerson
                  ? <StudentHistory person={studentPerson} level={data?.studentLevels?.[studentId]} onLevelSaved={refresh} homework={items.filter(item => item.student?.id === studentId)}
                    materials={(data?.materials || []).filter(item => item.student?.id === studentId)}
                    statusLabels={statusLabels} workTypeLabels={workTypeLabels} gradeLabels={gradeLabels} onOpen={selectHomework} onError={setActionError}
                    filter={historyFilter} onFilter={setHistoryFilter}
                    onCreate={data?.contacts.some(person => person.id === studentId) ? kind => { setRecipient(`student:${studentId}`); setForm(kind); } : null} />
                  : data && <p className="workspace-error">{t('history.unavailable')}</p>
                : <>
              {/* Ученик видит свои домашние задания; классные — в разделе «Классная работа». */}
              <HomeworkList items={homeworkItems} loading={!data} teacher={teacher} canCreate={Boolean(data?.contacts.length)}
                statusLabels={statusLabels} workTypeLabels={workTypeLabels} formatDue={formatDate}
                onOpen={selectHomework} onCreate={() => setForm('homework')} />
              {search.get('homework') && data && !selected && <p className="workspace-error">{t('workspace.unavailableHomework')}</p>}
            </>)}

          {activeSection === 'notifications' && <NotificationList notifications={data?.notifications ?? []} fresh={freshNotifications} loading={!data} teacher={teacher}
            formatTime={formatDate} onOpen={openNotification} onRead={readNotification}
            onReadAll={() => notificationRequest('/workspace/notifications/read-all', 'PATCH')}
            onDismiss={item => notificationRequest(`/workspace/notifications/${item.id}`, 'DELETE')}
            onDismissAll={() => notificationRequest('/workspace/notifications', 'DELETE')} />}

          {/* «Классная работа» ученика: классные задания от учителя, ниже — материалы, если они есть. */}
          {activeSection === 'materials' && (selected
            ? <HomeworkDetail key={selected.id} homework={selected} teacher={teacher} onSaved={refresh} />
            : <>
              <HomeworkList items={classworkItems} loading={!data} teacher={teacher} canCreate={false}
                statusLabels={statusLabels} workTypeLabels={workTypeLabels} formatDue={formatDate} onOpen={selectHomework} />
              {(data?.materials?.length ?? 0) > 0 && <section className="classwork-materials">
                <h3 className="hd-card-title">{t('workspace.materials')}</h3>
                <WorkspaceMaterials materials={data.materials} />
              </section>}
            </>)}

          {activeSection === 'contacts' && teacher && <TeacherPeople contacts={data?.contacts ?? []} requests={data?.studentRequests ?? []} groups={data?.groups ?? []} materials={data?.materials ?? []} onChanged={refresh}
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
    {teacher && form === 'homework' && <div className="assignment-studio-backdrop" role="dialog" aria-modal="true" aria-label={t('workspace.createAssignment')} onMouseDown={event => { if (event.target === event.currentTarget) setForm(null); }}><SendForm kind="homework" contacts={data.contacts} groups={data.groups ?? []} initialRecipient={recipient} onCancel={() => { setForm(null); setRecipient(''); }} onSaved={async id => { await refresh(); setForm(null); setRecipient(''); setActiveSection('homework'); selectHomework(id); }} /></div>}
    {teacher && form === 'material' && <div className="assignment-studio-backdrop" role="dialog" aria-modal="true" aria-label={t('materialForm.title')} onMouseDown={event => { if (event.target === event.currentTarget) { setForm(null); setRecipient(''); } }}><SendForm kind="material" contacts={data.contacts} groups={data.groups ?? []} initialRecipient={recipient} onCancel={() => { setForm(null); setRecipient(''); }} onSaved={async () => { await refresh(); setForm(null); setRecipient(''); }} /></div>}
    {profileOpen && <ProfileEditor onClose={closeProfile} />}
  </main>;
}
