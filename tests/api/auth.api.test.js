const { app, request, uniqueAccount, registerPlayer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

test('registration creates a player even if the request asks for admin', async () => {
  const account = uniqueAccount();
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ ...account, role: 'ADMIN' });

  expect(res.status).toBe(201);
  expect(res.body.user).toMatchObject({
    school_id: account.school_id,
    role: 'PLAYER',
  });
  expect(res.body.user).not.toHaveProperty('password_hash');
});

test('invalid registration input returns a structured 400 error', async () => {
  const res = await request(app).post('/api/v1/auth/register').send({
    ...uniqueAccount(),
    school_id: 'not-a-school-id',
  });

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_FAILED');
});

test('login and GET /me return the new account', async () => {
  const { account, authorization, user } = await registerPlayer();
  const res = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', authorization);

  expect(res.status).toBe(200);
  expect(res.body.user).toMatchObject({
    user_id: user.user_id,
    school_id: account.school_id,
    role: 'PLAYER',
  });
});

test('unknown school IDs and wrong passwords return the same 401 error', async () => {
  const unknownAccount = uniqueAccount();
  const unknown = await request(app)
    .post('/api/v1/auth/login')
    .send({ school_id: unknownAccount.school_id, password: 'wrong-password' });
  const incorrectPassword = await request(app)
    .post('/api/v1/auth/login')
    .send({ school_id: '24179712', password: 'wrong-password' });

  expect(unknown.status).toBe(401);
  expect(unknown.body.error).toEqual({
    code: 'INVALID_CREDENTIALS',
    message: 'School ID or password is incorrect.',
  });
  expect(incorrectPassword.status).toBe(401);
  expect(incorrectPassword.body.error).toEqual(unknown.body.error);
});

test('duplicate school IDs return a structured 409 error', async () => {
  const account = uniqueAccount();
  const first = await request(app).post('/api/v1/auth/register').send(account);
  const duplicate = await request(app)
    .post('/api/v1/auth/register')
    .send({ ...account, email: `duplicate-${account.school_id}@example.com` });

  expect(first.status).toBe(201);
  expect(duplicate.status).toBe(409);
  expect(duplicate.body.error.code).toBe('SCHOOL_ID_EXISTS');
});

test('GET /me requires authentication', async () => {
  const res = await request(app).get('/api/v1/auth/me');

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('AUTH_REQUIRED');
});
