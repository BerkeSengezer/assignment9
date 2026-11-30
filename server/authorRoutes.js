import { Router } from 'express';
import mongoose from 'mongoose';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';

export const authorRoutes = Router();

authorRoutes.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: 'Invalid author ID' });
  }
  next();
});

function authorFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const fields = {};
  if (Object.hasOwn(body, 'name')) fields.name = body.name;
  if (Object.hasOwn(body, 'born')) fields.born = body.born;
  return fields;
}

authorRoutes.get('/', async (req, res) => {
  return res.json(await Author.find().sort({ name: 1 }));
});

authorRoutes.get('/:id', async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  return res.json(author);
});

authorRoutes.post('/', async (req, res) => {
  const fields = authorFields(req.body);
  if (!fields) return res.status(400).json({ error: 'Send a JSON object containing author fields' });
  const author = await Author.create(fields);
  return res.status(201).location(`/api/authors/${author.id}`).json(author);
});

authorRoutes.patch('/:id', async (req, res) => {
  const fields = authorFields(req.body);
  if (!fields) return res.status(400).json({ error: 'Send a JSON object containing author fields' });
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  author.set(fields);
  await author.save();
  return res.json(author);
});

authorRoutes.delete('/:id', async (req, res) => {
  const { id } = req.params;
  if (await Book.exists({ author: id })) {
    return res.status(409).json({ error: 'Cannot delete an author who still has books' });
  }
  const { deletedCount } = await Author.deleteOne({ _id: id });
  if (deletedCount === 0) return res.status(404).json({ error: 'Author not found' });
  return res.status(204).end();
});
