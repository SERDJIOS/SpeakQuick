const TOKEN_KEY = 'speakquick_token';

export const getAccessToken = () => sessionStorage.getItem(TOKEN_KEY);

export function saveAccessToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
  localStorage.removeItem(TOKEN_KEY);
}

export function clearAccessToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
}
