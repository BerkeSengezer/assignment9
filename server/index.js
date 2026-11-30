import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { authorRoutes } from './authorRoutes.js';
import { parseBookId } from './book.js';
import { filterBooks } from './bookQuery.js';
import { allBooks, bookById, writeBook, removeBook } from './booksStore.js';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';

const app = express();
const port = process.env.PORT ?? 3000;
const mongoUri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }));
app.use(express.json());
app.use('/api/authors', authorRoutes);

function sendError(res, status, error) {
  return res.status(status).json({ error });
}

app.param('id', (req, res, next, rawId) => {
  const id = parseBookId(rawId);
  if (id === null) return sendError(res, 400, 'id must be a positive integer');
  req.bookId = id;
  next();
});

app.get('/api/books', async (req, res) => {
  const result = filterBooks(await allBooks(), req.query);
  if (result.error) return sendError(res, 400, result.error);
  return res.json(result.books);
});

app.get('/api/books/:id', async (req, res) => {
  const book = await bookById(req.bookId);
  if (!book) return sendError(res, 404, 'Book not found');
  return res.json(book);
});

app.post('/api/books', async (req, res) => {
  const result = await writeBook(null, req.body);
  if (result.error) return sendError(res, result.status, result.error);
  return res.status(201).location(`/api/books/${result.book.id}`).json(result.book);
});

app.put('/api/books/:id', async (req, res) => {
  const result = await writeBook(req.bookId, req.body);
  if (result.error) return sendError(res, result.status, result.error);
  return res.json(result.book);
});

app.patch('/api/books/:id', async (req, res) => {
  const result = await writeBook(req.bookId, req.body, true);
  if (result.error) return sendError(res, result.status, result.error);
  return res.json(result.book);
});

app.delete('/api/books/:id', async (req, res) => {
  if (!await removeBook(req.bookId)) return sendError(res, 404, 'Book not found');
  return res.status(204).end();
});

app.get('/api/stats', async (req, res) => {
  const books = await allBooks();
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
  console.error(error);
  return sendError(res, 500, 'Something went wrong');
});

try {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([Author.init(), Book.init()]);
  app.listen(port, () => console.log(`Reading List API listening on ${port}`));
} catch (error) {
  console.error('Unable to start the Reading List API because MongoDB setup failed:', error.message);
  process.exitCode = 1;
  await mongoose.disconnect();
}
