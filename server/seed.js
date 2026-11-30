import mongoose from 'mongoose';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';

const authors = [
  { name: 'Mary Shelley', born: 1797 },
  { name: 'J.R.R. Tolkien', born: 1892 },
  { name: 'Carl Sagan', born: 1934 },
  { name: 'Octavia E. Butler', born: 1947 }
];

const books = [
  { title: 'Frankenstein', author: 'Mary Shelley', year: 1818, genre: 'fiction', read: true, rating: 4, tags: ['classic'] },
  { title: 'The Last Man', author: 'Mary Shelley', year: 1826, genre: 'fiction' },
  { title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', tags: ['adventure'] },
  { title: 'The Fellowship of the Ring', author: 'J.R.R. Tolkien', year: 1954, genre: 'fantasy', read: true, rating: 5, tags: ['adventure', 'classic'] },
  { title: 'Cosmos', author: 'Carl Sagan', year: 1980, genre: 'science', tags: ['astronomy'] },
  { title: 'Pale Blue Dot', author: 'Carl Sagan', year: 1994, genre: 'science' },
  { title: 'Kindred', author: 'Octavia E. Butler', year: 1979, genre: 'fiction' },
  { title: 'Parable of the Sower', author: 'Octavia E. Butler', year: 1993, genre: 'fiction' }
];

const mongoUri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';

try {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([Author.init(), Book.init()]);
  await Book.deleteMany({});
  await Author.deleteMany({});

  const insertedAuthors = await Author.insertMany(authors);
  const authorIds = new Map(insertedAuthors.map((author) => [author.name, author._id]));
  const insertedBooks = await Book.insertMany(
    books.map((book) => ({ ...book, author: authorIds.get(book.author) }))
  );
  console.log(`Inserted ${insertedAuthors.length} authors and ${insertedBooks.length} books.`);
} catch (error) {
  console.error('Unable to seed the Reading List database:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
