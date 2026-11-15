import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { subscribeServerWake, wakeServer } from '../../services/api.js';

// Плашка внизу экрана, пока сервер просыпается после простоя.
export function ServerWakeNotice() {
  const { t } = useI18n();
  const [waking, setWaking] = useState(false);
  useEffect(() => { wakeServer(); return subscribeServerWake(setWaking); }, []);
  if (!waking) return null;
  return <div className="server-wake" role="status">
    <span className="server-wake-dot" aria-hidden="true" />
    <span><strong>{t('common.serverWaking')}</strong><small>{t('common.serverWakingHint')}</small></span>
  </div>;
}
