import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { API_BASE_URL } from '../services/api.js';

export function ForgotPasswordPage() {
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
      const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessageType('error');
        setMessage(data.message || 'Could not send reset email.');
        return;
      }

      setMessageType('success');
      setMessage(data.message || 'Check your email for a reset link.');
    } catch {
      setMessageType('error');
      setMessage('Backend is not reachable. Make sure npm run dev is running.');
    }
  };

  return (
    <main className="page-shell auth-page">
      <form className="auth-card" onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>Reset password</h1>
        <p>Enter your email and we will send a password reset link.</p>
        <label>
          Email
          <input type="email" {...register('email', { required: 'Email is required.' })} />
        </label>
        {errors.email && <p className="field-error">{errors.email.message}</p>}
        <button className="button primary" disabled={isSubmitting}>
          {isSubmitting ? 'Sending...' : 'Send reset link'}
        </button>
        {message && <p className={`form-message ${messageType}`}>{message}</p>}
        <p><Link to="/login">Back to login</Link></p>
      </form>
    </main>
  );
}
