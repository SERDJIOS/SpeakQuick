import { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth } from '../../store/AuthProvider.jsx';
import { BANK_DETAILS } from '../../config/payment.js';

function CopyRow({ label, hint, value, copyValue = value }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* браузер запретил буфер обмена — значение всё равно видно и выделяется */ }
  };
  return <div className="pay-row">
    <dt>{label}{hint && <small>{hint}</small>}</dt>
    <dd><span>{value}</span>
      <button type="button" className={`pay-copy ${copied ? 'is-copied' : ''}`} onClick={copy} aria-label={`${t('payment.copy')}: ${label}`}>
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{t(copied ? 'payment.copied' : 'payment.copy')}
      </button>
    </dd>
  </div>;
}

// Окно с реквизитами: ученик сам переводит сумму, а преподаватель потом отмечает оплату.
export function PaymentDetails({ amount, packageName, onClose }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const reference = `SpeakQuick, ${user?.name || ''}, ${packageName}`.replace(/,\s*,/g, ',');

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return <div className="lesson-planner-backdrop" role="dialog" aria-modal="true" aria-labelledby="pay-title" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="lesson-planner pay-sheet">
      <header><span>{packageName}</span><h2 id="pay-title">{t('payment.title')}</h2>
        <button type="button" className="workspace-icon" aria-label={t('common.close')} onClick={onClose} autoFocus><X size={18} /></button>
      </header>
      {amount && <p className="pay-amount"><small>{t('payment.amount')}</small><strong>{amount}</strong></p>}
      <dl className="pay-details">
        <CopyRow label={t('payment.recipient')} value={BANK_DETAILS.name} />
        <CopyRow label="IBAN" hint={t('payment.ibanHint')} value={BANK_DETAILS.iban} copyValue={BANK_DETAILS.iban.replace(/\s/g, '')} />
        <CopyRow label="SWIFT / BIC" hint={t('payment.bicHint')} value={BANK_DETAILS.bic} />
        <CopyRow label={t('payment.reference')} value={reference} />
      </dl>
      <p className="pay-note">{t(amount ? 'payment.note' : 'payment.noteNoAmount')}</p>
      <footer><button type="button" className="button primary" onClick={onClose}>{t('payment.done')}</button></footer>
    </section>
  </div>;
}
