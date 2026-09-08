import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../services/api.js';

export function LoginPage() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();

  const onSubmit = async (values) => {
    setMessage('');
    setMessageType('info');

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessageType('error');
        setMessage(data.message || 'Login failed');
        return;
      }

      localStorage.setItem('speakquick_token', data.token);
      navigate('/student', { replace: true });
    } catch {
      setMessageType('error');
      setMessage('Backend is not reachable. Make sure npm run dev is running.');
    }
  };

  return (
    <main className="page-shell auth-page">
      <form className="auth-card" onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>Log in</h1>
        <label>Email<input type="email" {...register('email', { required: 'Email is required.' })} /></label>
        {errors.email && <p className="field-error">{errors.email.message}</p>}
        <label>Password<input type="password" {...register('password', { required: 'Password is required.' })} /></label>
        {errors.password && <p className="field-error">{errors.password.message}</p>}
        <button className="button primary" disabled={isSubmitting}>{isSubmitting ? 'Loading...' : 'Log in'}</button>
        {message && <p className={`form-message ${messageType}`}>{message}</p>}
        <p><Link to="/forgot-password">Forgot password?</Link></p>
        <p>No account? <Link to="/register">Register</Link></p>
      </form>
    </main>
  );
}
