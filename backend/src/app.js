const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const connectDB = require('./config/db');
const sanitize = require('./middleware/sanitize');
const { notFound, errorHandler } = require('./middleware/error');
const routes = require('./routes');

const app = express();
app.set('trust proxy', 1); // correct client IP behind Render / Vercel for rate limiting

app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // allow our frontend(s) and tools without an Origin header (Postman, curl)
      if (!origin || env.clientUrls.includes(origin)) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
  })
);
app.use(express.json({ limit: '10kb' }));
app.use(sanitize);

// Make sure the database is connected (cached, so it is cheap on serverless hosts).
if (process.env.NODE_ENV !== 'test') {
  app.use(async (req, res, next) => {
    try {
      await connectDB();
      next();
    } catch (err) {
      next(err);
    }
  });
}
app.get('/', (req, res) => res.json({ success: true, message: 'MediSlot API is running. Try /api/health' }));

app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
