import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';

const router = Router();
const signToken = (user) => jwt.sign({ id: user.id, email: user.email, name: user.name }, process.env.JWT_SECRET, { expiresIn: '7d' });

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, parent_user_id } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'Заполните имя, email и пароль' });
    if (password.length < 6) return res.status(400).json({ message: 'Пароль должен быть не короче 6 символов' });

    const [exists] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (exists.length) return res.status(409).json({ message: 'Пользователь с таким email уже существует' });

    const hash = await bcrypt.hash(password, 10);
    const rootParentId = parent_user_id ? Number(parent_user_id) : null;
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, parent_user_id) VALUES (?, ?, ?, ?)',
      [name, email, hash, rootParentId]
    );

    if (!rootParentId) {
      await pool.query(
        `INSERT INTO subscriptions (user_id, plan, trial_active, trial_ends_at)
         VALUES (?, 'basic', false, NULL)
         ON DUPLICATE KEY UPDATE user_id = user_id`,
        [result.insertId]
      );
    }

    const user = { id: result.insertId, name, email, parent_user_id: rootParentId };
    res.status(201).json({ user, token: signToken(user) });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Заполните email и пароль' });
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (!rows.length) return res.status(401).json({ message: 'Неверный email или пароль' });
    const userRow = rows[0];
    const ok = await bcrypt.compare(password, userRow.password);
    if (!ok) return res.status(401).json({ message: 'Неверный email или пароль' });
    const user = { id: userRow.id, name: userRow.name, email: userRow.email, created_at: userRow.created_at };
    res.json({ user, token: signToken(user) });
  } catch (e) { next(e); }
});

router.get('/profile', auth, async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT id, name, email, created_at FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Пользователь не найден' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

export default router;
