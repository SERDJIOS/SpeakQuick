import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router-dom';
import { StudentEntryTransition } from '../components/transitions/StudentEntryTransition.jsx';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage.jsx';
import { LandingPage } from '../pages/LandingPage.jsx';
import { LoginPage } from '../pages/LoginPage.jsx';
import { RegisterPage } from '../pages/RegisterPage.jsx';
import { ResetPasswordPage } from '../pages/ResetPasswordPage.jsx';
import { StudentDashboardPage } from '../pages/student/StudentDashboardPage.jsx';
import { TeacherDashboardPage } from '../pages/teacher/TeacherDashboardPage.jsx';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordRoute />} />
        <Route path="/student" element={<StudentEntryTransition><StudentDashboardPage /></StudentEntryTransition>} />
        <Route path="/teacher" element={<TeacherDashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

function ResetPasswordRoute() {
  const { token } = useParams();
  return <ResetPasswordPage token={token} />;
}

function NotFoundPage() {
  return (
    <main className="page-shell auth-page">
      <section className="auth-card">
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>Page not found</h1>
        <p>This page does not exist yet.</p>
        <Link className="button secondary" to="/">Back to SpeakQuick</Link>
      </section>
    </main>
  );
}
