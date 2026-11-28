const { app, request } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

test('GET /results returns finished games when the Hub key is valid', async () => {
  const res = await request(app)
    .get('/api/v1/results')
    .set('X-Hub-Key', process.env.HUB_API_KEY);

  expect(res.status).toBe(200);
  expect(res.body.results).toEqual(expect.any(Array));
  expect(res.body.results.length).toBeGreaterThan(0);
  expect(res.body.results[0].podium.length).toBeGreaterThanOrEqual(3);
});

test('GET /results rejects a missing Hub key with a structured 401 error', async () => {
  const res = await request(app).get('/api/v1/results');

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('HUB_KEY_REQUIRED');
});

test('GET /results rejects an invalid since value with a structured 400 error', async () => {
  const res = await request(app)
    .get('/api/v1/results')
    .query({ since: 'not-a-date' })
    .set('X-Hub-Key', process.env.HUB_API_KEY);

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('INVALID_SINCE');
});
