import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AlertCircle, BadgeCheck, Landmark, Plus, Ticket, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { Avatar } from '../profile/Avatar.jsx';
import { PaymentDetails } from './PaymentDetails.jsx';
import './lesson-balance.css';

const CURRENCIES = ['EUR', 'USD', 'GBP', 'RUB'];
const PACKAGE_SIZES = [4, 8, 12, 16];
const VISIBLE_PACKAGES = 3;

function PackageForm({ contacts, defaultStudentId = '', onClose, onSaved }) {
  const { t } = useI18n();
  const [error, setError] = useState('');
  const { register, handleSubmit, setValue, watch, formState: { isSubmitting } } = useForm({
    defaultValues: { studentId: defaultStudentId, lessonsTotal: 8, price: '', currency: 'EUR', note: '', paid: false },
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
      await apiRequest('/workspace/packages', { method: 'POST', body: { ...values, lessonsTotal: Number(values.lessonsTotal) } });
      await onSaved();
      onClose();
    } catch (error) {
      setError(error.message);
    }
  };

  // Абонемент заводится той же короткой формой, что и урок: учитель, ученик, количество, цена.
  return <div className="lesson-planner-backdrop" role="dialog" aria-modal="true" aria-label={t('balance.newPackage')} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="lesson-planner package-form" onSubmit={handleSubmit(submit)}>
      <header><span>{t('balance.eyebrow')}</span><h2>{t('balance.newPackage')}</h2><button type="button" className="workspace-icon" aria-label={t('common.close')} onClick={onClose}><X size={18} /></button></header>
      <label>{t('schedule.student')}<select required {...register('studentId')}><option value="" disabled>{t('schedule.selectStudent')}</option>{contacts.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>
      <fieldset className="package-sizes">
        <legend>{t('balance.lessonsCount')}</legend>
        {PACKAGE_SIZES.map(size => <button type="button" key={size} className={lessonsTotal === size ? 'active' : ''} aria-pressed={lessonsTotal === size} onClick={() => setValue('lessonsTotal', size)}>{size}</button>)}
        <input type="number" min={1} max={200} step={1} required aria-label={t('balance.lessonsCount')} {...register('lessonsTotal')} />
      </fieldset>
      <div className="lesson-planner-grid">
        <label>{t('balance.price')}<input type="number" min={0} max={1000000} step="0.01" inputMode="decimal" placeholder="0" {...register('price')} /></label>
        <label>{t('balance.currency')}<select {...register('currency')}>{CURRENCIES.map(code => <option key={code} value={code}>{code}</option>)}</select></label>
      </div>
      <label>{t('balance.note')}<input maxLength={200} placeholder={t('balance.notePlaceholder')} {...register('note')} /></label>
      <label className="package-paid-toggle"><input type="checkbox" {...register('paid')} /><span><strong>{t('balance.alreadyPaid')}</strong><small>{t('balance.alreadyPaidHint')}</small></span></label>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <footer><button type="button" className="button secondary" onClick={onClose}>{t('common.cancel')}</button><button className="button primary" disabled={isSubmitting}><Ticket size={17} />{t(isSubmitting ? 'balance.saving' : 'balance.create')}</button></footer>
    </form>
  </div>;
}

function BalanceCard({ balance, teacher, onAddPackage, onSaved }) {
  const { language, t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(null);
  const dateFormatter = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric' });
  const formatPrice = item => item.price == null ? null
    : new Intl.NumberFormat(language, { style: 'currency', currency: item.currency, maximumFractionDigits: 2 }).format(item.price);
  const packages = expanded ? balance.packages : balance.packages.slice(0, VISIBLE_PACKAGES);
  const shortage = balance.scheduled - balance.remaining;

  const act = async (item, action) => {
    if (action === 'delete' && !window.confirm(t('balance.confirmDelete', { count: item.lessonsTotal }))) return;
    setError('');
    setBusy(item.id);
    try {
      await apiRequest(action === 'paid' ? `/workspace/packages/${item.id}/paid` : `/workspace/packages/${item.id}`, { method: action === 'paid' ? 'PATCH' : 'DELETE' });
      await onSaved();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(null);
    }
  };

  return <article className="balance-card">
    <header className="balance-card-header">
      <div className="balance-card-person"><Avatar person={balance.counterpart} size={52} /><div><small>{t(teacher ? 'header.student' : 'header.teacher')}</small><strong>{balance.counterpart.name}</strong></div></div>
      {teacher && <button type="button" className="workspace-icon" title={t('balance.newPackage')} aria-label={t('balance.newPackageFor', { name: balance.counterpart.name })} onClick={() => onAddPackage(balance.counterpart.id)}><Plus size={18} /></button>}
    </header>

    <div className="balance-card-body">
      <div>
        <dl className="balance-stats">
          <div className="balance-stat main"><dt>{t('balance.remaining')}</dt><dd>{balance.remaining}</dd></div>
          <div className="balance-stat"><dt>{t('balance.scheduled')}</dt><dd>{balance.scheduled}</dd></div>
          <div className="balance-stat"><dt>{t('balance.used')}</dt><dd>{balance.used + balance.unpaidLessons}</dd></div>
        </dl>
        {/* Предупреждения показываются обоим: ученик видит, что пора оплатить, учитель — кого напомнить. */}
        <ul className="balance-alerts">
          {balance.awaitingPayment > 0 && <li className="pending"><AlertCircle size={15} />{t('balance.awaitingPayment', { count: balance.awaitingPayment })}</li>}
          {balance.unpaidLessons > 0 && <li className="debt"><AlertCircle size={15} />{t('balance.unpaidLessons', { count: balance.unpaidLessons })}</li>}
          {shortage > 0 && <li className="debt"><AlertCircle size={15} />{t('balance.shortage', { count: shortage })}</li>}
        </ul>
      </div>

      {balance.packages.length ? <div className="balance-packages">
        <ol>
          {packages.map(item => {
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
              <small>{[formatPrice(item), item.status === 'paid' ? t('balance.paidOn', { date: dateFormatter.format(new Date(item.paidAt)) }) : t(item.source === 'purchase' || item.source === 'trial' ? 'balance.orderedOn' : 'balance.createdOn', { date: dateFormatter.format(new Date(item.createdAt)) }), item.note].filter(Boolean).join(' · ')}</small>
              <div className="balance-meter" role="img" aria-label={t('balance.usedOf', { used: item.lessonsUsed, total: item.lessonsTotal })}>
                <span style={{ width: `${(item.lessonsUsed / item.lessonsTotal) * 100}%` }} />
              </div>
              <div className="balance-package-foot">
                <span>{t('balance.usedOf', { used: item.lessonsUsed, total: item.lessonsTotal })}</span>
                {!teacher && item.status === 'pending' && <button type="button" className="balance-pay is-student" onClick={() => setPaying({ amount: formatPrice(item), packageName: name })}><Landmark size={15} aria-hidden="true" />{t('payment.pay')}</button>}
                {teacher && <span className="balance-package-actions">
                  {item.status === 'pending' && <button type="button" className="balance-pay" disabled={busy === item.id} onClick={() => act(item, 'paid')}><BadgeCheck size={15} />{t('balance.markPaid')}</button>}
                  {item.lessonsUsed === 0 && <button type="button" className="workspace-icon danger" disabled={busy === item.id} title={t('balance.delete')} aria-label={t('balance.delete')} onClick={() => act(item, 'delete')}><Trash2 size={15} /></button>}
                </span>}
              </div>
            </li>;
          })}
        </ol>
        {balance.packages.length > VISIBLE_PACKAGES && <button type="button" className="balance-more" onClick={() => setExpanded(!expanded)}>{t(expanded ? 'balance.showLess' : 'balance.showAll', { count: balance.packages.length })}</button>}
      </div> : <div className="balance-packages-empty"><Ticket size={20} /><p>{t(teacher ? 'balance.noPackagesTeacher' : 'balance.noPackagesStudent')}</p></div>}
    </div>
    {error && <p className="workspace-error" role="alert">{error}</p>}
    {paying && <PaymentDetails {...paying} onClose={() => setPaying(null)} />}
  </article>;
}

// Абонементы и остаток уроков: ученик видит свои пакеты, учитель — баланс каждого ученика.
export function LessonBalance({ balances = [], contacts = [], teacher, onSaved }) {
  const { t } = useI18n();
  const [formFor, setFormFor] = useState(null);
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
      ? <div className={`balance-grid ${balances.length === 1 ? 'single' : ''}`}>{balances.map(balance => <BalanceCard key={balance.counterpart.id} balance={balance} teacher={teacher} onAddPackage={setFormFor} onSaved={onSaved} />)}</div>
      : <div className="schedule-empty"><Ticket size={22} /><p><strong>{t('balance.emptyTitle')}</strong><span>{t(teacher ? 'balance.emptyTeacher' : 'balance.emptyStudent')}</span></p></div>}
    {formFor !== null && <PackageForm contacts={contacts} defaultStudentId={formFor} onClose={() => setFormFor(null)} onSaved={onSaved} />}
  </section>;
}
