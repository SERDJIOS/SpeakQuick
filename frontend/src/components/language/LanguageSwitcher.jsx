import { useEffect, useRef, useState } from 'react';
import { Check, Languages } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import './language-switcher.css';

export function LanguageSwitcher() {
  const { language, languages, setLanguage, t } = useI18n();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const current = languages.find(item => item.code === language);

  useEffect(() => {
    const closeOutside = event => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') setOpen(false);
    };
    // Меню одинаково предсказуемо закрывается мышью и клавиатурой.
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  // Плашка всегда доступна слева внизу и раскрывается вверх, не закрывая контент.
  return <div className={'language-switcher' + (open ? ' open' : '')} ref={root}>
    {open && <div className="language-menu" role="menu" aria-label={t('language.label')}>
      <span>{t('language.label')}</span>
      {languages.map(item => <button type="button" role="menuitemradio" aria-checked={item.code === language} key={item.code} onClick={() => { setLanguage(item.code); setOpen(false); }}>
        <b>{item.short}</b><span>{item.label}</span>{item.code === language && <Check size={15} />}
      </button>)}
    </div>}
    <button className="language-trigger" type="button" aria-haspopup="menu" aria-expanded={open} aria-label={t('language.label')} onClick={() => setOpen(value => !value)}>
      <Languages size={18} /><strong>{current.short}</strong>
    </button>
  </div>;
}
