import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';

const router = Router();
router.use(auth);

const signToken = (user) => jwt.sign(
  { id: user.id, email: user.email, name: user.name },
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);

async function getRootUserId(userId) {
  const [rows] = await pool.query('SELECT id, parent_user_id FROM users WHERE id = ?', [userId]);
  if (!rows.length) return userId;
  return rows[0].parent_user_id || rows[0].id;
}

async function ensureSubscription(rootUserId) {
  const [rows] = await pool.query('SELECT * FROM subscriptions WHERE user_id = ?', [rootUserId]);
  if (rows.length) return rows[0];

  await pool.query(
    `INSERT INTO subscriptions (user_id, plan, trial_active, trial_ends_at)
     VALUES (?, 'basic', false, NULL)`,
    [rootUserId]
  );

  const [created] = await pool.query('SELECT * FROM subscriptions WHERE user_id = ?', [rootUserId]);
  return created[0];
}

async function normalizeSubscription(subscription, rootUserId) {
  if (subscription?.trial_active && subscription.trial_ends_at) {
    const now = new Date();
    const end = new Date(subscription.trial_ends_at);

    if (now > end) {
      await pool.query(
        `UPDATE subscriptions
         SET plan='basic', trial_active=false, trial_ends_at=NULL
         WHERE user_id=?`,
        [rootUserId]
      );

      return {
        ...subscription,
        plan: 'basic',
        trial_active: 0,
        trial_ends_at: null,
      };
    }
  }

  return subscription;
}

router.get('/', async (req, res, next) => {
  try {
    const [users] = await pool.query(
      'SELECT id, name, email, parent_user_id, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (!users.length) return res.status(404).json({ message: 'Пользователь не найден' });

    const user = users[0];
    const rootUserId = await getRootUserId(user.id);
    const subscription = await normalizeSubscription(
      await ensureSubscription(rootUserId),
      rootUserId
    );

    const [profiles] = await pool.query(
      `SELECT id, name, email, parent_user_id, created_at
       FROM users
       WHERE id = ? OR parent_user_id = ?
       ORDER BY parent_user_id IS NOT NULL, created_at ASC`,
      [rootUserId, rootUserId]
    );

    res.json({ user, rootUserId, subscription, profiles });
  } catch (e) {
    next(e);
  }
});

router.post('/switch/:id', async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    const rootUserId = await getRootUserId(req.user.id);

    const [rows] = await pool.query(
      `SELECT id, name, email, parent_user_id, created_at
       FROM users
       WHERE id = ? AND (id = ? OR parent_user_id = ?)`,
      [targetId, rootUserId, rootUserId]
    );

    if (!rows.length) return res.status(403).json({ message: 'Этот профиль не связан с вашим аккаунтом' });

    const user = rows[0];
    res.json({ user, token: signToken(user) });
  } catch (e) {
    next(e);
  }
});

export default router;
