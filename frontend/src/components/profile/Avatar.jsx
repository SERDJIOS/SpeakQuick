import { useState } from 'react';
import { API_BASE_URL } from '../../services/api.js';
import './profile.css';

export const avatarUrl = person => person?.id && person.avatarVersion
  ? `${API_BASE_URL}/users/${person.id}/avatar?v=${person.avatarVersion}`
  : null;

const initials = name => (name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

// Фото собеседника или его инициалы, если фото нет или оно не загрузилось.
export function Avatar({ person, size = 40, className = '' }) {
  const url = avatarUrl(person);
  const [failed, setFailed] = useState(null);
  const showPhoto = url && failed !== url;
  return <span className={`avatar ${showPhoto ? 'has-photo' : ''} ${className}`} style={{ '--avatar-size': `${size}px` }} aria-hidden="true">
    {showPhoto
      ? <img src={url} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(url)} />
      : <span>{initials(person?.name)}</span>}
  </span>;
}
