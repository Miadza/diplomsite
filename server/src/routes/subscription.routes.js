import { Router } from 'express';
import { pool } from '../config/db.js';
import { auth } from '../middleware/auth.js';

const router = Router();
router.use(auth);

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
    const rootUserId = await getRootUserId(req.user.id);
    const subscription = await normalizeSubscription(
      await ensureSubscription(rootUserId),
      rootUserId
    );

    res.json(subscription);
  } catch (e) {
    next(e);
  }
});

router.post('/trial', async (req, res, next) => {
  try {
    const rootUserId = await getRootUserId(req.user.id);
    await ensureSubscription(rootUserId);

    await pool.query(
      `UPDATE subscriptions
       SET plan='recommended', trial_active=true, trial_ends_at=DATE_ADD(NOW(), INTERVAL 7 DAY)
       WHERE user_id=?`,
      [rootUserId]
    );

    const [rows] = await pool.query('SELECT * FROM subscriptions WHERE user_id = ?', [rootUserId]);
    res.json({ message: 'Пробная подписка активирована на 7 дней', subscription: rows[0] });
  } catch (e) {
    next(e);
  }
});

router.post('/change', async (req, res, next) => {
  try {
    const { plan } = req.body;
    const allowed = ['basic', 'recommended', 'premium'];
    if (!allowed.includes(plan)) return res.status(400).json({ message: 'Неизвестный тариф' });

    const rootUserId = await getRootUserId(req.user.id);
    await ensureSubscription(rootUserId);

    await pool.query(
      `UPDATE subscriptions
       SET plan=?, trial_active=false, trial_ends_at=NULL
       WHERE user_id=?`,
      [plan, rootUserId]
    );

    const [rows] = await pool.query('SELECT * FROM subscriptions WHERE user_id = ?', [rootUserId]);
    res.json({ message: 'Подписка обновлена', subscription: rows[0] });
  } catch (e) {
    next(e);
  }
});

export default router;
