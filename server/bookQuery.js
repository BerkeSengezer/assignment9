import mongoose from 'mongoose';
import { genres } from './genres.js';

const sortFields = ['title', 'year', 'rating', 'createdAt'];
const queryFields = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];

export function parseBookQuery(query) {
  for (const [name, value] of Object.entries(query)) {
    if (!queryFields.includes(name)) return { error: `Unknown parameter: ${name}` };
    if (typeof value !== 'string') return { error: `Use ${name} only once` };
  }

  const { genre, read, author, tag, q = '', sort = 'createdAt', order = 'asc', limit = '10', page = '1' } = query;
  if (genre !== undefined && !genres.includes(genre)) return { error: 'Choose a supported genre' };
  if (read !== undefined && !['true', 'false'].includes(read)) return { error: 'read must be true or false' };
  if (author !== undefined && !mongoose.isObjectIdOrHexString(author)) return { error: 'Invalid author ID' };
  if (!sortFields.includes(sort)) return { error: 'sort must be title, year, rating, or createdAt' };
  if (!['asc', 'desc'].includes(order)) return { error: 'order must be asc or desc' };

  const size = Number(limit);
  const pageNumber = Number(page);
  const skip = (pageNumber - 1) * size;
  if (!/^\d+$/.test(limit) || size < 1 || size > 50) return { error: 'limit must be an integer from 1 to 50' };
  if (!/^\d+$/.test(page) || !Number.isSafeInteger(pageNumber) || pageNumber < 1 || !Number.isSafeInteger(skip)) {
    return { error: 'page must be a positive integer within the supported range' };
  }

  const filter = {};
  if (genre !== undefined) filter.genre = genre;
  if (read !== undefined) filter.read = read === 'true';
  if (author !== undefined) filter.author = author;
  if (tag !== undefined) {
    const normalizedTag = tag.trim().toLowerCase();
    if (normalizedTag.length < 1 || normalizedTag.length > 20) return { error: 'tag must have 1 to 20 characters' };
    filter.tags = normalizedTag;
  }
  const search = q.trim();
  if (search) filter.title = new RegExp(RegExp.escape(search), 'i');

  return { filter, sort: { [sort]: order === 'asc' ? 1 : -1, _id: 1 }, size, skip };
}
