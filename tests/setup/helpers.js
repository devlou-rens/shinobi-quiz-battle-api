// Small helpers shared by the HTTP tests.
const crypto = require('crypto');
const request = require('supertest');
const app = require('../../src/app');

// CHANGE THIS to the demo password your own seeder gives your test accounts (Week 12, Step 2).
const DEMO_PASSWORD = 'shinobi123';

// Logs in a seeded account and returns its "Authorization" header value.
async function bearer(schoolId) {
  const res = await request(app).post('/api/v1/auth/login').send({ school_id: schoolId, password: DEMO_PASSWORD });
  if (res.status !== 200) throw new Error(`login of ${schoolId} answered ${res.status}`);
  return `Bearer ${res.body.token}`;
}

function uniqueAccount() {
  const schoolId = String(crypto.randomInt(10000000, 100000000));

  return {
    school_id: schoolId,
    full_name: `Test Player ${schoolId}`,
    email: `test-player-${schoolId}-${crypto.randomUUID()}@example.test`,
    password: 'PlayerPass123',
  };
}

async function registerPlayer() {
  const account = uniqueAccount();
  const registration = await request(app)
    .post('/api/v1/auth/register')
    .send(account);

  if (registration.status !== 201) {
    throw new Error(`registration answered ${registration.status}`);
  }

  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ school_id: account.school_id, password: account.password });

  if (login.status !== 200) {
    throw new Error(`login of new account answered ${login.status}`);
  }

  return {
    account,
    user: registration.body.user,
    authorization: `Bearer ${login.body.token}`,
  };
}

module.exports = { app, request, bearer, uniqueAccount, registerPlayer };
