import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useAuth } from '../../store/AuthProvider.jsx';
import { apiRequest } from '../../services/api.js';
import { Avatar } from './Avatar.jsx';

const SIDE = 320;

// Фото обрезается по центру до квадрата и ужимается в браузере: на сервер уходит ~20–40 КБ.
async function squareJpeg(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIDE;
  canvas.height = SIDE;
  const context = canvas.getContext('2d');
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, SIDE, SIDE);
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', 0.86);
}

export function ProfileEditor({ onClose }) {
  const { t } = useI18n();
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  // undefined — фото не трогали, строка — новое фото, null — фото удаляется.
  const [photo, setPhoto] = useState(undefined);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInput = useRef(null);
  const nameInput = useRef(null);
  const hasPhoto = photo === undefined ? Boolean(user.avatarVersion) : Boolean(photo);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    nameInput.current?.focus();
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const choose = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    try { setPhoto(await squareJpeg(file)); }
    catch { setError(t('profile.photoError')); }
  };

  const save = async event => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      let next = user;
      if (name.trim() !== user.name) next = (await apiRequest('/auth/me', { method: 'PATCH', body: { name } })).user;
      if (typeof photo === 'string') next = (await apiRequest('/auth/me/avatar', { method: 'PUT', body: { image: photo } })).user;
      if (photo === null && user.avatarVersion) next = (await apiRequest('/auth/me/avatar', { method: 'DELETE' })).user;
      setUser(next);
      onClose();
    } catch (error) {
      setError(error.message);
      setSaving(false);
    }
  };

  const preview = typeof photo === 'string'
    ? <span className="avatar has-photo" style={{ '--avatar-size': '132px' }} aria-hidden="true"><img src={photo} alt="" /></span>
    : <Avatar person={photo === null ? { ...user, avatarVersion: null } : user} size={132} />;

  return <div className="lesson-planner-backdrop" role="dialog" aria-modal="true" aria-label={t('profile.edit')} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="lesson-planner profile-editor" onSubmit={save}>
      <header>
        <span>{t(user.role === 'student' ? 'profile.hintStudent' : 'profile.hintTeacher')}</span>
        <h2>{t('profile.title')}</h2>
        <button type="button" className="workspace-icon" aria-label={t('common.close')} onClick={onClose}><X size={18} /></button>
      </header>
      <div className="profile-photo">
        <button type="button" className="profile-photo-pick" onClick={() => fileInput.current?.click()} aria-label={t(hasPhoto ? 'profile.change' : 'profile.upload')}>
          {preview}
          <span className="profile-photo-badge" aria-hidden="true"><Camera size={18} /></span>
        </button>
        <div>
          <button type="button" className="button secondary" onClick={() => fileInput.current?.click()}><Camera size={17} />{t(hasPhoto ? 'profile.change' : 'profile.upload')}</button>
          {hasPhoto && <button type="button" className="profile-photo-remove" onClick={() => setPhoto(null)}><Trash2 size={15} />{t('profile.remove')}</button>}
          <small>{t('profile.photoFormats')}</small>
        </div>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choose} />
      </div>
      <label>{t('profile.name')}<input ref={nameInput} value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={80} required autoComplete="name" /></label>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <footer>
        <button type="button" className="button secondary" onClick={onClose}>{t('common.cancel')}</button>
        <button className="button primary" disabled={saving}><Check size={17} />{t(saving ? 'profile.saving' : 'profile.save')}</button>
      </footer>
    </form>
  </div>;
}
