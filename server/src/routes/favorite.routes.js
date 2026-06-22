import { Router } from 'express';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';

const router = Router();
router.use(auth);

function mapFavorite(row) {
  return {
    kinopoiskId: row.kinopoisk_id,
    nameRu: row.name_ru,
    nameOriginal: row.name_original || '',
    posterUrlPreview: row.poster_url_preview || '',
    year: row.year || '',
    rating: Number(row.rating || 0),
    type: row.type || 'FILM',
    genres: typeof row.genres === 'string' ? JSON.parse(row.genres || '[]') : (row.genres || []),
    countries: typeof row.countries === 'string' ? JSON.parse(row.countries || '[]') : (row.countries || []),
    description: row.description || '',
    createdAt: row.created_at,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    res.json(rows.map(mapFavorite));
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const movie = req.body;
    if (!movie?.kinopoiskId || !movie?.nameRu) return res.status(400).json({ message: 'Не переданы данные фильма' });
    await pool.query(
      `INSERT INTO favorites (user_id, kinopoisk_id, name_ru, name_original, poster_url_preview, year, rating, type, genres, countries, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name_ru = VALUES(name_ru), poster_url_preview = VALUES(poster_url_preview), rating = VALUES(rating), genres = VALUES(genres)`,
      [
        req.user.id,
        movie.kinopoiskId,
        movie.nameRu,
        movie.nameOriginal || '',
        movie.posterUrlPreview || movie.posterUrl || '',
        movie.year || '',
        Number(movie.rating || 0),
        movie.type || 'FILM',
        JSON.stringify(movie.genres || []),
        JSON.stringify(movie.countries || []),
        movie.description || '',
      ]
    );
    res.status(201).json({ message: 'Добавлено в личный кабинет' });
  } catch (e) { next(e); }
});

router.delete('/:kinopoiskId', async (req, res, next) => {
  try {
    await pool.query('DELETE FROM favorites WHERE user_id = ? AND kinopoisk_id = ?', [req.user.id, req.params.kinopoiskId]);
    res.json({ message: 'Удалено из личного кабинета' });
  } catch (e) { next(e); }
});

export default router;
