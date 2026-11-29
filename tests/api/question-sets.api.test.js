const crypto = require('crypto');
const { app, request, bearer, registerPlayer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

async function createQuestionSet(authorization) {
  const suffix = crypto.randomUUID();
  const res = await request(app)
    .post('/api/v1/question-sets')
    .set('Authorization', authorization)
    .send({ title: `API Test Set ${suffix}`, subject: `Test ${suffix}` });

  if (res.status !== 201) {
    throw new Error(`question set creation answered ${res.status}`);
  }

  return res.body.data;
}

const questionBody = (suffix = crypto.randomUUID()) => ({
  text: `Question ${suffix}?`,
  type: 'multiple-choice',
  timeLimit: 30,
  choices: [
    { choiceText: 'Correct', isCorrect: true },
    { choiceText: 'Incorrect', isCorrect: false },
  ],
});

test('a host can create and retrieve a question set with a fresh ID', async () => {
  const hostToken = await bearer('24179712');
  const created = await createQuestionSet(hostToken);
  const res = await request(app)
    .get(`/api/v1/question-sets/${created.questionSetId}`)
    .set('Authorization', hostToken);

  expect(res.status).toBe(200);
  expect(res.body.data).toMatchObject({
    questionSetId: created.questionSetId,
    title: created.title,
  });
});

test('a host can list their question sets with pagination', async () => {
  const hostToken = await bearer('24179712');
  const created = await createQuestionSet(hostToken);

  const res = await request(app)
    .get('/api/v1/question-sets?page=1&limit=5&order=desc')
    .set('Authorization', hostToken);

  expect(res.status).toBe(200);
  expect(res.body.data).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        questionSetId: created.questionSetId,
        title: created.title,
      }),
    ])
  );
  expect(res.body.meta).toMatchObject({
    page: 1,
    limit: 5,
  });
  expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
});
test('creating a question set without required fields returns a coded 400', async () => {
  const hostToken = await bearer('24179712');
  const res = await request(app)
    .post('/api/v1/question-sets')
    .set('Authorization', hostToken)
    .send({ title: 'Missing subject' });

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
});

test('question set routes require authentication', async () => {
  const res = await request(app)
    .post('/api/v1/question-sets')
    .send({ title: `Unauthenticated ${crypto.randomUUID()}`, subject: 'Test' });

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('AUTH_REQUIRED');
});

test('a player cannot create question sets', async () => {
  const { authorization } = await registerPlayer();
  const res = await request(app)
    .post('/api/v1/question-sets')
    .set('Authorization', authorization)
    .send({ title: `Player Set ${crypto.randomUUID()}`, subject: 'Test' });

  expect(res.status).toBe(403);
  expect(res.body.error.code).toBe('FORBIDDEN');
});

test('another host cannot access a question set', async () => {
  const hostToken = await bearer('24179712');
  const otherHostToken = await bearer('24179444');
  const created = await createQuestionSet(hostToken);
  const res = await request(app)
    .get(`/api/v1/question-sets/${created.questionSetId}`)
    .set('Authorization', otherHostToken);

  expect(res.status).toBe(403);
  expect(res.body.error.code).toBe('FORBIDDEN');
});

test('a missing question set returns a structured 404 error', async () => {
  const hostToken = await bearer('24179712');
  const created = await createQuestionSet(hostToken);
  const missingId = created.questionSetId + 1000000;
  const res = await request(app)
    .get(`/api/v1/question-sets/${missingId}`)
    .set('Authorization', hostToken);

  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('QUESTION_SET_NOT_FOUND');
});

test('a question with two correct choices returns a structured 400 error', async () => {
  const hostToken = await bearer('24179712');
  const set = await createQuestionSet(hostToken);
  const body = questionBody();
  body.choices[1].isCorrect = true;
  const res = await request(app)
    .post(`/api/v1/question-sets/${set.questionSetId}/questions`)
    .set('Authorization', hostToken)
    .send(body);

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
});

test('a question set in a new session cannot be edited', async () => {
  const hostToken = await bearer('24179712');
  const set = await createQuestionSet(hostToken);
  const session = await request(app)
    .post('/api/v1/sessions')
    .set('Authorization', hostToken)
    .send({ questionSetId: set.questionSetId, timeLimit: 600 });
  expect(session.status).toBe(201);

  const res = await request(app)
    .post(`/api/v1/question-sets/${set.questionSetId}/questions`)
    .set('Authorization', hostToken)
    .send(questionBody());

  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('QUESTION_SET_IN_USE');
});
