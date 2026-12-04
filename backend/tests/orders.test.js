const request = require('supertest');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../src/app');

describe('Production Orders API', () => {
  let app;
  let dbPath;

  beforeEach(() => {
    // Fresh isolated database per test so tests never depend on seed order.
    dbPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sudu-orders-')), 'test.db');
    app = createApp({ dbPath });
  });

  afterEach(() => {
    try {
      app.locals.db.close();
    } catch (e) {
      /* already closed */
    }
    try {
      fs.unlinkSync(dbPath);
    } catch (e) {
      /* ignore */
    }
  });

  test('GET /api/orders returns seeded orders sorted by due date', async () => {
    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(8);
    const dates = res.body.map((o) => o.dueDate);
    expect([...dates].sort()).toEqual(dates);
    // Every order carries a deterministic priority score in range.
    for (const order of res.body) {
      expect(typeof order.priorityScore).toBe('number');
      expect(order.priorityScore).toBeGreaterThanOrEqual(0);
      expect(order.priorityScore).toBeLessThanOrEqual(100);
    }
    expect(['Pending', 'In Progress', 'Completed'].every((s) => res.body.some((o) => o.status === s))).toBe(true);
  });

  test('POST /api/orders creates an order and returns 201 with a priority score', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ productName: 'Test Gearbox', quantity: 25, dueDate: '2027-01-15' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.productName).toBe('Test Gearbox');
    expect(res.body.quantity).toBe(25);
    expect(res.body.status).toBe('Pending');
    expect(res.body.dueDate).toBe('2027-01-15');
    expect(typeof res.body.priorityScore).toBe('number');

    const list = await request(app).get('/api/orders');
    expect(list.body.length).toBe(9);
  });

  test('POST /api/orders rejects a negative quantity with 400', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ productName: 'Bad Order', quantity: -5, dueDate: '2027-01-15' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Validation failed/);
    expect(JSON.stringify(res.body.details)).toMatch(/quantity/);
  });

  test('POST /api/orders rejects a missing product name and an invalid date with 400', async () => {
    const missingName = await request(app)
      .post('/api/orders')
      .send({ productName: '   ', quantity: 10, dueDate: '2027-01-15' });
    expect(missingName.status).toBe(400);

    const badDate = await request(app)
      .post('/api/orders')
      .send({ productName: 'Widget', quantity: 10, dueDate: '15-01-2027' });
    expect(badDate.status).toBe(400);
  });

  test('PATCH /api/orders/:id updates status and returns the updated order', async () => {
    const list = await request(app).get('/api/orders');
    const pending = list.body.find((o) => o.status === 'Pending');
    expect(pending).toBeDefined();

    const res = await request(app).patch(`/api/orders/${pending.id}`).send({ status: 'In Progress' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('In Progress');
    expect(res.body.id).toBe(pending.id);
  });

  test('PATCH /api/orders/:id returns 404 for a missing order and 400 for an invalid status', async () => {
    const missing = await request(app).patch('/api/orders/999999').send({ status: 'Completed' });
    expect(missing.status).toBe(404);
    expect(missing.body.error).toMatch(/not found/i);

    const list = await request(app).get('/api/orders');
    const bad = await request(app).patch(`/api/orders/${list.body[0].id}`).send({ status: 'Shipped' });
    expect(bad.status).toBe(400);
  });
});
