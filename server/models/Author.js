import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

const authorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minLength: 1,
    maxLength: 100,
    unique: true
  },
  born: {
    type: Number,
    min: 1000,
    max: new Date().getFullYear(),
    validate: {
      validator: (value) => value === null || Number.isInteger(value),
      message: 'Birth year must be an integer'
    }
  }
}, {
  timestamps: true,
  toJSON: { transform: toJSON }
});

export const Author = mongoose.model('Author', authorSchema);
