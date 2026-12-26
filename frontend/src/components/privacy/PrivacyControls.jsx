import { useEffect, useId, useRef, useState } from 'react';
import { Check, Cookie, LockKeyhole, Settings2, ShieldCheck, X } from 'lucide-react';
import { Link } from '../../i18n/routing.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { PRIVACY_SETTINGS_EVENT, PRIVACY_STORAGE_KEY, readPrivacyChoice, savePrivacyChoice } from './privacyPreferences.js';
import './privacy.css';

export function PrivacyControls() {
  // Баннер и диалог cookies следуют тому же языку, что и остальные страницы.
  const { t } = useI18n();
  const [choice, setChoice] = useState(readPrivacyChoice);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const dialog = useRef(null);
  const settingsButton = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const syncChoice = event => {
      if (event.key === PRIVACY_STORAGE_KEY || event.key === null) setChoice(readPrivacyChoice());
    };
    const openSettings = () => setSettingsOpen(true);
    window.addEventListener('storage', syncChoice);
    window.addEventListener(PRIVACY_SETTINGS_EVENT, openSettings);
    return () => {
      window.removeEventListener('storage', syncChoice);
      window.removeEventListener(PRIVACY_SETTINGS_EVENT, openSettings);
    };
  }, []);

  useEffect(() => {
    if (settingsOpen && !dialog.current.open) dialog.current.showModal();
    if (!settingsOpen && dialog.current.open) dialog.current.close();
  }, [settingsOpen]);

  const save = value => {
    const result = savePrivacyChoice(value);
    setChoice(result.choice);
    setStorageNotice(result.persisted ? '' : t('privacy.visitOnly'));
    setSettingsOpen(false);
    requestAnimationFrame(() => settingsButton.current?.focus({ preventScroll: true }));
  };

  return (
    <>
      {!choice ? (
        <section className="privacy-banner" aria-label={t('privacy.preferences')}>
          <div className="privacy-heading"><span className="privacy-mark"><Cookie size={21} aria-hidden="true" /></span><h2>{t('privacy.title')}</h2></div>
          <p>{t('privacy.bannerCopy')}</p>
          <Link className="privacy-details" to="/cookies">{t('privacy.details')}</Link>
          <div className="privacy-actions">
            <button className="button privacy-choice" type="button" onClick={() => save('accepted')}><Check size={17} aria-hidden="true" />{t('privacy.accept')}</button>
            <button className="button privacy-choice" type="button" onClick={() => save('essential')}><ShieldCheck size={17} aria-hidden="true" />{t('privacy.rejectOptional')}</button>
            <button className="button privacy-manage" type="button" onClick={() => setSettingsOpen(true)} aria-haspopup="dialog"><Settings2 size={17} aria-hidden="true" />{t('privacy.manage')}</button>
          </div>
        </section>
      ) : (
        <button ref={settingsButton} className="privacy-trigger" type="button" onClick={() => setSettingsOpen(true)} aria-label={t('privacy.settings')} aria-haspopup="dialog" title={t('privacy.settings')}>
          <Cookie size={21} aria-hidden="true" />
        </button>
      )}

      {storageNotice && <p className="privacy-storage-notice" role="status">{storageNotice}</p>}

      <dialog ref={dialog} className="privacy-dialog" aria-labelledby={titleId} aria-describedby={descriptionId} onClose={() => setSettingsOpen(false)} onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const controls = event.currentTarget.querySelectorAll('button:not(:disabled), a[href]');
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }} onClick={event => {
        if (event.target === event.currentTarget) setSettingsOpen(false);
      }}>
        <div className="privacy-dialog-content">
          <header className="privacy-dialog-heading">
            <div className="privacy-heading"><span className="privacy-mark"><ShieldCheck size={21} aria-hidden="true" /></span><h2 id={titleId}>{t('privacy.settingsTitle')}</h2></div>
            <button className="privacy-close" type="button" aria-label={t('privacy.closeSettings')} title={t('common.close')} onClick={() => setSettingsOpen(false)}><X size={20} aria-hidden="true" /></button>
          </header>
          <p id={descriptionId}>{t('privacy.settingsIntro')}</p>
          <section className="privacy-category" aria-labelledby={`${titleId}-essential`}>
            <div className="privacy-category-heading"><h3 id={`${titleId}-essential`}>{t('privacy.essential')}</h3><span><LockKeyhole size={13} aria-hidden="true" />{t('privacy.alwaysOn')}</span></div>
            <p>{t('privacy.essentialCopy')}</p>
          </section>
          <section className="privacy-category" aria-labelledby={`${titleId}-optional`}>
            <div className="privacy-category-heading"><h3 id={`${titleId}-optional`}>{t('privacy.optional')}</h3><span>{t('privacy.notInUse')}</span></div>
            <p>{t('privacy.optionalCopy')}</p>
          </section>
          <p className="privacy-current">{t(choice ? choice.choice === 'accepted' ? 'privacy.savedAccepted' : 'privacy.savedEssential' : 'privacy.notSaved')}</p>
          <Link className="privacy-details" to="/cookies" onClick={() => setSettingsOpen(false)}>{t('privacy.readDetails')}</Link>
          <div className="privacy-dialog-actions">
            <button className="button privacy-choice" type="button" onClick={() => save('essential')}><Check size={17} aria-hidden="true" />{t('privacy.saveEssential')}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
