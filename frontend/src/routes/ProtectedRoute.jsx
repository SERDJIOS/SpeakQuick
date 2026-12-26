import { useLocation } from 'react-router-dom';
import { Navigate, usePagePath } from '../i18n/routing.jsx';
import { useAuth, workspacePath } from '../store/AuthProvider.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

export function ProtectedRoute({ children, roles }) {
  const auth = useAuth();
  // Служебный экран защищённого маршрута также переводится без перезагрузки.
  const { t } = useI18n();
  const location = useLocation();
  // Куда вернуть после входа — адрес страницы без языка, язык подставится при переходе.
  const pagePath = usePagePath();
  if (auth.loading) return <main className="page-shell"><p role="status">{t('route.opening')}</p></main>;
  if (auth.error) return <main className="page-shell"><p role="alert">{auth.error}</p><button className="button primary" onClick={auth.retry}>{t('route.retry')}</button></main>;
  if (!auth.user) return <Navigate to={`/login?role=${roles[0]}`} replace state={{ from: pagePath + location.search }} />;
  if (!roles.includes(auth.user.role)) return <Navigate to={workspacePath(auth.user)} replace />;
  return children;
}
