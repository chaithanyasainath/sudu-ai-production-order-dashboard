const express = require('express');
const cors = require('cors');
const { initDb, STATUSES } = require('./db');
const { computePriorityScore } = require('./priority');

function toApiRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    productName: row.product_name,
    quantity: row.quantity,
    status: row.status,
    dueDate: row.due_date,
    priorityScore: computePriorityScore({ quantity: row.quantity, dueDate: row.due_date }),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  );
}

function validateCreate(body) {
  const errors = [];
  if (!body || typeof body.productName !== 'string' || body.productName.trim() === '') {
    errors.push('productName is required and must be a non-empty string');
  }
  if (!Number.isInteger(body?.quantity) || body.quantity <= 0) {
    errors.push('quantity is required and must be a positive integer');
  }
  if (!isValidDateString(body?.dueDate)) {
    errors.push('dueDate is required and must be a valid date in YYYY-MM-DD format');
  }
  return errors;
}

function createApp(options = {}) {
  const db = options.db || initDb(options.dbPath);
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  // GET /api/orders — list all orders, sorted by due date (ascending).
  app.get('/api/orders', (req, res, next) => {
    try {
      const rows = db.prepare('SELECT * FROM orders ORDER BY due_date ASC, id ASC').all();
      res.json(rows.map(toApiRow));
    } catch (err) {
      next(err);
    }
  });

  // GET /api/orders/:id — single order (convenience; 404 if missing).
  app.get('/api/orders/:id', (req, res, next) => {
    try {
      const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
      if (!row) return res.status(404).json({ error: 'Order not found' });
      res.json(toApiRow(row));
    } catch (err) {
      next(err);
    }
  });

  // POST /api/orders — create a new order. New orders start as Pending.
  app.post('/api/orders', (req, res, next) => {
    try {
      const errors = validateCreate(req.body);
      if (errors.length > 0) {
        return res.status(400).json({ error: 'Validation failed', details: errors });
      }
      const { productName, quantity, dueDate } = req.body;
      const info = db
        .prepare('INSERT INTO orders (product_name, quantity, status, due_date) VALUES (?, ?, ?, ?)')
        .run(productName.trim(), quantity, 'Pending', dueDate);
      const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json(toApiRow(row));
    } catch (err) {
      next(err);
    }
  });

  // PATCH /api/orders/:id — update status only.
  app.patch('/api/orders/:id', (req, res, next) => {
    try {
      const { status } = req.body || {};
      if (!STATUSES.includes(status)) {
        return res.status(400).json({
          error: 'Validation failed',
          details: [`status must be one of: ${STATUSES.join(', ')}`],
        });
      }
      const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Order not found' });
      db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
        status,
        req.params.id
      );
      const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
      res.json(toApiRow(row));
    } catch (err) {
      next(err);
    }
  });

  // Unknown API route.
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // JSON parse errors (e.g. malformed body) -> 400, not a crash.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  // Expose db for tests / graceful shutdown.
  app.locals.db = db;
  return app;
}

module.exports = { createApp, validateCreate, isValidDateString, toApiRow };
