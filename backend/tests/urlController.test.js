const request = require('supertest');
const express = require('express');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { apiRouter, redirectRouter } = require('../src/routes/urlRoutes');
const Url = require('../src/models/Url');

let mongoServer;
let app;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  app = express();
  app.use(express.json());
  app.use('/api', apiRouter);
  app.use('/', redirectRouter);
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Url.deleteMany({});
});

describe('URL Shortener API', () => {
  test('GET /api/health returns ok', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.status).toBe('ok');
  });

  test('creates a short URL successfully', async () => {
    const response = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com', title: 'Example' });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.shortCode).toBeDefined();
    expect(response.body.data.shortUrl).toContain(response.body.data.shortCode);
    expect(response.body.data.qrCode).toBeDefined();
  });

  test('rejects invalid URL', async () => {
    const response = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'not-a-url' });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test('creates URL with custom slug', async () => {
    const response = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com', customSlug: 'my-custom' });

    expect(response.status).toBe(201);
    expect(response.body.data.shortCode).toBe('my-custom');
  });

  test('rejects reserved custom slug', async () => {
    const response = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com', customSlug: 'dashboard' });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test('rejects duplicate custom slug', async () => {
    await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com', customSlug: 'duplicate' });

    const response = await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://other.com', customSlug: 'duplicate' });

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
  });

  test('concurrent requests with same customSlug should not create duplicates', async () => {
    const payload = { originalUrl: 'https://example.com', customSlug: 'race-test' };
    const promises = Array(10)
      .fill(null)
      .map(() => request(app).post('/api/shorten').send(payload));
    const results = await Promise.all(promises);
    const successful = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);
    expect(successful.length).toBe(1);
    expect(conflicts.length).toBe(9);
  });

  test('lists URLs with pagination, search, and sorting', async () => {
    await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://alpha.example.com', customSlug: 'alpha1', title: 'Alpha' });
    await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://beta.example.com', customSlug: 'beta12', title: 'Beta' });

    const listRes = await request(app).get('/api/urls?page=1&limit=10&search=alpha');
    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(listRes.body.data.length).toBe(1);
    expect(listRes.body.data[0].shortCode).toBe('alpha1');
    expect(listRes.body.data[0].shortUrl).toContain('alpha1');
    expect(listRes.body.pagination.total).toBe(1);
    expect(listRes.body.pagination.pages).toBe(1);
  });

  test('redirects and records analytics stats', async () => {
    await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com/target', customSlug: 'track-me' });

    const redirectRes = await request(app)
      .get('/track-me')
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0');
    expect(redirectRes.status).toBe(302);
    expect(redirectRes.headers.location).toBe('https://example.com/target');

    const statsRes = await request(app).get('/api/stats/track-me');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalClicks).toBe(1);
    expect(Array.isArray(statsRes.body.data.clickData)).toBe(true);
    expect(statsRes.body.data.clickData.length).toBe(1);
    expect(statsRes.body.data.analytics.recentClicks.length).toBe(1);
  });

  test('deletes a URL by shortCode', async () => {
    await request(app)
      .post('/api/shorten')
      .send({ originalUrl: 'https://example.com/del', customSlug: 'del-me' });

    const delRes = await request(app).delete('/api/urls/del-me');
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);

    const statsRes = await request(app).get('/api/stats/del-me');
    expect(statsRes.status).toBe(404);
  });

  test('returns 404 for unknown shortCode (json vs html)', async () => {
    const jsonRes = await request(app)
      .get('/nonexistent-slug')
      .set('Accept', 'application/json');
    expect(jsonRes.status).toBe(404);
    expect(jsonRes.body.success).toBe(false);

    const htmlRes = await request(app)
      .get('/nonexistent-slug')
      .set('Accept', 'text/html');
    expect(htmlRes.status).toBe(404);
    expect(htmlRes.text).toContain('Link Not Found');
  });

  test('returns 410 when short URL is expired', async () => {
    const pastDate = new Date(Date.now() - 60000).toISOString();
    // Insert expired directly in DB to bypass future date validation in create
    await Url.create({
      originalUrl: 'https://example.com/expired',
      shortCode: 'expired1',
      expiresAt: pastDate,
      createdBy: '127.0.0.1',
    });

    const redirectRes = await request(app)
      .get('/expired1')
      .set('Accept', 'application/json');
    expect(redirectRes.status).toBe(410);
    expect(redirectRes.body.error).toContain('expired');
  });
});
