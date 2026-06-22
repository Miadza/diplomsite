const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
let getToken = () => '';
export const setTokenGetter = (fn) => { getToken = fn; };

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Ошибка запроса');
  return data;
}

const qs = (params = {}) => '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString();

export const api = {
  filters: () => request('/movies/filters'),
  movies: (params) => request('/movies' + qs(params)),
  suggest: (keyword) => request('/movies/suggest' + qs({ keyword })),
  movieDetails: (id) => request(`/movies/details/${id}`),
  trends: (params) => request('/movies/trends' + qs(params)),
  random: (params) => request('/movies/random' + qs(params)),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  profile: () => request('/profile'),
  subscription: () => request('/subscription'),
  startTrial: () => request('/subscription/trial', { method: 'POST' }),
  changePlan: (plan) => request('/subscription/change', { method: 'POST', body: JSON.stringify({ plan }) }),
  switchProfile: (id) => request(`/profile/switch/${id}`, { method: 'POST' }),
  favorites: () => request('/favorites'),
  addFavorite: (movie) => request('/favorites', { method: 'POST', body: JSON.stringify(movie) }),
  removeFavorite: (kinopoiskId) => request(`/favorites/${kinopoiskId}`, { method: 'DELETE' }),
  quizRecommendations: (answers) => request('/ai/quiz', { method: 'POST', body: JSON.stringify(answers) }),
};
