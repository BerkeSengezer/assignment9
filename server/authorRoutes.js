import { Author } from './models/Author.js';
import { Book } from './models/Book.js';
import { requireRole, validateId } from './middleware.js';

function authorFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const fields = {};
  if (Object.hasOwn(body, 'name')) fields.name = body.name;
  if (Object.hasOwn(body, 'born')) fields.born = body.born;
  return fields;
}

export function registerAuthorRoutes(app) {
  app.get('/api/authors', async (req, res) => {
    return res.json(await Author.find().sort({ name: 1 }));
  });

  app.get('/api/authors/:id', validateId, async (req, res) => {
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: 'Author not found' });
    return res.json(author);
  });

  app.post('/api/authors', async (req, res) => {
    const fields = authorFields(req.body);
    if (!fields) return res.status(400).json({ error: 'Send a JSON object containing author fields' });
    const author = await Author.create(fields);
    return res.status(201).location(`/api/authors/${author.id}`).json(author);
  });

  app.patch('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {
    const fields = authorFields(req.body);
    if (!fields) return res.status(400).json({ error: 'Send a JSON object containing author fields' });
    const author = await Author.findById(req.params.id);
    if (!author) return res.status(404).json({ error: 'Author not found' });
    author.set(fields);
    await author.save();
    return res.json(author);
  });

  app.delete('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {
    const { id } = req.params;
    if (await Book.exists({ author: id })) {
      return res.status(409).json({ error: 'Cannot delete an author who still has books' });
    }
    const { deletedCount } = await Author.deleteOne({ _id: id });
    if (deletedCount === 0) return res.status(404).json({ error: 'Author not found' });
    return res.status(204).end();
  });
}
