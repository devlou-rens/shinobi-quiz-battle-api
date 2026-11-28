const { app, request } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

test('GET /game-info returns the public game metadata', async () => {
  const res = await request(app).get('/api/v1/game-info');

  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({
    slug: 'shinobi-quiz-battle',
    developer: 'devlou-rens',
    version: require('../../package.json').version,
  });
});
