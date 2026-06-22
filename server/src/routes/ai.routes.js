import { Router } from 'express';
import axios from 'axios';
import { getMovies } from '../services/kinopoisk.service.js';

const router = Router();

const genreMap = {
  relax: { genre: 'комедия', keyword: 'комедия' },
  think: { genre: 'драма', keyword: 'драма' },
  adrenaline: { genre: 'боевик', keyword: 'боевик' },
  fear: { genre: 'ужасы', keyword: 'ужасы' },
  romance: { genre: 'мелодрама', keyword: 'мелодрама' },
  fantasy: { genre: 'фантастика', keyword: 'фантастика' },
};

function localQuizStrategy(answers = {}) {
  const mood = answers.mood || 'relax';
  const pace = answers.pace || 'medium';
  const format = answers.format || 'ALL';
  const year = answers.year || '2015';
  const base = genreMap[mood] || genreMap.relax;
  const keywords = [base.keyword];

  if (answers.company === 'family') keywords.push('семейный');
  if (answers.company === 'friends') keywords.push('приключения');
  if (pace === 'fast') keywords.push('динамичный');
  if (pace === 'slow') keywords.push('атмосферный');

  return {
    title: 'Подборка по вашему настроению',
    explanation: `Я учёл настроение, формат просмотра, компанию и желаемый темп. Основной акцент: ${keywords.join(', ')}.`,
    filters: {
      keyword: base.keyword,
      genre: base.genre,
      yearFrom: year,
      type: format,
    },
  };
}

async function askDeepSeek(answers) {
  if (!process.env.DEEPSEEK_API_KEY) return null;

  const response = await axios.post(
    'https://api.deepseek.com/chat/completions',
    {
      model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: 'Ты рекомендательный помощник онлайн-кинотеатра. Верни только JSON без markdown. Формат: {"title":"...","explanation":"...","keyword":"...","genre":"...","type":"ALL|FILM|TV_SERIES","yearFrom":"2010"}',
        },
        {
          role: 'user',
          content: `Ответы пользователя на мини-опрос: ${JSON.stringify(answers)}. Подбери параметры поиска фильмов и сериалов для Kinopoisk API.`,
        },
      ],
      temperature: 0.7,
      max_tokens: 500,
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    }
  );

  const raw = response.data?.choices?.[0]?.message?.content;
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    return {
      title: parsed.title || 'AI-подборка',
      explanation: parsed.explanation || 'DeepSeek проанализировал ответы и подобрал параметры поиска.',
      filters: {
        keyword: parsed.keyword || '',
        genre: parsed.genre || '',
        type: parsed.type || answers.format || 'ALL',
        yearFrom: parsed.yearFrom || answers.year || '2010',
      },
      ai: true,
    };
  } catch {
    return null;
  }
}

router.post('/quiz', async (req, res, next) => {
  try {
    const answers = req.body || {};
    const strategy = (await askDeepSeek(answers)) || localQuizStrategy(answers);
    const movies = await getMovies({
      ...strategy.filters,
      type: strategy.filters.type || 'ALL',
      yearFrom: strategy.filters.yearFrom || '2010',
      page: 1,
    });

    res.json({
      ...strategy,
      source: strategy.ai ? 'deepseek' : 'local',
      movies: movies.slice(0, 12),
    });
  } catch (e) {
    next(e);
  }
});

export default router;
