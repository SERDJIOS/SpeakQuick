import { BrowserRouter, Navigate as RouterNavigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { PrivacyControls } from '../components/privacy/PrivacyControls.jsx';
import { LanguageSwitcher } from '../components/language/LanguageSwitcher.jsx';
import { MainHeader } from '../components/navigation/MainHeader.jsx';
import { RouteScroll } from '../components/navigation/RouteScroll.jsx';
import { ServerWakeNotice } from '../components/navigation/ServerWakeNotice.jsx';
import { SiteFooter } from '../components/footer/SiteFooter.jsx';
import { SpeakQuickLoader } from '../components/transitions/SpeakQuickLoader.jsx';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage.jsx';
import { LandingPage } from '../pages/LandingPage.jsx';
import { LoginPage } from '../pages/LoginPage.jsx';
import { RegisterPage } from '../pages/RegisterPage.jsx';
import { LegalPage } from '../pages/LegalPage.jsx';
import { TutorPage } from '../pages/TutorPage.jsx';
import { CourseLanguagePage } from '../pages/CourseLanguagePage.jsx';
import { ResetPasswordPage } from '../pages/ResetPasswordPage.jsx';
import { StudentDashboardPage } from '../pages/student/StudentDashboardPage.jsx';
import { TeacherDashboardPage } from '../pages/teacher/TeacherDashboardPage.jsx';
import { AuthProvider } from '../store/AuthProvider.jsx';
import { I18nProvider, useI18n } from '../i18n/I18nProvider.jsx';
import { Link } from '../i18n/routing.jsx';
import { LANGUAGE_CODES, localizePath } from '../i18n/paths.js';
import { SeoHead } from '../i18n/SeoHead.jsx';
import { ProtectedRoute } from './ProtectedRoute.jsx';

export function AppRouter() {
  return (
    <BrowserRouter>
      <I18nProvider>
       <AuthProvider>
        <SpeakQuickLoader />
        <RouteScroll />
        <ServerWakeNotice />
        <MainHeader />
        <SeoHead />
        {/* Каждая страница живёт под своим языком: /de, /es/tutor, /ru/courses/german. */}
        <Routes>
          <Route path=":lang/*" element={<LanguageRoutes />} />
          <Route path="*" element={<LanguageRedirect />} />
        </Routes>
        <SiteFooter />
        {/* Переключатель языка доступен на каждой публичной и защищённой странице. */}
        <LanguageSwitcher />
        <PrivacyControls />
      </AuthProvider>
      </I18nProvider>
    </BrowserRouter>
  );
}

function LanguageRoutes() {
  const { lang } = useParams();
  // /tutor, /reset-password/… из старых писем и закладок — это адрес без языка: добавляем язык.
  if (!LANGUAGE_CODES.includes(lang)) return <LanguageRedirect />;
  return (
    <Routes>
      <Route index element={<LandingPage />} />
      <Route path="tutor" element={<TutorPage />} />
      <Route path="courses/:language" element={<CourseLanguagePage />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="privacy" element={<LegalPage kind="privacy" />} />
      <Route path="cookies" element={<LegalPage kind="cookies" />} />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="reset-password/:token" element={<ResetPasswordRoute />} />
      <Route path="student" element={<ProtectedRoute roles={['student']}><StudentDashboardPage /></ProtectedRoute>} />
      <Route path="teacher" element={<ProtectedRoute roles={['teacher', 'admin']}><TeacherDashboardPage /></ProtectedRoute>} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

// Адрес без языка открывает ту же страницу на сохранённом языке или языке браузера,
// с теми же параметрами (?homework=…) и якорем.
function LanguageRedirect() {
  const { pathname, search, hash, state } = useLocation();
  const { language } = useI18n();
  return <RouterNavigate to={localizePath(pathname, language) + search + hash} replace state={state} />;
}

function ResetPasswordRoute() {
  const { token } = useParams();
  return <ResetPasswordPage token={token} />;
}

function NotFoundPage() {
  const { t } = useI18n();
  return (
    <main className="page-shell auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="back-link" to="/">SpeakQuick / 404</Link>
        <header className="auth-heading">
          <h1 id="auth-title">{t('route.notFound')}</h1>
          <p>{t('route.notFoundText')}</p>
        </header>
        <Link className="button primary" to="/">{t('route.backHome')}</Link>
      </section>
    </main>
  );
}
