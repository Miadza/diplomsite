import { Router } from 'express';
import { getFilters, getMovieDetails, getMovies, getRandomMovie, getSuggestions, getTrends } from '../services/kinopoisk.service.js';

const router = Router();
router.get('/filters', async (_req, res, next) => { try { res.json(await getFilters()); } catch (e) { next(e); } });
router.get('/suggest', async (req, res, next) => { try { res.json(await getSuggestions(req.query.keyword)); } catch (e) { next(e); } });
router.get('/trends', async (req, res, next) => { try { res.json(await getTrends(req.query)); } catch (e) { next(e); } });
router.get('/details/:id', async (req, res, next) => { try { res.json(await getMovieDetails(req.params.id)); } catch (e) { next(e); } });
router.get('/', async (req, res, next) => { try { res.json(await getMovies(req.query)); } catch (e) { next(e); } });
router.get('/random', async (req, res, next) => {
  try {
    const movie = await getRandomMovie(req.query);
    if (!movie) return res.status(404).json({ message: 'Фильм не найден' });
    res.json(movie);
  } catch (e) { next(e); }
});
export default router;
