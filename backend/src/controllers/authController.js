import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import { signToken, COOKIE_OPTIONS } from '../utils/auth.js';

const USERNAME_REGEX = /^[\p{L}\p{N} _.-]+$/u;

export const joinAuth = async (req, res, next) => {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 2 || username.length > 32) {
      return res.status(400).json({ error: 'Display name must be between 2 and 32 characters' });
    }
    if (!USERNAME_REGEX.test(username)) {
      return res.status(400).json({ error: 'Display name contains invalid characters' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters' });
    }

    let user = await User.findOne({ username });
    if (!user) {
      const passwordHash = await bcrypt.hash(password, 12);
      user = await User.create({ username, password: passwordHash });
    } else {
      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        return res.status(401).json({ error: 'Incorrect password for this display name' });
      }
    }

    const token = signToken(user);
    res.cookie('auth_token', token, COOKIE_OPTIONS);

    res.json({ user: { id: user._id, username: user.username } });
  } catch (err) {
    next(err);
  }
};

export const logout = (req, res) => {
  res.clearCookie('auth_token', { ...COOKIE_OPTIONS, maxAge: undefined });
  res.json({ ok: true });
};

export const me = (req, res) => {
  res.json({ user: req.user });
};
