import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Film, LogOut, Search, Shuffle, Sparkles, UserRound, Plus, Minus, Send, Youtube, Instagram, Play, ArrowLeft, X } from 'lucide-react';
import { api, setTokenGetter } from './services/api.js';
import './styles/main.css';

const currentYear = new Date().getFullYear();
const initialFilters = { keyword: '', genreId: '', genre: '', countryId: '', country: '', yearFrom: '2018', type: 'ALL' };
const fallbackPoster = 'https://placehold.co/500x750/12131b/f8fafc?text=MovieMind';

const planInfo = {
  basic: {
    title: 'Базовая', price: '0 ₽', trial: false,
    description: 'Стартовый тариф для знакомства с сервисом и сохранения любимых фильмов.',
    features: ['HD качество', '1 профиль', 'Избранное', 'История просмотров', 'Реклама в интерфейсе']
  },
  recommended: {
    title: 'Рекомендуемая', price: '199 ₽/мес', trial: true,
    description: 'Оптимальный тариф для активного поиска фильмов и сериалов. Можно попробовать бесплатно 7 дней.',
    features: ['Full HD', 'Без рекламы', 'Умные рекомендации', 'Список «Посмотреть позже»', 'До 3 связанных профилей', 'Расширенная персонализация']
  },
  premium: {
    title: 'Premium', price: '399 ₽/мес', trial: false,
    description: 'Максимальный тариф для семейного использования и расширенных возможностей.',
    features: ['4K Ultra HD', 'До 5 профилей', 'Детский режим', 'PIN-код', 'Приоритет новинок', 'Премиум рекомендации']
  }
};



const publicDomainVideos = [
  {
    id: 'archive-publicmovies',
    title: 'Public Domain Movies Collection',
    subtitle: 'Коллекция фильмов в общественном достоянии на Internet Archive',
    embedUrl: 'https://archive.org/embed/publicmovies212',
    poster: 'https://placehold.co/900x520/181923/f8fafc?text=Public+Domain+Movies',
  },
  {
    id: 'things-to-come',
    title: 'Things to Come, 1936',
    subtitle: 'Классическая фантастика в открытом доступе',
    embedUrl: 'https://archive.org/embed/acfrma-Things_To_Come_1936_-_Public_Domain_Movies__Full',
    poster: 'https://placehold.co/900x520/181923/f8fafc?text=Things+to+Come+1936',
  },
];

const quizQuestions = [
  {
    key: 'mood',
    title: 'Какое настроение сейчас?',
    options: [
      ['relax', 'Хочу расслабиться'],
      ['think', 'Хочу подумать'],
      ['adrenaline', 'Нужно больше драйва'],
      ['fear', 'Хочу напряжения'],
      ['romance', 'Хочу романтики'],
      ['fantasy', 'Хочу фантастики'],
    ],
  },
  {
    key: 'format',
    title: 'Что ищем?',
    options: [['ALL','Не важно'], ['FILM','Фильм'], ['TV_SERIES','Сериал']],
  },
  {
    key: 'company',
    title: 'С кем будете смотреть?',
    options: [['alone','Один'], ['friends','С друзьями'], ['family','С семьёй'], ['date','Вдвоём']],
  },
  {
    key: 'pace',
    title: 'Какой темп нужен?',
    options: [['slow','Спокойный'], ['medium','Средний'], ['fast','Динамичный']],
  },
  {
    key: 'year',
    title: 'Насколько свежее?',
    options: [['1980','Любые годы'], ['2000','После 2000'], ['2015','После 2015'], ['2020','После 2020']],
  },
];

function getTrialDaysLeft(subscription) {
  if (!subscription?.trial_ends_at) return null;
  const diff = new Date(subscription.trial_ends_at) - new Date();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function App() {
  const [page, setPage] = useState('home');
  const [prevPage, setPrevPage] = useState('home');
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [subscription, setSubscription] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [creatingLinkedProfile, setCreatingLinkedProfile] = useState(false);
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');
  const [movies, setMovies] = useState([]);
  const [trends, setTrends] = useState([]);
  const [films, setFilms] = useState([]);
  const [series, setSeries] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [genres, setGenres] = useState([]);
  const [countries, setCountries] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [filters, setFilters] = useState(initialFilters);
  const [randomMovie, setRandomMovie] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [quizAnswers, setQuizAnswers] = useState({ mood: 'relax', format: 'ALL', company: 'alone', pace: 'medium', year: '2015' });
  const [quizResult, setQuizResult] = useState(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [watchMovie, setWatchMovie] = useState(null);
  const [activePublicVideo, setActivePublicVideo] = useState(publicDomainVideos[0]);

  setTokenGetter(() => token);
  const favoriteIds = new Set(favorites.map((m) => Number(m.kinopoiskId)));

  async function loadAccount() {
    if (!token) { setSubscription(null); setProfiles([]); return; }
    try {
      const data = await api.profile();
      setUser(data.user);
      setSubscription(data.subscription);
      setProfiles(data.profiles || []);
      localStorage.setItem('user', JSON.stringify(data.user));
    } catch (e) {
      console.error(e);
    }
  }



  async function runQuiz() {
    setQuizLoading(true);
    setNotice('');
    try {
      const data = await api.quizRecommendations(quizAnswers);
      setQuizResult(data);
      setPage('quizResult');
    } catch (e) {
      setNotice(e.message || 'Не удалось получить рекомендации по опросу');
    } finally {
      setQuizLoading(false);
    }
  }

  function openWatch(movie) {
    setPrevPage('detail');
    setWatchMovie(movie || selectedMovie);
    setPage('watch');
  }

  function openPublicVideo(video) {
    setActivePublicVideo(video);
    setWatchMovie(null);
    setPage('watch');
  }

  async function startRecommendedTrial() {
    if (!user) { setPage('login'); setNotice('Войдите в аккаунт, чтобы активировать пробную подписку'); return; }
    try {
      const data = await api.startTrial();
      setSubscription(data.subscription);
      await loadAccount();
      setNotice('Пробная подписка «Рекомендуемая» активирована на 7 дней');
      setPage('profile');
    } catch (e) { setNotice(e.message); }
  }

  async function changePlan(plan) {
    if (!user) { setPage('login'); return; }
    try {
      const data = await api.changePlan(plan);
      setSubscription(data.subscription);
      await loadAccount();
      setNotice('Подписка обновлена');
      setPage('profile');
    } catch (e) { setNotice(e.message); }
  }

  async function switchProfile(id) {
    try {
      const payload = await api.switchProfile(id);
      saveAuth(payload, 'profile');
    } catch (e) { setNotice(e.message); }
  }

  async function openMovie(movie, backPage = page) {
    if (!movie?.kinopoiskId) return;
    setPrevPage(backPage);
    setSelectedMovie(movie);
    setPage('detail');
    setDetailLoading(true);
    setNotice('');
    try {
      const fullMovie = await api.movieDetails(movie.kinopoiskId);
      setSelectedMovie({ ...movie, ...fullMovie });
    } catch (e) { setNotice(e.message || 'Не удалось загрузить подробности фильма'); }
    finally { setDetailLoading(false); }
  }

  async function loadSuggestions(keyword) {
    if (!keyword || keyword.trim().length < 2) { setSuggestions([]); return; }
    setSuggestLoading(true);
    try { setSuggestions(await api.suggest(keyword)); }
    catch { setSuggestions([]); }
    finally { setSuggestLoading(false); }
  }

  async function loadMovies(custom = filters) {
    setLoading(true); setNotice('');
    try { setMovies(await api.movies(custom)); }
    catch (e) { setNotice(e.message); }
    finally { setLoading(false); }
  }

  async function loadHome() {
    try {
      const [trendData, filmData, seriesData] = await Promise.all([
        api.trends({ type: 'ALL' }),
        api.movies({ type: 'FILM', yearFrom: 2018 }),
        api.movies({ type: 'TV_SERIES', yearFrom: 2018 }),
      ]);
      setTrends(trendData); setFilms(filmData); setSeries(seriesData);
    } catch (e) { setNotice(e.message); }
  }

  async function loadFavorites() {
    if (!token) { setFavorites([]); return; }
    try { setFavorites(await api.favorites()); }
    catch { setFavorites([]); }
  }

  async function toggleFavorite(movie) {
    if (!user) { setNotice('Чтобы добавлять фильмы в личный кабинет, войдите в аккаунт'); setPage('login'); return; }
    const exists = favoriteIds.has(Number(movie.kinopoiskId));
    try {
      if (exists) await api.removeFavorite(movie.kinopoiskId);
      else await api.addFavorite(movie);
      await loadFavorites();
    } catch (e) { setNotice(e.message); }
  }

  async function loadRandom() {
    setLoading(true); setNotice('');
    try { setRandomMovie(await api.random(filters)); setPage('random'); }
    catch (e) { setNotice(e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    api.filters().then((data) => { setGenres(data.genres || []); setCountries(data.countries || []); }).catch(() => {});
    loadMovies(); loadHome();
  }, []);

  useEffect(() => { loadFavorites(); loadAccount(); }, [token]);

  function saveAuth(payload, nextPage = 'profile') {
    setUser(payload.user); setToken(payload.token);
    localStorage.setItem('user', JSON.stringify(payload.user));
    localStorage.setItem('token', payload.token);
    setCreatingLinkedProfile(false);
    setPage(nextPage);
  }

  function logout() {
    setUser(null); setToken(''); setFavorites([]); setSubscription(null); setProfiles([]);
    localStorage.removeItem('user'); localStorage.removeItem('token'); setPage('home');
  }

  const cardProps = { favoriteIds, toggleFavorite, openMovie };

  return <div className="app-shell">
    <Header page={page} setPage={setPage} user={user} logout={logout} />
    {notice && <div className="notice">{notice}</div>}
    {page === 'home' && <Home setPage={setPage} loadRandom={loadRandom} trends={trends} films={films} series={series} user={user} startRecommendedTrial={startRecommendedTrial} changePlan={changePlan} openPublicVideo={openPublicVideo} {...cardProps} />}
    {page === 'subscriptions' && <Subscriptions full user={user} subscription={subscription} startRecommendedTrial={startRecommendedTrial} changePlan={changePlan} />}
    {page === 'trends' && <ListPage title="Тренды" subtitle="Самые заметные фильмы и сериалы с высоким рейтингом и большим числом оценок." movies={trends} {...cardProps} />}
    {page === 'films' && <ListPage title="Фильмы" subtitle="Подборка рейтинговых фильмов из Kinopoisk Api Unofficial." movies={films} {...cardProps} />}
    {page === 'series' && <ListPage title="Сериалы" subtitle="Популярные сериалы, которые можно сохранить в личный кабинет." movies={series} {...cardProps} />}
    {page === 'quiz' && <QuizPage answers={quizAnswers} setAnswers={setQuizAnswers} runQuiz={runQuiz} loading={quizLoading} />}
    {page === 'quizResult' && <QuizResult result={quizResult} setPage={setPage} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />}
    {page === 'watch' && <WatchPage movie={watchMovie} subscription={subscription} publicVideos={publicDomainVideos} activeVideo={activePublicVideo} setActiveVideo={setActivePublicVideo} openPublicVideo={openPublicVideo} back={() => setPage(prevPage || 'detail')} setPage={setPage} />}
    {page === 'movies' && <MoviesPage filters={filters} setFilters={setFilters} genres={genres} countries={countries} suggestions={suggestions} setSuggestions={setSuggestions} suggestLoading={suggestLoading} loadSuggestions={loadSuggestions} movies={movies} loading={loading} loadMovies={loadMovies} loadRandom={loadRandom} {...cardProps} />}
    {page === 'detail' && <MovieDetail movie={selectedMovie} loading={detailLoading} back={() => setPage(prevPage || 'home')} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openWatch={openWatch} />}
    {page === 'random' && <RandomPage movie={randomMovie} loadRandom={loadRandom} loading={loading} {...cardProps} />}
    {page === 'login' && <AuthForm mode="login" saveAuth={saveAuth} switchMode={() => setPage('register')} />}
    {page === 'register' && <AuthForm mode="register" saveAuth={saveAuth} switchMode={() => { setCreatingLinkedProfile(false); setPage('login'); }} parentUserId={creatingLinkedProfile && user ? (user.parent_user_id || user.id) : null} linked={creatingLinkedProfile} />}
    {page === 'profile' && <Profile user={user} subscription={subscription} setPage={setPage} favorites={favorites} logout={logout} startRecommendedTrial={startRecommendedTrial} {...cardProps} />}
    {page === 'profiles' && <ProfilesPage user={user} profiles={profiles} switchProfile={switchProfile} createLinkedProfile={() => { setCreatingLinkedProfile(true); setPage('register'); }} />}
    {page === 'settings' && <SettingsPage setPage={setPage} subscription={subscription} />}
    <Footer />
  </div>;
}

function Header({ page, setPage, user, logout }) {
  const nav = [['home','Главная'], ['movies','Умный поиск'], ['quiz','Что посмотреть?'], ['trends','Тренды'], ['films','Фильмы'], ['series','Сериалы']];
  return <header className="header">
    <button className="logo" onClick={() => setPage('home')}><Film /> MovieMind</button>
    <nav>{nav.map(([id,label]) => <button key={id} className={page===id?'active':''} onClick={() => setPage(id)}>{label}</button>)}</nav>
    <div className="auth-area">{user ? <ProfileMenu setPage={setPage} logout={logout} user={user} /> : <><button onClick={() => setPage('login')}>Вход</button><button className="accent" onClick={() => setPage('register')}>Регистрация</button></>}</div>
  </header>;
}

function ProfileMenu({ setPage, logout, user }) {
  const [open, setOpen] = useState(false);
  return <div className="profile-menu-wrap">
    <button className="profile-avatar-btn" onClick={() => setOpen(!open)}><UserRound size={18}/>{user.name}</button>
    {open && <div className="profile-dropdown">
      <button onClick={() => { setPage('profile'); setOpen(false); }}>Личный кабинет</button>
      <button onClick={() => { setPage('profiles'); setOpen(false); }}>Управление профилями</button>
      <button onClick={() => { setPage('settings'); setOpen(false); }}>Настройки</button>
      <button onClick={() => { setPage('subscriptions'); setOpen(false); }}>Подписка</button>
      <button className="danger-btn" onClick={logout}><LogOut size={16}/> Выйти</button>
    </div>}
  </div>;
}

function Home({ setPage, loadRandom, trends, films, series, favoriteIds, toggleFavorite, openMovie, user, startRecommendedTrial, changePlan, openPublicVideo }) {
  return <main>
    <section className="hero-wide"><div><span className="eyebrow"><Sparkles size={16}/> Онлайн-кинотеатр с умным поиском</span><h1>Найди, что посмотреть</h1><p>Большая стартовая зона сразу объясняет назначение сервиса: поиск фильмов и сериалов без долгого выбора. Ниже — тренды, фильмы, сериалы и подписки.</p><div className="hero-actions"><button className="accent big" onClick={() => setPage('movies')}><Search/> Начать поиск</button><button className="big" onClick={() => setPage('quiz')}><Sparkles/> Не знаете, что посмотреть?</button><button className="big" onClick={loadRandom}><Shuffle/> Случайный фильм</button></div></div></section>
    <HomeSection title="Тренды" page="trends" setPage={setPage} movies={trends.slice(0, 6)} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />
    <HomeSection title="Фильмы" page="films" setPage={setPage} movies={films.slice(0, 6)} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />
    <HomeSection title="Сериалы" page="series" setPage={setPage} movies={series.slice(0, 6)} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />
    <PublicVideosPreview openPublicVideo={openPublicVideo} />
    <Subscriptions user={user} startRecommendedTrial={startRecommendedTrial} changePlan={changePlan} />
  </main>;
}

function HomeSection({ title, page, setPage, movies, favoriteIds, toggleFavorite, openMovie }) {
  return <section className="content block-section"><div className="section-title"><div><h2>{title}</h2><p>Карточки можно открыть для подробностей или добавить в личный кабинет.</p></div><button className="accent" onClick={() => setPage(page)}>Смотреть больше</button></div><div className="movie-grid">{movies.map(m => <MovieCard key={m.kinopoiskId} movie={m} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />)}</div></section>;
}

function ListPage({ title, subtitle, movies, favoriteIds, toggleFavorite, openMovie }) {
  return <main className="content"><div className="section-title"><div><h2>{title}</h2><p>{subtitle}</p></div></div><div className="movie-grid">{movies.map(m => <MovieCard key={m.kinopoiskId} movie={m} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />)}</div></main>;
}

function MoviesPage({ filters, setFilters, genres, countries, suggestions, setSuggestions, suggestLoading, loadSuggestions, movies, loading, loadMovies, loadRandom, favoriteIds, toggleFavorite, openMovie }) {
  const searchRef = useRef(null);
  useEffect(() => { function onKeyDown(e) { if (e.key === 'Escape') setSuggestions([]); } function onPointerDown(e) { if (searchRef.current && !searchRef.current.contains(e.target)) setSuggestions([]); } document.addEventListener('keydown', onKeyDown); document.addEventListener('mousedown', onPointerDown); return () => { document.removeEventListener('keydown', onKeyDown); document.removeEventListener('mousedown', onPointerDown); }; }, [setSuggestions]);
  function update(key, value) { const next = { ...filters, [key]: value }; if (key === 'genreId') next.genre = genres.find(g => String(g.id) === String(value))?.genre || ''; if (key === 'countryId') next.country = countries.find(c => String(c.id) === String(value))?.country || ''; setFilters(next); if (key === 'keyword') loadSuggestions(value); }
  function submitSearch(e) { e.preventDefault(); setSuggestions([]); loadMovies(filters); }
  function chooseSuggestion(movie) { setFilters({ ...filters, keyword: movie.nameRu }); setSuggestions([]); openMovie(movie, 'movies'); }
  const years = Array.from({ length: currentYear - 1970 + 1 }, (_, i) => currentYear - i);
  return <main className="content"><div className="section-title"><div><h2>Каталог и умный поиск</h2><p>Поиск анализирует введённые буквы и слова, показывает подсказки, а результат можно запустить клавишей Enter.</p></div><button className="accent" onClick={() => loadMovies(filters)}>Искать</button></div><form className="smart-search-panel" onSubmit={submitSearch} ref={searchRef}><div className="search-line"><Search size={20}/><input value={filters.keyword} onChange={(e)=>update('keyword', e.target.value)} onFocus={() => loadSuggestions(filters.keyword)} placeholder="Введите название: тёмный, интерстеллар, кухня..." /><button className="accent" type="submit">Искать</button></div>{(suggestions.length > 0 || suggestLoading) && <div className="suggestions"><div className="suggestions-head"><b>Похожие фильмы и сериалы</b><button type="button" onClick={() => setSuggestions([])}><X size={16}/></button></div>{suggestLoading && <span className="suggestion-loading">Подбираю варианты...</span>}{suggestions.map(m => <button type="button" key={m.kinopoiskId} className="suggestion-item" onClick={() => chooseSuggestion(m)}><img src={m.posterUrlPreview || fallbackPoster} onError={(e)=>{e.currentTarget.src = fallbackPoster;}} alt={m.nameRu}/><span><b>{m.nameRu}</b><small>{m.year || 'год не указан'} · {m.type === 'TV_SERIES' ? 'сериал' : 'фильм'} · ★ {m.rating || '—'}</small></span></button>)}</div>}<div className="filter-boxes compact-filters"><label><span>Жанр</span><select value={filters.genreId} onChange={(e)=>update('genreId', e.target.value)}><option value="">Любой жанр</option>{genres.map(g => <option key={g.id} value={g.id}>{g.genre}</option>)}</select></label><label><span>Страна</span><select value={filters.countryId} onChange={(e)=>update('countryId', e.target.value)}><option value="">Любая страна</option>{countries.map(c => <option key={c.id} value={c.id}>{c.country}</option>)}</select></label><label><span>Год от</span><select value={filters.yearFrom} onChange={(e)=>update('yearFrom', e.target.value)}><option value="">Любой год</option>{years.map(y => <option key={y} value={y}>{y}</option>)}</select></label><label><span>Тип</span><select value={filters.type} onChange={(e)=>update('type', e.target.value)}><option value="ALL">Фильмы и сериалы</option><option value="FILM">Фильмы</option><option value="TV_SERIES">Сериалы</option></select></label><button type="button" onClick={loadRandom}><Shuffle size={18}/> Случайно</button></div></form>{loading ? <div className="loader">Загрузка...</div> : <div className="movie-grid detailed-grid">{movies.map(m => <MovieCard key={m.kinopoiskId} movie={m} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />)}</div>}</main>;
}



function PublicVideosPreview({ openPublicVideo }) {
  return <section className="content block-section">
    <div className="section-title">
      <div>
        <h2>Бесплатный открытый просмотр</h2>
        <p>Легальный демо-раздел с фильмами из открытого доступа. Для обычных карточек Kinopoisk используется современная заглушка плеера, потому что API не передаёт видеопоток.</p>
      </div>
    </div>
    <div className="public-video-grid">
      {publicDomainVideos.map(video => <article className="public-video-card" key={video.id} onClick={() => openPublicVideo(video)}>
        <img src={video.poster} alt={video.title}/>
        <div>
          <span className="eyebrow"><Play size={14}/> Открытый доступ</span>
          <h3>{video.title}</h3>
          <p>{video.subtitle}</p>
          <button className="accent">Открыть плеер</button>
        </div>
      </article>)}
    </div>
  </section>;
}

function QuizPage({ answers, setAnswers, runQuiz, loading }) {
  function choose(key, value) {
    setAnswers({ ...answers, [key]: value });
  }

  return <main className="content quiz-page">
    <div className="quiz-hero">
      <span className="eyebrow"><Sparkles size={16}/> Мини-опрос</span>
      <h1>Не знаете, что посмотреть?</h1>
      <p>Ответьте на несколько вопросов, и сайт подберёт фильмы и сериалы по настроению, темпу, компании и формату. Если указан DeepSeek API ключ, рекомендации дополнительно анализируются через AI; без ключа работает локальная логика.</p>
    </div>

    <div className="quiz-grid">
      {quizQuestions.map(question => <section className="quiz-card" key={question.key}>
        <h3>{question.title}</h3>
        <div className="quiz-options">
          {question.options.map(([value, label]) => <button
            key={value}
            className={answers[question.key] === value ? 'accent' : ''}
            onClick={() => choose(question.key, value)}
          >{label}</button>)}
        </div>
      </section>)}
    </div>

    <div className="quiz-actions">
      <button className="accent big" onClick={runQuiz} disabled={loading}>{loading ? 'Подбираю...' : 'Подобрать фильмы'}</button>
    </div>
  </main>;
}

function QuizResult({ result, setPage, favoriteIds, toggleFavorite, openMovie }) {
  if (!result) return <main className="content"><div className="loader">Сначала пройдите мини-опрос</div><button className="accent" onClick={() => setPage('quiz')}>Перейти к опросу</button></main>;

  return <main className="content">
    <div className="section-title">
      <div>
        <span className="eyebrow"><Sparkles size={16}/> {result.source === 'deepseek' ? 'DeepSeek AI' : 'Локальный подбор'}</span>
        <h2>{result.title || 'Ваша подборка'}</h2>
        <p>{result.explanation}</p>
      </div>
      <button onClick={() => setPage('quiz')}>Пройти заново</button>
    </div>
    <div className="movie-grid detailed-grid">
      {(result.movies || []).map(m => <MovieCard key={m.kinopoiskId} movie={m} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />)}
    </div>
  </main>;
}

function WatchPage({ movie, subscription, publicVideos, activeVideo, setActiveVideo, openPublicVideo, back, setPage }) {
  const plan = subscription?.plan || 'basic';
  const canPremiumWatch = plan === 'recommended' || plan === 'premium' || subscription?.trial_active;
  const title = movie?.nameRu || activeVideo?.title || 'Онлайн-плеер';

  return <main className="content watch-page">
    <button className="detail-back" onClick={back}><ArrowLeft size={18}/> Назад</button>
    <div className="watch-layout">
      <section className="cinema-player">
        {activeVideo && !movie ? <iframe
          title={activeVideo.title}
          src={activeVideo.embedUrl}
          allowFullScreen
        /> : <div className="mock-player">
          <div className="mock-player-center">
            <button className="play-circle"><Play size={42}/></button>
            <h2>{title}</h2>
            {canPremiumWatch ? <p>Демо-плеер подписки. Для реального просмотра нужен легальный видеопровайдер или собственный лицензированный контент.</p> : <p>Этот фильм доступен только по подписке. Можно попробовать тариф «Рекомендуемая» бесплатно на 7 дней.</p>}
            {!canPremiumWatch && <button className="accent" onClick={() => setPage('subscriptions')}>Перейти к подписке</button>}
          </div>
          <div className="player-controls"><span>00:00</span><div className="player-line"><i /></div><span>HD</span></div>
        </div>}
      </section>

      <aside className="watch-side">
        <h3>Бесплатные фильмы в открытом доступе</h3>
        <p>Эти элементы открываются через легальный iframe Internet Archive.</p>
        {publicVideos.map(video => <button key={video.id} className={activeVideo?.id === video.id && !movie ? 'accent video-choice' : 'video-choice'} onClick={() => openPublicVideo(video)}>
          <Play size={16}/>{video.title}
        </button>)}
      </aside>
    </div>
  </main>;
}

function MovieCard({ movie, favoriteIds, toggleFavorite, openMovie }) {
  const saved = favoriteIds?.has(Number(movie.kinopoiskId));
  return <article className="movie-card clickable-card" onClick={() => openMovie(movie)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') openMovie(movie); }}><button className={`fav-btn ${saved ? 'saved' : ''}`} onClick={(e) => { e.stopPropagation(); toggleFavorite(movie); }} title={saved ? 'Удалить из кабинета' : 'Добавить в кабинет'}>{saved ? <Minus size={18}/> : <Plus size={18}/>}</button><img src={movie.posterUrlPreview || movie.posterUrl || fallbackPoster} onError={(e)=>{e.currentTarget.src = fallbackPoster;}} alt={movie.nameRu} /><div className="movie-info"><div className="rating">★ {movie.rating || '—'}</div><h3>{movie.nameRu}</h3><p>{movie.year || 'год не указан'} · {movie.genres?.slice(0,2).map(g=>g.genre).join(', ') || 'жанр не указан'}</p><p className="movie-country">{movie.countries?.slice(0,2).map(c=>c.country).join(', ') || 'страна не указана'}</p><div className="card-actions"><button onClick={(e)=>{e.stopPropagation(); toggleFavorite(movie);}}>{saved ? <Minus size={16}/> : <Plus size={16}/>} {saved ? 'Убрать' : 'Добавить'}</button></div></div></article>;
}

function MovieDetail({ movie, loading, back, favoriteIds, toggleFavorite, openWatch }) {
  if (!movie) return <main className="content"><button onClick={back}><ArrowLeft/> Назад</button><div className="loader">Фильм не выбран</div></main>;
  const saved = favoriteIds?.has(Number(movie.kinopoiskId)); const heroImage = movie.coverUrl || movie.posterUrl || movie.posterUrlPreview || fallbackPoster;
  return <main className="detail-page"><section className="detail-hero" style={{ backgroundImage: `linear-gradient(90deg, rgba(5,6,10,.96) 0%, rgba(5,6,10,.82) 46%, rgba(5,6,10,.35) 100%), url(${heroImage})` }}><button className="detail-back" onClick={back}><ArrowLeft size={18}/> Назад</button><div className="detail-layout"><img className="detail-poster" src={movie.posterUrl || movie.posterUrlPreview || fallbackPoster} onError={(e)=>{e.currentTarget.src = fallbackPoster;}} alt={movie.nameRu}/><div className="detail-info"><span className="eyebrow"><Sparkles size={16}/> {movie.type === 'TV_SERIES' ? 'Сериал' : 'Фильм'} · {movie.year || 'год не указан'}</span><h1 className="detail-title">{movie.nameRu}</h1>{movie.nameOriginal && <p className="original-title">{movie.nameOriginal}</p>}{movie.slogan && <p className="slogan">«{movie.slogan}»</p>}{loading && <p className="suggestion-loading">Загружаю подробную информацию...</p>}<div className="detail-actions"><button className={saved ? 'saved action-wide' : 'action-wide'} onClick={() => toggleFavorite(movie)}>{saved ? <Minus/> : <Plus/>} {saved ? 'Удалить из кабинета' : 'Добавить в кабинет'}</button><button className="accent action-wide" onClick={() => openWatch(movie)}><Play/> Смотреть сейчас</button></div><div className="detail-meta-grid"><Meta label="Рейтинг" value={movie.rating ? `★ ${movie.rating}` : 'не указан'} /><Meta label="Год" value={movie.year || 'не указан'} /><Meta label="Страна" value={movie.countries?.map(c=>c.country).join(', ') || 'не указана'} /><Meta label="Жанры" value={movie.genres?.map(g=>g.genre).join(', ') || 'не указаны'} /></div><div className="description-box"><h3>Описание</h3><p>{movie.description || movie.shortDescription || 'Описание не передано API, но карточка доступна для сохранения и просмотра.'}</p></div><div className="people-grid"><PeopleBlock title="Режиссёры" items={movie.directors} empty="Режиссёры не указаны" /><PeopleBlock title="Актёры" items={movie.actors} empty="Актёры не указаны" /></div></div></div></section></main>;
}

function Meta({ label, value }) { return <div className="meta-card"><span>{label}</span><b>{value}</b></div>; }
function PeopleBlock({ title, items = [], empty }) { return <div className="people-block"><h3>{title}</h3><div className="chips">{items.length ? items.map(item => <span key={item}>{item}</span>) : <p>{empty}</p>}</div></div>; }
function RandomPage({ movie, loadRandom, loading, favoriteIds, toggleFavorite, openMovie }) { return <main className="content random-layout"><div className="section-title"><div><h2>Случайный выбор</h2><p>Берётся случайная карточка из текущей умной выборки.</p></div><button className="accent" onClick={loadRandom}>Другой вариант</button></div>{loading ? <div className="loader">Загрузка...</div> : movie && <div className="random-card"><MovieCard movie={movie} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie}/><div><h2>{movie.nameRu}</h2><p>{movie.description || 'Описание не передано API, но карточка содержит рейтинг, жанры и год.'}</p></div></div>}</main>; }

function AuthForm({ mode, saveAuth, switchMode, parentUserId, linked }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' }); const [error, setError] = useState('');
  async function submit(e) { e.preventDefault(); setError(''); try { const body = mode === 'register' ? { ...form, parent_user_id: parentUserId || undefined } : form; saveAuth(mode === 'login' ? await api.login(body) : await api.register(body)); } catch (e) { setError(e.message); } }
  return <main className="auth-page"><form className="auth-card" onSubmit={submit}><h2>{mode === 'login' ? 'Вход' : linked ? 'Создание связанного профиля' : 'Регистрация'}</h2>{linked && <p>Новый профиль будет привязан к основному аккаунту и появится в разделе «Управление профилями».</p>}{mode === 'register' && <input placeholder="Имя профиля" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>}<input placeholder="Email" type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><input placeholder="Пароль" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>{error && <p className="error">{error}</p>}<button className="accent big">{mode === 'login' ? 'Войти' : 'Создать аккаунт'}</button><button type="button" className="link-button" onClick={switchMode}>{mode === 'login' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}</button></form></main>;
}

function Profile({ user, subscription, setPage, favorites, favoriteIds, toggleFavorite, openMovie, logout, startRecommendedTrial }) {
  if (!user) return <main className="auth-page"><div className="auth-card"><h2>Нужен вход</h2><button className="accent" onClick={()=>setPage('login')}>Войти</button></div></main>;
  const plan = planInfo[subscription?.plan || 'basic']; const daysLeft = getTrialDaysLeft(subscription);
  return <main className="content"><div className="profile-card profile-card-wide"><div className="profile-hero-row"><div><h2>Личный кабинет</h2><p><b>Имя:</b> {user.name}</p><p><b>Email:</b> {user.email}</p></div><button className="danger-btn profile-logout" onClick={logout}><LogOut size={16}/> Выйти</button></div><div className="profile-subscription"><div className="subscription-head"><div><span>Текущая подписка</span><h3>{plan.title}</h3></div><div className="subscription-status">{subscription?.trial_active ? 'TRIAL ACTIVE' : 'ACTIVE'}</div></div>{subscription?.trial_active ? <div className="trial-box"><strong>Пробная подписка «Рекомендуемая» активна</strong><p>До окончания осталось: <b>{daysLeft} дн.</b></p><p>Дата окончания: <b>{subscription?.trial_ends_at ? new Date(subscription.trial_ends_at).toLocaleDateString() : 'не указана'}</b></p><p>После окончания пробного периода подписка автоматически вернётся на базовую.</p></div> : <div className="trial-box"><strong>Пробный период доступен</strong><p>Вы можете бесплатно попробовать тариф «Рекомендуемая» на 7 дней.</p><button className="accent" onClick={startRecommendedTrial}>Попробовать бесплатно 7 дней</button></div>}<div className="subscription-details"><div className="subscription-detail-card"><span>Тариф</span><h3>{plan.title}</h3></div><div className="subscription-detail-card"><span>Стоимость</span><h3>{plan.price}</h3></div><div className="subscription-detail-card"><span>Окончание</span><h3>{subscription?.trial_ends_at ? new Date(subscription.trial_ends_at).toLocaleDateString() : 'Без срока'}</h3></div><div className="subscription-detail-card"><span>Статус</span><h3>{subscription?.trial_active ? 'Пробный период' : 'Активна'}</h3></div></div><p>{plan.description}</p><div className="subscription-features-list">{plan.features.map(f => <span key={f}>{f}</span>)}</div><button onClick={() => setPage('subscriptions')}>Управление подпиской</button></div><p>Здесь отображаются фильмы и сериалы, которые пользователь добавил кнопкой плюс. Кнопка минус удаляет карточку из MySQL.</p></div><div className="section-title profile-title"><div><h2>Моя подборка</h2><p>{favorites.length ? `Сохранено: ${favorites.length}` : 'Пока ничего не добавлено'}</p></div></div><div className="movie-grid">{favorites.map(m => <MovieCard key={m.kinopoiskId} movie={m} favoriteIds={favoriteIds} toggleFavorite={toggleFavorite} openMovie={openMovie} />)}</div></main>;
}

function Subscriptions({ full = false, user, subscription, startRecommendedTrial, changePlan }) {
  const [selected, setSelected] = useState(null); const plans = ['basic','recommended','premium'].map(id => ({ id, ...planInfo[id] }));
  return <section className="content block-section"><div className="section-title"><div><h2>Подписки</h2><p>{full ? 'Здесь можно подробно ознакомиться с тарифами и подключить пробный период.' : 'Выберите подходящий тариф для поиска фильмов и сериалов.'}</p></div></div><div className="plans">{plans.map(plan => <article key={plan.id} className={`plan ${plan.id === 'recommended' ? 'recommended' : ''}`} onClick={() => setSelected(plan)}><span>{plan.id === 'recommended' ? 'Рекомендуемая' : 'Тариф'}</span><h3>{plan.title}</h3><strong>{plan.price}</strong><p>{plan.description}</p><ul className="plan-mini-list">{plan.features.slice(0,3).map(f => <li key={f}>{f}</li>)}</ul><button className="accent" onClick={(e) => { e.stopPropagation(); setSelected(plan); }}>Подробнее</button>{plan.id === 'recommended' && <button onClick={(e) => { e.stopPropagation(); startRecommendedTrial?.(); }} className="trial-plan-btn">Попробовать 7 дней бесплатно</button>}</article>)}</div>{selected && <div className="subscription-modal"><div className="subscription-modal-box"><button className="close-modal" onClick={() => setSelected(null)}><X size={18}/></button><span className="eyebrow"><Sparkles size={16}/> Подписка</span><h2>{selected.title}</h2><strong className="modal-price">{selected.price}</strong><p>{selected.description}</p><div className="subscription-features">{selected.features.map(feature => <span key={feature}>{feature}</span>)}</div>{selected.id === 'recommended' ? <button className="accent big" onClick={() => { setSelected(null); startRecommendedTrial?.(); }}>Попробовать бесплатно 7 дней</button> : <button className="accent big" onClick={() => { setSelected(null); changePlan?.(selected.id); }}>Выбрать подписку</button>}</div></div>}</section>;
}

function ProfilesPage({ user, profiles = [], switchProfile, createLinkedProfile }) {
  if (!user) return <main className="auth-page"><div className="auth-card"><h2>Нужен вход</h2></div></main>;
  return <main className="content"><div className="section-title"><div><h2>Управление профилями</h2><p>Создавайте связанные профили и переключайтесь между ними без выхода из общего семейного аккаунта.</p></div></div><div className="plans">{profiles.map(profile => <div key={profile.id} className={`plan ${Number(profile.id) === Number(user.id) ? 'recommended' : ''}`}><UserRound size={42}/><h3>{profile.name}</h3><p>{profile.email}</p><button disabled={Number(profile.id) === Number(user.id)} onClick={() => switchProfile(profile.id)}>{Number(profile.id) === Number(user.id) ? 'Текущий профиль' : 'Переключиться'}</button></div>)}<div className="plan"><Plus size={42}/><h3>Добавить профиль</h3><p>Откроется регистрация нового аккаунта, который будет связан с текущим основным профилем.</p><button className="accent" onClick={createLinkedProfile}>Создать профиль</button></div></div></main>;
}

function SettingsPage({ setPage, subscription }) { return <main className="content"><div className="profile-card profile-card-wide"><h2>Настройки</h2><p>Здесь можно перейти к подписке, профилям, PIN-коду и родительскому контролю.</p><div className="profile-settings-grid"><button onClick={() => setPage('profiles')}>Управление профилями</button><button onClick={() => setPage('subscriptions')}>Подписка</button><button>Родительский контроль</button><button>Оплата услуг</button></div></div></main>; }
function Footer() { return <footer className="footer"><div><b>MovieMind</b><p>Веб-приложение онлайн-кинотеатра с умным поиском.</p></div><div className="socials"><a href="https://t.me" target="_blank"><Send /></a><a href="https://youtube.com" target="_blank"><Youtube /></a><a href="https://instagram.com" target="_blank"><Instagram /></a></div></footer>; }

createRoot(document.getElementById('root')).render(<App />);
