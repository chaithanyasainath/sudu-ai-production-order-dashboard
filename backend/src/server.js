require('dotenv').config();
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 3001);
const app = createApp({ dbPath: process.env.DATABASE_PATH });

const server = app.listen(PORT, () => {
  console.log(`SuDu AI Production Order API listening on http://localhost:${PORT}`);
  console.log(`GET http://localhost:${PORT}/api/orders`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(() => {
    try {
      app.locals.db.close();
    } catch (e) {
      /* already closed */
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = { app, server };
