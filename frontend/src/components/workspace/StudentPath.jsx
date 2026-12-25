import { useI18n } from '../../i18n/I18nProvider.jsx';
import './student-path.css';

const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
// Ближайший срок первым; задания без срока — после них, старые раньше новых.
const byDue = (a, b) => (a.dueAt ? new Date(a.dueAt).getTime() : Infinity) - (b.dueAt ? new Date(b.dueAt).getTime() : Infinity)
  || new Date(a.createdAt) - new Date(b.createdAt);

// Блок «Кабинет ученика» внизу кабинета: уровень от учителя (A1 → A1.1 + A1.2 или B1.2 → B2) и пройденные уроки, три кнопки, как на главной.
// Пока учитель не поставил уровень, показывается просто число пройденных уроков.
// «Следующее задание» открывает ближайшее несданное домашнее задание, «Последняя тема» — последнюю классную
// работу, «Карточки» — последнюю ссылку, которую учитель прикрепил (квиз, карточки).
// Уровень и пройденные уроки — в блоке ученика и в его карточке у учителя (там подпись — язык ученика).
// Курс — как на сайте: «A1 → A1.1 + A1.2», цель — уроки курса. Часть курса — «B1.1 → B1.2» или «B1.2 → B2»,
// цель — уроки этой части. Сверх плана полоса просто полная.
export function PathSummary({ path: value, label }) {
  const { t } = useI18n();
  const path = value || { level: null, nextLevel: null, lessonsDone: 0 };
  const planned = path.level && path.lessonsPlanned;
  const course = path.level && !path.level.includes('.');
  const towards = course ? `${path.level}.1 + ${path.level}.2` : path.nextLevel;
  const title = !path.level ? '' : towards ? `${path.level} → ${towards}` : path.level;
  const percent = planned ? Math.min(100, Math.round(path.lessonsDone / planned * 100)) : 0;
  return <div className="student-path-level">
    {path.level
      ? <><span>{label}</span>
        <strong aria-label={title}>{path.level}{towards && <> <i aria-hidden="true">→</i> {course ? <span className="student-path-parts">{towards}</span> : towards}</>}</strong>
        {planned ? <>
          <div className="student-path-progress" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={planned} aria-valuenow={Math.min(path.lessonsDone, planned)}>
            <i style={{ width: `${percent}%` }} />
          </div>
          <div className="student-path-meta"><small>{t('path.lessonsOf', { count: path.lessonsDone, total: planned })}</small><small>{percent}%</small></div>
        </> : <small>{t('path.lessonsDone', { count: path.lessonsDone })}</small>}</>
      : <><span>{label}</span><strong>{path.lessonsDone}</strong><small>{t('path.lessonsDoneTitle')}</small></>}
  </div>;
}

export function StudentPath({ data, onOpenHomework }) {
  const { t } = useI18n();
  const homework = (data.homework || []).filter(item => item.workType !== 'classwork');
  const next = homework.filter(item => item.status === 'assigned').sort(byDue)[0] || null;
  const latest = (data.homework || []).filter(item => item.workType === 'classwork').sort(byNewest)[0] || null;
  const card = [...(data.materials || []), ...(data.homework || [])].filter(item => item.resourceUrl).sort(byNewest)[0] || null;

  return <section className="student-path" aria-label={t('landing.pillarStudentTitle')}>
    <PathSummary path={data.path} label={t('path.title')} />
    <div className="student-path-actions">
      {next && <button type="button" className="student-path-button" onClick={() => onOpenHomework(next.id)} title={next.title}>
        {t('landing.nextHomework')}
      </button>}
      {latest && <button type="button" className="student-path-button" onClick={() => onOpenHomework(latest.id)} title={latest.title}>
        {t('path.lastTopic')}
      </button>}
      {card && <a className="student-path-button" href={card.resourceUrl} target="_blank" rel="noreferrer" title={card.title}>
        {t('path.cards')}
      </a>}
    </div>
  </section>;
}
