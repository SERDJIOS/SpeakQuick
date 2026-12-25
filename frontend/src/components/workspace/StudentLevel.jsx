import { useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { COURSE_LANGUAGES } from '../../config/courses.js';
import './student-path.css';

// Уровень ученика: курс, как на сайте (A1 = A1.1 + A1.2), или одна его часть — например, ученик пришёл
// сразу на B1.2. Тот же список, что StudentProfile.STUDENT_LEVELS на сервере.
export const STUDENT_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'].flatMap(course => [course, `${course}.1`, `${course}.2`]);
const optionName = level => (level.includes('.') ? level : `${level} → ${level}.1 + ${level}.2`);

// Уровень ученика в его истории у учителя. Выбор в списке ставит или поправляет уровень — пройденные уроки
// не сбрасываются. «Перевести на …» — ученик прошёл уровень: уроки следующего считаются заново.
export function StudentLevel({ studentId, path, onSaved, onError }) {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const save = async body => {
    setSaving(true);
    onError?.('');
    try { await apiRequest(`/workspace/students/${studentId}/level`, { method: 'PATCH', body }); await onSaved?.(); }
    catch (failure) { onError?.(failure.message); }
    finally { setSaving(false); }
  };
  const advance = () => {
    if (!window.confirm(t('level.confirmAdvance', { level: path.nextLevel }))) return;
    save({ advance: true });
  };

  return <section className="sh-level" aria-label={t('level.title')}>
    <label className="sh-level-field">
      <span>{t('level.title')}</span>
      <select value={path.level || ''} disabled={saving} onChange={event => save({ level: event.target.value || null })}>
        <option value="">{t('level.none')}</option>
        {STUDENT_LEVELS.map(level => <option key={level} value={level}>{optionName(level)}</option>)}
      </select>
    </label>
    <label className="sh-level-field">
      <span>{t('level.language')}</span>
      <select value={path.language || ''} disabled={saving} onChange={event => save({ language: event.target.value || null })}>
        <option value="">{t('level.none')}</option>
        {COURSE_LANGUAGES.map(language => <option key={language} value={language}>{t('landing.' + language)}</option>)}
      </select>
    </label>
    <p className="sh-level-count">{path.level && path.lessonsPlanned
      ? t('path.lessonsOf', { count: path.lessonsDone, total: path.lessonsPlanned })
      : t('path.lessonsDone', { count: path.lessonsDone })}</p>
    {path.nextLevel && <button type="button" className="hd-btn hd-edit" disabled={saving} onClick={advance}>
      {t('level.advance', { level: path.nextLevel })}
    </button>}
  </section>;
}
