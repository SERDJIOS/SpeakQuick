import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../services/api.js';

export function RegisterPage() {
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
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessageType('error');
        setMessage(data.message || 'Registration failed');
        return;
      }

      localStorage.setItem('speakquick_token', data.token);
      setMessageType('success');
      setMessage(`Student account created for ${data.user.email}. Redirecting...`);
      setTimeout(() => navigate('/student'), 700);
    } catch {
      setMessageType('error');
      setMessage('Backend is not reachable. Make sure npm run dev is running.');
    }
  };

  return (
    <main className="page-shell auth-page">
      <form className="auth-card" onSubmit={handleSubmit(onSubmit)}>
        <Link className="back-link" to="/">SpeakQuick</Link>
        <h1>Register student</h1>
        <label>Name<input {...register('name', { required: 'Name is required.' })} /></label>
        {errors.name && <p className="field-error">{errors.name.message}</p>}
        <label>Email<input type="email" {...register('email', { required: 'Email is required.' })} /></label>
        {errors.email && <p className="field-error">{errors.email.message}</p>}
        <label>
          Password
          <input
            type="password"
            {...register('password', {
              required: 'Password is required.',
              minLength: { value: 8, message: 'Password must be at least 8 characters.' },
            })}
          />
        </label>
        {errors.password && <p className="field-error">{errors.password.message}</p>}
        <button className="button primary" disabled={isSubmitting}>{isSubmitting ? 'Creating...' : 'Create account'}</button>
        {message && <p className={`form-message ${messageType}`}>{message}</p>}
        <p>Already have an account? <Link to="/login">Log in</Link></p>
      </form>
    </main>
  );
}
