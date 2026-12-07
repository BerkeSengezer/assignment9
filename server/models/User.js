import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, match: emailPattern },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}, { timestamps: true, toJSON: { transform: toJSON } });

export const User = mongoose.model('User', userSchema);
