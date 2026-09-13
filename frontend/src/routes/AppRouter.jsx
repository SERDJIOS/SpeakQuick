import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router-dom';
import { PrivacyControls } from '../components/privacy/PrivacyControls.jsx';
import { LanguageSwitcher } from '../components/language/LanguageSwitcher.jsx';
import { MainHeader } from '../components/navigation/MainHeader.jsx';
import { SpeakQuickLoader } from '../components/transitions/SpeakQuickLoader.jsx';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage.jsx';
import { LandingPage } from '../pages/LandingPage.jsx';
import { LoginPage } from '../pages/LoginPage.jsx';
import { RegisterPage } from '../pages/RegisterPage.jsx';
import { PrivacyPage } from '../pages/PrivacyPage.jsx';
import { ResetPasswordPage } from '../pages/ResetPasswordPage.jsx';
import { StudentDashboardPage } from '../pages/student/StudentDashboardPage.jsx';
import { TeacherDashboardPage } from '../pages/teacher/TeacherDashboardPage.jsx';
import { AuthProvider } from '../store/AuthProvider.jsx';
import { I18nProvider, useI18n } from '../i18n/I18nProvider.jsx';
import { ProtectedRoute } from './ProtectedRoute.jsx';

export function AppRouter() {
  return (
    <BrowserRouter>
      <I18nProvider>
       <AuthProvider>
        {/* При загрузке показываем только вращающееся название SpeakQuick. */}
        <SpeakQuickLoader />
        <MainHeader />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordRoute />} />
          <Route path="/student" element={<ProtectedRoute roles={['student']}><StudentDashboardPage /></ProtectedRoute>} />
          <Route path="/teacher" element={<ProtectedRoute roles={['teacher', 'admin']}><TeacherDashboardPage /></ProtectedRoute>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        {/* Переключатель языка доступен на каждой публичной и защищённой странице. */}
        <LanguageSwitcher />
        <PrivacyControls />
      </AuthProvider>
      </I18nProvider>
    </BrowserRouter>
  );
}

function ResetPasswordRoute() {
  const { token } = useParams();
  return <ResetPasswordPage token={token} />;
}

function NotFoundPage() {
  const { t } = useI18n();
  return (
    <main className="page-shell auth-page">
      <section className="auth-card">
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>{t('route.notFound')}</h1>
        <p>{t('route.notFoundText')}</p>
        <Link className="button secondary" to="/">{t('route.backHome')}</Link>
      </section>
    </main>
  );
}
