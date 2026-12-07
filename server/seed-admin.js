import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { User, emailPattern } from './models/User.js';

try {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Set ADMIN_PASSWORD to at least 8 characters and at most 72 bytes.');
  }
  if (!email || !emailPattern.test(email)) throw new Error('Set ADMIN_EMAIL to a valid email address.');

  const mongoUri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
  await User.init();
  const passwordHash = await bcrypt.hash(password, 12);
  await User.updateOne({ email }, { $set: { passwordHash, role: 'admin' } }, {
    upsert: true,
    runValidators: true
  });
  console.log('Administrator account saved.');
} catch (error) {
  console.error('Unable to seed the administrator:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
