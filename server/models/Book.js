import mongoose from 'mongoose';
import { genres } from '../genres.js';
import { toJSON } from './toJSON.js';

const bookSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: {
    type: String,
    required: true,
    trim: true,
    minLength: 1,
    maxLength: 100
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Author',
    required: true
  },
  year: {
    type: Number,
    required: true,
    min: 1000,
    max: new Date().getFullYear(),
    validate: { validator: Number.isInteger, message: 'Year must be an integer' }
  },
  genre: { type: String, enum: genres, default: 'other', required: true },
  read: { type: Boolean, default: false, required: true },
  rating: {
    type: Number,
    default: null,
    min: 1,
    max: 5,
    validate: {
      validator(value) {
        return value === null || (Number.isInteger(value) && this.read === true);
      },
      message: 'Rating must be an integer from 1 to 5 and is only allowed for read books'
    }
  },
  tags: {
    type: [{ type: String, required: true, trim: true, lowercase: true, minLength: 1, maxLength: 20 }],
    default: [],
    castNonArrays: false,
    validate: {
      validator: (tags) => Array.isArray(tags) && tags.length <= 5,
      message: 'Use an array of at most five tags'
    }
  }
}, {
  timestamps: true,
  toJSON: { transform: toJSON }
});

bookSchema.index({ owner: 1, title: 1, author: 1 }, {
  unique: true,
  collation: { locale: 'en', strength: 2 }
});

export const Book = mongoose.model('Book', bookSchema);
