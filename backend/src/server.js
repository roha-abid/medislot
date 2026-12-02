const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');

if (!env.jwtSecret) {
  console.error('JWT_SECRET is missing. Copy .env.example to .env and set it.');
  process.exit(1);
}

connectDB()
  .then(() => {
    app.listen(env.port, () => console.log(`MediSlot API running on port ${env.port} (${env.nodeEnv})`));
  })
  .catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });
