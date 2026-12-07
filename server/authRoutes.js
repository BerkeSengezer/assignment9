import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User, emailPattern } from './models/User.js';

const cost = 12;

export function unauthorized(res, message = 'Authentication required') {
  return res.set('WWW-Authenticate', 'Bearer').status(401).json({ error: message });
}

export function registerAuthRoutes(app, secret) {
  const dummyHash = bcrypt.hash('unused-password', cost);

  app.post('/api/auth/register', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ error: 'Use at least 8 characters and at most 72 bytes for the password' });
    }
    const passwordHash = await bcrypt.hash(password, cost);
    try {
      const user = await User.create({ email, passwordHash });
      return res.status(201).json(user);
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ error: 'Email is already registered' });
      throw error;
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Enter an email and password' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    const matches = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash);
    if (!user || !matches || Buffer.byteLength(password) > 72) {
      return unauthorized(res, 'Invalid email or password');
    }
    const token = jwt.sign({ sub: user.id, role: user.role }, secret, {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRES_IN ?? '1h'
    });
    return res.json({ token, user });
  });
}
