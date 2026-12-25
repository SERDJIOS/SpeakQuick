import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AlertCircle, BadgeCheck, CheckCheck, ChevronDown, Landmark, Pencil, Plus, Ticket, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { Avatar } from '../profile/Avatar.jsx';
import { PaymentDetails } from './PaymentDetails.jsx';
import { PathSummary } from './StudentPath.jsx';
import './lesson-balance.css';

const CURRENCIES = ['EUR', 'USD', 'GBP', 'RUB'];
const PACKAGE_SIZES = [4, 8, 12, 16];

// Одна форма и для нового абонемента, и для правки существующего (editing): при правке ученик и «уже оплачен»
// не меняются, а уроков нельзя поставить меньше, чем уже проведено.
function PackageForm({ contacts, defaultStudentId = '', editing = null, onClose, onSaved }) {
  const { t } = useI18n();
  const [error, setError] = useState('');
  const { register, handleSubmit, setValue, watch, formState: { isSubmitting } } = useForm({
    defaultValues: editing
      ? { studentId: defaultStudentId, lessonsTotal: editing.lessonsTotal, price: editing.price ?? '', currency: editing.currency, note: editing.note ?? '', paid: false }
      : { studentId: defaultStudentId, lessonsTotal: 8, price: '', currency: 'EUR', note: '', paid: false },
  });
  const lessonsTotal = Number(watch('lessonsTotal'));

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const submit = async values => {
    setError('');
    try {
      if (editing) {
        const { lessonsTotal, price, currency, note } = values;
        await apiRequest(`/workspace/packages/${editing.id}`, { method: 'PATCH', body: { lessonsTotal: Number(lessonsTotal), price, currency, note } });
      } else {
        await apiRequest('/workspace/packages', { method: 'POST', body: { ...values, lessonsTotal: Number(values.lessonsTotal) } });
      }
      await onSaved();
      onClose();
    } catch (error) {
      setError(error.message);
    }
  };

  // Абонемент заводится той же короткой формой, что и урок: учитель, ученик, количество, цена.
  const heading = t(editing ? 'balance.editPackage' : 'balance.newPackage');
  const minLessons = Math.max(1, editing?.lessonsUsed ?? 1);
  const studentName = contacts.find(student => student.id === defaultStudentId)?.name;
  return <div className="lesson-planner-backdrop" role="dialog" aria-modal="true" aria-label={heading} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="lesson-planner package-form" onSubmit={handleSubmit(submit)}>
      <header><span>{t('balance.eyebrow')}</span><h2>{heading}</h2><button type="button" className="workspace-icon" aria-label={t('common.close')} onClick={onClose}><X size={18} /></button></header>
      {editing ? <p className="package-form-student">{t('schedule.student')}: <strong>{studentName}</strong></p>
        : <label>{t('schedule.student')}<select required {...register('studentId')}><option value="" disabled>{t('schedule.selectStudent')}</option>{contacts.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>}
      <fieldset className="package-sizes">
        <legend>{t('balance.lessonsCount')}</legend>
        {PACKAGE_SIZES.filter(size => size >= minLessons).map(size => <button type="button" key={size} className={lessonsTotal === size ? 'active' : ''} aria-pressed={lessonsTotal === size} onClick={() => setValue('lessonsTotal', size)}>{size}</button>)}
        <input type="number" min={minLessons} max={200} step={1} required aria-label={t('balance.lessonsCount')} {...register('lessonsTotal')} />
      </fieldset>
      {editing?.lessonsUsed > 0 && <p className="package-form-hint">{t('balance.editMinHint', { count: editing.lessonsUsed })}</p>}
      <div className="lesson-planner-grid">
        <label>{t('balance.price')}<input type="number" min={0} max={1000000} step="0.01" inputMode="decimal" placeholder="0" {...register('price')} /></label>
        <label>{t('balance.currency')}<select {...register('currency')}>{CURRENCIES.map(code => <option key={code} value={code}>{code}</option>)}</select></label>
      </div>
      <label>{t('balance.note')}<input maxLength={200} placeholder={t('balance.notePlaceholder')} {...register('note')} /></label>
      {!editing && <label className="package-paid-toggle"><input type="checkbox" {...register('paid')} /><span><strong>{t('balance.alreadyPaid')}</strong><small>{t('balance.alreadyPaidHint')}</small></span></label>}
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <footer><button type="button" className="button secondary" onClick={onClose}>{t('common.cancel')}</button><button className="button primary" disabled={isSubmitting}><Ticket size={17} />{t(isSubmitting ? 'balance.saving' : editing ? 'balance.saveChanges' : 'balance.create')}</button></footer>
    </form>
  </div>;
}

// Сумма неоплаченных абонементов; если у какого-то нет цены, сумму не показываем вовсе, чтобы не занизить её.
function invoiceTotal(pending, formatPrice) {
  if (!pending.length || pending.some(item => item.price == null)) return null;
  const byCurrency = pending.reduce((sums, item) => ({ ...sums, [item.currency]: (sums[item.currency] || 0) + item.price }), {});
  return Object.entries(byCurrency).map(([currency, price]) => formatPrice({ currency, price })).join(' + ');
}

// Один блок вместо трёх предупреждений: сколько уроков не оплачено, выставлен ли на них счёт и что сделать.
function PaymentDue({ balance, teacher, formatPrice, onAddPackage, onPay }) {
  const { language, t } = useI18n();
  const plural = new Intl.PluralRules(language);
  const lessons = count => t(`balance.lessons.${plural.select(count)}`, { count });
  const done = balance.unpaidLessons;
  const planned = Math.max(0, balance.scheduled - balance.remaining);
  const owed = done + planned;
  const pending = balance.packages.filter(item => item.status === 'pending');
  const invoiced = balance.awaitingPayment;
  const amount = invoiceTotal(pending, formatPrice);
  const missing = Math.max(0, owed - invoiced);
  if (!owed && !invoiced) return null;

  const breakdown = owed > 0 && <p className="balance-owe-sub">{[
    done > 0 && t('balance.oweDone', { count: done }),
    planned > 0 && t('balance.owePlanned', { count: planned }),
  ].filter(Boolean).join(' · ')}</p>;

  if (!teacher) {
    return <div className="balance-owe" role="status">
      {invoiced > 0 ? <div className="balance-owe-row">
        <strong className="balance-owe-title"><AlertCircle size={17} />{amount ? t('balance.toPay', { amount, lessons: lessons(invoiced) }) : t('balance.toPayNoAmount', { lessons: lessons(invoiced) })}</strong>
        <button type="button" className="balance-pay is-student" onClick={() => onPay({ amount, packageName: lessons(invoiced) })}><Landmark size={15} aria-hidden="true" />{t('payment.pay')}</button>
      </div> : <strong className="balance-owe-title"><AlertCircle size={17} />{t('balance.oweTitle', { lessons: lessons(owed) })}</strong>}
      {invoiced > 0 ? missing > 0 && <p className="balance-owe-sub">{t('balance.withoutInvoice', { lessons: lessons(missing) })}</p>
        : <>{breakdown}<p className="balance-owe-sub">{t('balance.waitInvoice')}</p></>}
    </div>;
  }

  return <div className="balance-owe" role="status">
    <strong className="balance-owe-title"><AlertCircle size={17} />{owed > 0 ? t('balance.oweTitle', { lessons: lessons(owed) }) : t('balance.invoicedAhead', { lessons: lessons(invoiced) })}</strong>
    {breakdown}
    <div className="balance-owe-row balance-owe-next">
      <p>
        {invoiced > 0 && <span>{amount ? t('balance.invoiced', { lessons: lessons(invoiced), amount }) : t('balance.invoicedNoAmount', { lessons: lessons(invoiced) })} </span>}
        {invoiced === 0 ? t('balance.noInvoice', { lessons: lessons(owed) }) : missing > 0 ? t('balance.needPackage', { lessons: lessons(missing) }) : t('balance.invoiceCovers')}
      </p>
      {missing > 0 && <button type="button" className="balance-pay" onClick={onAddPackage}><Plus size={15} />{t('balance.addPackage')}</button>}
    </div>
  </div>;
}

function BalanceCard({ balance, path, teacher, onAddPackage, onEditPackage, onSaved }) {
  const { language, t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(null);
  const dateFormatter = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric' });
  const formatPrice = item => item.price == null ? null
    : new Intl.NumberFormat(language, { style: 'currency', currency: item.currency, maximumFractionDigits: 2 }).format(item.price);
  // Использованные абонементы свёрнуты: на виду только те, что ждут оплаты или ещё идут.
  const isUsed = item => item.status === 'paid' && item.lessonsUsed >= item.lessonsTotal;
  const current = balance.packages.filter(item => !isUsed(item));
  const used = balance.packages.filter(isUsed);

  const act = async (item, action) => {
    // Использованный абонемент тоже удаляется полностью — подтверждение объясняет, что станет с балансом.
    if (action === 'delete' && !window.confirm(t(item.lessonsUsed > 0 ? 'balance.confirmDeleteUsed' : 'balance.confirmDelete', { count: item.lessonsTotal, used: item.lessonsUsed }))) return;
    if (action === 'finish' && !window.confirm(t('balance.confirmFinish', { count: item.lessonsTotal, left: item.lessonsTotal - item.lessonsUsed }))) return;
    setError('');
    setBusy(item.id);
    try {
      const path = action === 'delete' ? `/workspace/packages/${item.id}` : `/workspace/packages/${item.id}/${action}`;
      await apiRequest(path, { method: action === 'delete' ? 'DELETE' : 'PATCH' });
      await onSaved();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(null);
    }
  };

  const renderPackage = item => {
            const left = item.lessonsTotal - item.lessonsUsed;
            const state = item.status === 'pending' ? 'pending' : left > 0 ? 'active' : 'finished';
            const name = item.source === 'trial'
              ? t('balance.trialPackage', { language: t('landing.' + item.course?.language) })
              : `${item.course ? `${t('landing.' + item.course.language)} ${item.course.format ? `· ${t(`courses.${item.course.format}Title`)}` : item.course.level ?? ''} · ` : ''}${t('balance.packageOf', { count: item.lessonsTotal })}`;
            return <li key={item.id} className={`balance-package ${state}`}>
              <div className="balance-package-title">
                <strong>{name}</strong>
                <span className={`balance-badge ${state}`}>{t(`balance.state.${state}`)}</span>
              </div>
              <small>{[formatPrice(item), item.status === 'paid' ? t('balance.paidOn', { date: dateFormatter.format(new Date(item.paidAt)) }) : t(item.source === 'purchase' || item.source === 'trial' ? 'balance.orderedOn' : 'balance.createdOn', { date: dateFormatter.format(new Date(item.createdAt)) }), item.finishedAt && t('balance.finishedOn', { date: dateFormatter.format(new Date(item.finishedAt)) }), item.note].filter(Boolean).join(' · ')}</small>
              <div className="balance-meter" role="img" aria-label={t('balance.usedOf', { used: item.lessonsUsed, total: item.lessonsTotal })}>
                <span style={{ width: `${(item.lessonsUsed / item.lessonsTotal) * 100}%` }} />
              </div>
              <div className="balance-package-foot">
                <span>{t('balance.usedOf', { used: item.lessonsUsed, total: item.lessonsTotal })}</span>
                {!teacher && item.status === 'pending' && <button type="button" className="balance-pay is-student" onClick={() => setPaying({ amount: formatPrice(item), packageName: name })}><Landmark size={15} aria-hidden="true" />{t('payment.pay')}</button>}
                {teacher && <span className="balance-package-actions">
                  {item.status === 'pending' && <button type="button" className="balance-pay" disabled={busy === item.id} onClick={() => act(item, 'paid')}><BadgeCheck size={15} />{t('balance.markPaid')}</button>}
                  {state === 'active' && <button type="button" className="balance-pay" disabled={busy === item.id} title={t('balance.finishHint')} onClick={() => act(item, 'finish')}><CheckCheck size={15} />{t('balance.finish')}</button>}
                  <button type="button" className="workspace-icon" disabled={busy === item.id} title={t('balance.edit')} aria-label={t('balance.edit')} onClick={() => onEditPackage(item, balance.counterpart.id)}><Pencil size={15} /></button>
                  <button type="button" className="workspace-icon danger" disabled={busy === item.id} title={t('balance.delete')} aria-label={t('balance.delete')} onClick={() => act(item, 'delete')}><Trash2 size={15} /></button>
                </span>}
              </div>
            </li>;
  };

  return <article className="balance-card">
    <header className={`balance-card-header ${teacher && path?.level ? 'has-path' : ''}`}>
      <div className="balance-card-person"><Avatar person={balance.counterpart} size={52} /><div><small>{t(teacher ? 'header.student' : 'header.teacher')}</small><strong>{balance.counterpart.name}</strong></div></div>
      {/* Учитель видит уровень ученика и полосу курса, как у него на странице, и язык, которым он занимается.
          Пока уровень не выбран, блока нет: проведённые уроки и так видны ниже. */}
      {teacher && path?.level && <PathSummary path={path} label={path.language ? t('landing.' + path.language) : t('level.title')} />}
      {teacher && <button type="button" className="workspace-icon" title={t('balance.newPackage')} aria-label={t('balance.newPackageFor', { name: balance.counterpart.name })} onClick={() => onAddPackage(balance.counterpart.id)}><Plus size={18} /></button>}
    </header>

    <div className="balance-card-body">
      <div>
        <dl className="balance-stats">
          <div className="balance-stat main"><dt>{t('balance.remaining')}</dt><dd>{balance.remaining}</dd></div>
          <div className="balance-stat"><dt>{t('balance.scheduled')}</dt><dd>{balance.scheduled}</dd></div>
          <div className="balance-stat"><dt>{t('balance.used')}</dt><dd>{balance.used + balance.unpaidLessons}</dd></div>
        </dl>
        <PaymentDue balance={balance} teacher={teacher} formatPrice={formatPrice}
          onAddPackage={() => onAddPackage(balance.counterpart.id)} onPay={setPaying} />
      </div>

      {balance.packages.length ? <div className="balance-packages">
        {current.length > 0 ? <ol>{current.map(renderPackage)}</ol> : <p className="balance-packages-none">{t('balance.noCurrent')}</p>}
        {used.length > 0 && <button type="button" className="balance-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <ChevronDown size={16} className={expanded ? 'is-open' : ''} aria-hidden="true" /><span className="balance-more-label" data-text={t(expanded ? 'balance.hideUsed' : 'balance.showUsed')}>{t(expanded ? 'balance.hideUsed' : 'balance.showUsed')}</span>
        </button>}
        {expanded && <ol className="balance-packages-used">{used.map(renderPackage)}</ol>}
      </div> : <div className="balance-packages-empty"><Ticket size={20} /><p>{t(teacher ? 'balance.noPackagesTeacher' : 'balance.noPackagesStudent')}</p></div>}
    </div>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {paying && <PaymentDetails {...paying} onClose={() => setPaying(null)} />}
  </article>;
}

// Абонементы и остаток уроков: ученик видит свои пакеты, учитель — баланс каждого ученика.
export function LessonBalance({ balances = [], contacts = [], levels = {}, teacher, onSaved }) {
  const { t } = useI18n();
  const [formFor, setFormFor] = useState(null);
  // Абонемент, открытый на правку: { item, studentId }.
  const [editing, setEditing] = useState(null);
  const totals = balances.reduce((sum, item) => ({
    remaining: sum.remaining + item.remaining,
    awaiting: sum.awaiting + item.awaitingPayment,
  }), { remaining: 0, awaiting: 0 });

  return <section className="balance-overview" aria-labelledby="balance-title">
    <header className="schedule-overview-header">
      <div><span>{t('balance.eyebrow')}</span><h2 id="balance-title">{t(teacher ? 'balance.titleTeacher' : 'balance.titleStudent')}</h2></div>
      <div className="schedule-balance"><strong>{totals.remaining}</strong><span>{t('balance.remainingTotal')}</span></div>
      {totals.awaiting > 0 && <div className="schedule-balance pending"><strong>{totals.awaiting}</strong><span>{t('balance.awaitingTotal')}</span></div>}
      {teacher && <button type="button" className="schedule-add" onClick={() => setFormFor('')} disabled={!contacts.length}><Plus size={18} /><span>{t('balance.newPackage')}</span></button>}
    </header>
    {balances.length
      ? <div className={`balance-grid ${balances.length === 1 ? 'single' : ''}`}>{balances.map(balance => <BalanceCard key={balance.counterpart.id} balance={balance} path={levels?.[balance.counterpart.id]} teacher={teacher} onAddPackage={setFormFor} onEditPackage={(item, studentId) => setEditing({ item, studentId })} onSaved={onSaved} />)}</div>
      : <div className="schedule-empty"><Ticket size={22} /><p><strong>{t('balance.emptyTitle')}</strong><span>{t(teacher ? 'balance.emptyTeacher' : 'balance.emptyStudent')}</span></p></div>}
    {formFor !== null && <PackageForm contacts={contacts} defaultStudentId={formFor} onClose={() => setFormFor(null)} onSaved={onSaved} />}
    {editing && <PackageForm key={editing.item.id} contacts={contacts} defaultStudentId={editing.studentId} editing={editing.item} onClose={() => setEditing(null)} onSaved={onSaved} />}
  </section>;
}
