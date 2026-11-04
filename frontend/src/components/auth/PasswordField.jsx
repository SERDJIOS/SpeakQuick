import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';

export function PasswordField({ registration, error, autoComplete, hint, label }) {
  const [visible, setVisible] = useState(false);
  const { t } = useI18n();
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="auth-field">
      <label htmlFor="auth-password">{label || t('common.password')}</label>
      <div className="auth-password">
        <input id="auth-password" type={visible ? 'text' : 'password'}
          autoComplete={autoComplete} {...registration}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'password-error' : hint ? 'password-hint' : undefined} />
        <button type="button" className="auth-password-toggle"
          aria-label={t(visible ? 'auth.hidePassword' : 'auth.showPassword')}
          title={t(visible ? 'auth.hidePassword' : 'auth.showPassword')}
          onClick={() => setVisible(value => !value)}>
          <Icon size={19} aria-hidden="true" />
        </button>
      </div>
      {error ? <p id="password-error" className="field-error" role="alert">{error.message}</p>
        : hint && <p id="password-hint" className="auth-hint">{hint}</p>}
    </div>
  );
}
