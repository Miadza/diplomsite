import axios from 'axios';

const api = axios.create({
  baseURL: 'https://kinopoiskapiunofficial.tech/api',
  headers: { 'X-API-KEY': process.env.KINOPOISK_API_KEY || '' },
  timeout: 12000,
});


function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a = '', b = '') {
  a = normalizeText(a);
  b = normalizeText(b);
  if (!a) return b.length;
  if (!b) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

function fuzzyTitleScore(movie, keyword = '') {
  const q = normalizeText(keyword);
  if (!q) return 0;
  const title = normalizeText(`${movie.nameRu || ''} ${movie.nameOriginal || ''}`);
  if (!title) return 0;
  if (title.includes(q)) return 100;

  const qWords = q.split(' ').filter(Boolean);
  const titleWords = title.split(' ').filter(Boolean);
  let score = 0;

  for (const qw of qWords) {
    let best = 0;
    for (const tw of titleWords) {
      if (tw.startsWith(qw) || qw.startsWith(tw)) best = Math.max(best, 80);
      const dist = levenshtein(qw, tw);
      const maxLen = Math.max(qw.length, tw.length, 1);
      const similarity = Math.round((1 - dist / maxLen) * 100);
      best = Math.max(best, similarity);
    }
    score += best;
  }

  return Math.round(score / Math.max(qWords.length, 1));
}

function isFuzzyMatch(movie, keyword = '') {
  if (!keyword) return true;
  return fuzzyTitleScore(movie, keyword) >= 48;
}

export function normalizeMovie(movie = {}) {
  return {
    kinopoiskId: movie.kinopoiskId || movie.filmId,
    nameRu: movie.nameRu || movie.nameOriginal || movie.nameEn || 'Без названия',
    nameOriginal: movie.nameOriginal || movie.nameEn || '',
    posterUrlPreview: movie.posterUrlPreview || movie.posterUrl || '',
    posterUrl: movie.posterUrl || movie.posterUrlPreview || '',
    coverUrl: movie.coverUrl || '',
    logoUrl: movie.logoUrl || '',
    year: movie.year || '',
    rating: Number(movie.ratingKinopoisk || movie.rating || movie.ratingImdb || 0) || 0,
    genres: movie.genres || [],
    countries: movie.countries || [],
    type: movie.type || 'FILM',
    filmLength: movie.filmLength || '',
    slogan: movie.slogan || '',
    description: movie.description || movie.shortDescription || '',
    shortDescription: movie.shortDescription || '',
  };
}

function titleIncludes(movie, keyword = '') {
  return fuzzyTitleScore(movie, keyword) >= 48;
}

function relevance(movie, { keyword, genre, yearFrom, country, type }) {
  let score = 0;
  if (keyword) score += Math.round(fuzzyTitleScore(movie, keyword) * 0.45);
  if (genre && movie.genres?.some((g) => g.genre?.toLowerCase() === genre.toLowerCase())) score += 25;
  if (country && movie.countries?.some((c) => c.country?.toLowerCase() === country.toLowerCase())) score += 20;
  if (yearFrom && Number(movie.year) >= Number(yearFrom)) score += 10;
  if (type && type !== 'ALL' && movie.type === type) score += 10;
  score += Math.min(Number(movie.rating) || 0, 10);
  return score;
}

export async function getFilters() {
  const { data } = await api.get('/v2.2/films/filters');
  return data;
}


function keywordVariants(keyword = '') {
  const q = String(keyword || '').trim();
  const variants = [q];
  const typoHints = {
    'интерстелар': 'интерстеллар',
    'интерстеллер': 'интерстеллар',
    'темны': 'темный',
    'тёмны': 'темный',
    'властелн': 'властелин',
    'форсажж': 'форсаж',
    'матрца': 'матрица',
    'гарри потр': 'гарри поттер',
    'человек паукк': 'человек паук',
  };
  const normalized = normalizeText(q);
  for (const [bad, good] of Object.entries(typoHints)) {
    if (normalized.includes(bad) && !variants.includes(good)) variants.push(good);
  }
  return variants.filter(Boolean);
}

export async function getSuggestions(keyword = '') {
  const q = String(keyword || '').trim();
  if (q.length < 2) return [];

  const variants = keywordVariants(q);

  const collected = [];
  for (const variant of variants) {
    try {
      const { data } = await api.get('/v2.1/films/search-by-keyword', { params: { keyword: variant, page: 1 } });
      collected.push(...(data.films || []));
    } catch {
      // пропускаем отдельную неудачную попытку
    }
  }

  return collected
    .map(normalizeMovie)
    .filter((m) => m.kinopoiskId)
    .map((m) => ({ ...m, smartScore: fuzzyTitleScore(m, q) }))
    .filter((m) => m.smartScore >= 35 || normalizeText(m.nameRu).includes(normalizeText(q).slice(0, 3)))
    .sort((a, b) => b.smartScore - a.smartScore || b.rating - a.rating)
    .filter((m, index, arr) => arr.findIndex((x) => x.kinopoiskId === m.kinopoiskId) === index)
    .slice(0, 10);
}

export async function getMovieDetails(id) {
  const { data } = await api.get(`/v2.2/films/${id}`);
  let staff = [];
  try {
    const staffResponse = await api.get('/v1/staff', { params: { filmId: id } });
    staff = staffResponse.data || [];
  } catch {
    staff = [];
  }

  const directors = staff
    .filter((person) => String(person.professionKey || '').toUpperCase() === 'DIRECTOR')
    .slice(0, 6)
    .map((person) => person.nameRu || person.nameEn)
    .filter(Boolean);

  const actors = staff
    .filter((person) => String(person.professionKey || '').toUpperCase() === 'ACTOR')
    .slice(0, 12)
    .map((person) => person.nameRu || person.nameEn)
    .filter(Boolean);

  return { ...normalizeMovie(data), directors, actors };
}

export async function getMovies(params = {}) {
  const { keyword, genreId, countryId, yearFrom, yearTo, type = 'ALL', page = 1 } = params;
  let items = [];

  if (keyword) {
    const variants = keywordVariants(keyword);
    for (const variant of variants) {
      try {
        const { data } = await api.get('/v2.1/films/search-by-keyword', { params: { keyword: variant, page } });
        items.push(...(data.films || []));
      } catch {
        // если один вариант не сработал, пробуем остальные
      }
    }
  } else {
    const { data } = await api.get('/v2.2/films', {
      params: {
        genres: genreId || undefined,
        countries: countryId || undefined,
        order: 'RATING',
        type: type === 'ALL' ? 'ALL' : type,
        ratingFrom: 0,
        ratingTo: 10,
        yearFrom: yearFrom || 1980,
        yearTo: yearTo || new Date().getFullYear(),
        page,
      },
    });
    items = data.items || [];
  }

  return items
    .map(normalizeMovie)
    .filter((m) => m.kinopoiskId)
    .filter((m) => !keyword || isFuzzyMatch(m, keyword))
    .filter((m) => !params.genre || m.genres?.some((g) => g.genre?.toLowerCase() === String(params.genre).toLowerCase()))
    .filter((m) => !params.country || m.countries?.some((c) => c.country?.toLowerCase() === String(params.country).toLowerCase()))
    .filter((m) => !type || type === 'ALL' || m.type === type)
    .filter((m) => !yearFrom || Number(m.year) >= Number(yearFrom))
    .filter((m, index, arr) => arr.findIndex((x) => x.kinopoiskId === m.kinopoiskId) === index)
    .map((m) => ({ ...m, relevance: relevance(m, params), smartScore: keyword ? fuzzyTitleScore(m, keyword) : 0 }))
    .sort((a, b) => b.relevance - a.relevance);
}

export async function getTrends(params = {}) {
  const { type = 'ALL', page = 1 } = params;
  const { data } = await api.get('/v2.2/films', {
    params: {
      order: 'NUM_VOTE',
      type: type === 'ALL' ? 'ALL' : type,
      ratingFrom: 7,
      ratingTo: 10,
      yearFrom: 2020,
      yearTo: new Date().getFullYear(),
      page,
    },
  });
  return (data.items || []).map(normalizeMovie).filter((m) => m.kinopoiskId);
}

export async function getRandomMovie(params = {}) {
  const movies = await getMovies(params);
  if (!movies.length) return null;
  return movies[Math.floor(Math.random() * movies.length)];
}
