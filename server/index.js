import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { registerAuthorRoutes } from './authorRoutes.js';
import { parseBookQuery } from './bookQuery.js';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';

import { User } from './models/User.js';
import { registerAuthRoutes } from './authRoutes.js';
import { logRequest, requireAuth, validateId } from './middleware.js';

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) {
  console.error('JWT_SECRET must contain at least 32 characters.');
  process.exit(1);
}

const app = express();
const port = process.env.PORT ?? 3000;
const mongoUri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';
app.use(logRequest);
app.use(cors({
  origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  exposedHeaders: ['X-Total-Count']
}));
app.use(express.json());
registerAuthRoutes(app, secret);
app.use(['/api/me', '/api/books', '/api/stats', '/api/authors', '/api/crash'], requireAuth(secret));
app.get('/api/me', (req, res) => res.json(req.user));
registerAuthorRoutes(app);

function sendError(res, status, error) {
  return res.status(status).json({ error });
}

const bookFields = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];
const authorSelection = { path: 'author', select: 'name' };

function readBookFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  return Object.fromEntries(bookFields.filter((field) => Object.hasOwn(body, field))
    .map((field) => [field, body[field]]));
}

async function authorExists(id) {
  return mongoose.isObjectIdOrHexString(id) && Boolean(await Author.exists({ _id: id }));
}

app.get('/api/books', async (req, res) => {
  const result = parseBookQuery(req.query);
  if (result.error) return sendError(res, 400, result.error);
  const { sort, size, skip } = result;
  const filter = { ...result.filter, owner: req.user._id };
  const [books, total] = await Promise.all([
    Book.find(filter).sort(sort).skip(skip).limit(size).populate(authorSelection),
    Book.countDocuments(filter)
  ]);
  return res.set('X-Total-Count', String(total)).json(books);
});

app.get('/api/books/:id', validateId, async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id }).populate(authorSelection);
  if (!book) return sendError(res, 404, 'Book not found');
  return res.json(book);
});

app.post('/api/books', async (req, res) => {
  const fields = readBookFields(req.body);
  if (!fields) return sendError(res, 400, 'Send a JSON object containing book fields');
  if (!await authorExists(fields.author)) return sendError(res, 400, 'Choose an existing author');
  const book = await Book.create({ ...fields, owner: req.user._id });
  await book.populate(authorSelection);
  return res.status(201).location(`/api/books/${book.id}`).json(book);
});

async function updateBook(req, res) {
  const fields = readBookFields(req.body);
  if (!fields) return sendError(res, 400, 'Send a JSON object containing book fields');
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) return sendError(res, 404, 'Book not found');

  if (req.method === 'PUT' || Object.hasOwn(fields, 'author')) {
    if (!await authorExists(fields.author)) return sendError(res, 400, 'Choose an existing author');
  }
  if (req.method === 'PUT') {
    const replacement = new Book({ ...fields, owner: req.user._id });
    await replacement.validate();
    book.set(Object.fromEntries(bookFields.map((field) => [field, replacement.get(field)])));
  } else {
    book.set(fields);
  }
  book.$where = { owner: req.user._id };
  await book.save();
  await book.populate(authorSelection);
  return res.json(book);
}

app.put('/api/books/:id', validateId, updateBook);
app.patch('/api/books/:id', validateId, updateBook);

app.delete('/api/books/:id', validateId, async (req, res) => {
  const { deletedCount } = await Book.deleteOne({ _id: req.params.id, owner: req.user._id });
  if (deletedCount === 0) return sendError(res, 404, 'Book not found');
  return res.status(204).end();
});

app.get('/api/stats', async (req, res) => {
  const books = await Book.find({ owner: req.user._id }, 'genre read rating -_id');
  const byGenre = {};
  let read = 0;
  let rated = 0;
  let ratingSum = 0;

  for (const book of books) {
    byGenre[book.genre] = (byGenre[book.genre] ?? 0) + 1;
    if (book.read) read++;
    if (book.rating !== null) {
      rated++;
      ratingSum += book.rating;
    }
  }

  const total = books.length;
  const averageRating = rated === 0 ? null : Math.round(ratingSum / rated * 10) / 10;
  return res.json({ total, read, unread: total - read, averageRating, byGenre });
});

app.get('/api/crash', async () => {
  throw new Error('Example async route failure');
});

app.use('/api', (req, res) => sendError(res, 404, 'Not found'));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') return sendError(res, 400, 'Malformed JSON request body');
  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((fieldError) => fieldError.message);
    return res.status(400).json({ error: 'Validation failed', details });
  }
  if (error instanceof mongoose.Error.CastError) return sendError(res, 400, 'Invalid field value');
  if (error.code === 11000) return sendError(res, 409, 'A record with those values already exists');
  console.error('Unexpected API error:', error.name);
  return sendError(res, 500, 'Something went wrong');
});

try {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([Author.init(), Book.init(), User.init()]);
  await Book.syncIndexes();
  app.listen(port, () => console.log(`Reading List API listening on ${port}`));
} catch (error) {
  console.error('Unable to start the Reading List API because MongoDB setup failed:', error.message);
  process.exitCode = 1;
  await mongoose.disconnect();
}
