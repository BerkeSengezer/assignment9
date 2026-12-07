import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { User } from './models/User.js';
import { unauthorized } from './authRoutes.js';

export function logRequest(req, res, next) {
  const started = performance.now();
  res.on('finish', () => {
    const duration = Math.round(performance.now() - started);
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
}

export function validateId(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid ID' });
  }
  next();
}

export function requireAuth(secret) {
  return async (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') ?? '')?.[1];
    if (!token) return unauthorized(res);

    let payload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) return unauthorized(res);
      return next(error);
    }

    if (!mongoose.isObjectIdOrHexString(payload.sub)) return unauthorized(res);
    try {
      const user = await User.findById(payload.sub);
      if (!user) return unauthorized(res);
      req.user = user;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' });
    next();
  };
}
