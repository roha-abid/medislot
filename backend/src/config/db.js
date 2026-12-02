const mongoose = require('mongoose');
const env = require('./env');

// The connection is cached so serverless hosts (Vercel) reuse it between requests.
let cached = global.__medislotMongo;
if (!cached) cached = global.__medislotMongo = { conn: null, promise: null };

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!env.mongoUri) throw new Error('MONGO_URI is not set. Check your .env file.');
  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose
      .connect(env.mongoUri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 })
      .then((m) => m);
  }
  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }
  return cached.conn;
}

module.exports = connectDB;
