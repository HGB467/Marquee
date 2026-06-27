import express from 'express';
import rateLimit from 'express-rate-limit';
import { joinAuth, logout, me } from '../controllers/authController.js';
import { verifyToken } from '../utils/auth.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const authMiddleware = (req, res, next) => {
  const user = verifyToken(req.cookies?.auth_token);
  if (!user) {
    res.clearCookie('auth_token');
    return res.status(401).json({ error: 'Not authenticated' });
  }
  req.user = user;
  next();
};

router.post('/join', authLimiter, joinAuth);
router.post('/logout', logout);
router.get('/me', authMiddleware, me);

export default router;
