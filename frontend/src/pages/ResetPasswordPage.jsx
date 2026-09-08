import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../services/api.js';

export function ResetPasswordPage({ token }) {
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

    const response = await fetch(`${API_BASE_URL}/auth/reset-password/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await response.json();

    if (!response.ok) {
      setMessageType('error');
      setMessage(data.message || 'Reset failed');
      return;
    }

    setMessageType('success');
    setMessage('Password updated. Redirecting to login...');
    setTimeout(() => navigate('/login'), 1200);
  };

  return (
    <main className="page-shell auth-page">
      <form className="auth-card" onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>Set new password</h1>
        <label>
          New password
          <input
            type="password"
            {...register('password', {
              required: 'Password is required.',
              minLength: {
                value: 8,
                message: 'Password must be at least 8 characters.',
              },
            })}
          />
        </label>
        {errors.password && <p className="field-error">{errors.password.message}</p>}
        <button className="button primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save password'}
        </button>
        {message && <p className={`form-message ${messageType}`}>{message}</p>}
        <p><Link to="/login">Back to login</Link></p>
      </form>
    </main>
  );
}
