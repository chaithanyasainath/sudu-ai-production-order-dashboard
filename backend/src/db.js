const fs = require('fs');
const path = require('path');
// SQLite via Node's built-in node:sqlite (Node 22.5+, no native build).
// better-sqlite3 was tried first and does NOT install cleanly in this
// environment (node-gyp fails extracting its tarball: EPERM fchown), and
// sqlite3 needs the same native build, so the built-in module is the
// working SQLite option here. Same SQLite engine, same SQL.
const { DatabaseSync } = require('node:sqlite');

const STATUSES = ['Pending', 'In Progress', 'Completed'];

// 8 realistic seed orders. Due dates are relative to the first-run date
// so the demo always shows a mix of overdue / due-soon / future orders
// (and therefore a spread of priority scores) whenever it is seeded.
function seedOrders() {
  const day = 86400000;
  const iso = (offsetDays) => {
    const d = new Date(Date.now() + offsetDays * day);
    return d.toISOString().slice(0, 10);
  };
  return [
    { productName: 'Industrial Gearbox Assembly', quantity: 120, status: 'In Progress', dueDate: iso(-2) },
    { productName: 'Precision CNC Bracket', quantity: 350, status: 'Pending', dueDate: iso(2) },
    { productName: 'Hydraulic Pump Unit', quantity: 80, status: 'Completed', dueDate: iso(-5) },
    { productName: 'Stainless Steel Valve', quantity: 500, status: 'Pending', dueDate: iso(1) },
    { productName: 'Electric Motor Housing', quantity: 200, status: 'In Progress', dueDate: iso(7) },
    { productName: 'Control Panel Enclosure', quantity: 45, status: 'Pending', dueDate: iso(21) },
    { productName: 'Conveyor Belt Roller', quantity: 600, status: 'In Progress', dueDate: iso(0) },
    { productName: 'Aluminium Heat Sink', quantity: 150, status: 'Completed', dueDate: iso(-10) },
  ];
}

function initDb(dbPath) {
  const resolved = dbPath || path.join(__dirname, '..', 'data', 'orders.db');
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const db = new DatabaseSync(resolved);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_orders_due_date ON orders (due_date);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
  `);

  const count = db.prepare('SELECT COUNT(*) AS n FROM orders').get().n;
  if (count === 0) {
    const insert = db.prepare(
      'INSERT INTO orders (product_name, quantity, status, due_date) VALUES (?, ?, ?, ?)'
    );
    db.exec('BEGIN');
    try {
      for (const r of seedOrders()) insert.run(r.productName, r.quantity, r.status, r.dueDate);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  return db;
}

module.exports = { initDb, seedOrders, STATUSES };
