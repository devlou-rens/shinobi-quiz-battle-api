const { app, request, bearer, registerPlayer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

test('an administrator can list users without exposing password hashes', async () => {
  const adminToken = await bearer('24179001');
  const res = await request(app)
    .get('/api/v1/users')
    .set('Authorization', adminToken);

  expect(res.status).toBe(200);
  expect(res.body.users.length).toBeGreaterThan(0);
  res.body.users.forEach((user) => {
    expect(user).not.toHaveProperty('password_hash');
  });
});

test('listing users without a token returns a structured 401 error', async () => {
  const res = await request(app).get('/api/v1/users');

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('AUTH_REQUIRED');
});

test('a host cannot list users and receives a structured 403 error', async () => {
  const hostToken = await bearer('24179712');
  const res = await request(app)
    .get('/api/v1/users')
    .set('Authorization', hostToken);

  expect(res.status).toBe(403);
  expect(res.body.error.code).toBe('FORBIDDEN');
});

test('an administrator can promote a newly registered player', async () => {
  const adminToken = await bearer('24179001');
  const { user } = await registerPlayer();
  const res = await request(app)
    .patch(`/api/v1/users/${user.user_id}/role`)
    .set('Authorization', adminToken)
    .send({ role: 'HOST' });

  expect(res.status).toBe(200);
  expect(res.body.user).toMatchObject({
    user_id: user.user_id,
    role: 'HOST',
  });
});

test('an invalid role returns a structured 400 error', async () => {
  const adminToken = await bearer('24179001');
  const { user } = await registerPlayer();
  const res = await request(app)
    .patch(`/api/v1/users/${user.user_id}/role`)
    .set('Authorization', adminToken)
    .send({ role: 'SUPERUSER' });

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_FAILED');
});

test('changing a missing user role returns a structured 404 error', async () => {
  const adminToken = await bearer('24179001');
  const { user } = await registerPlayer();
  const missingId = user.user_id + 1000000;
  const res = await request(app)
    .patch(`/api/v1/users/${missingId}/role`)
    .set('Authorization', adminToken)
    .send({ role: 'HOST' });

  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('USER_NOT_FOUND');
});

test('an administrator cannot change their own role', async () => {
  const adminToken = await bearer('24179001');
  const me = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', adminToken);
  const res = await request(app)
    .patch(`/api/v1/users/${me.body.user.user_id}/role`)
    .set('Authorization', adminToken)
    .send({ role: 'HOST' });

  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');
});
