const crypto = require('crypto');
const { app, request, bearer, registerPlayer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

async function createGame() {
  const hostToken = await bearer('24179712');
  const suffix = crypto.randomUUID();
  const questionSet = await request(app)
    .post('/api/v1/question-sets')
    .set('Authorization', hostToken)
    .send({ title: `Session Test ${suffix}`, subject: `Subject ${suffix}` });

  if (questionSet.status !== 201) {
    throw new Error(`question set creation answered ${questionSet.status}`);
  }

  const question = await request(app)
    .post(`/api/v1/question-sets/${questionSet.body.data.questionSetId}/questions`)
    .set('Authorization', hostToken)
    .send({
      text: `Question ${suffix}?`,
      type: 'multiple-choice',
      timeLimit: 30,
      choices: [
        { choiceText: 'Correct', isCorrect: true },
        { choiceText: 'Incorrect', isCorrect: false },
      ],
    });

  if (question.status !== 201) {
    throw new Error(`question creation answered ${question.status}`);
  }

  const session = await request(app)
    .post('/api/v1/sessions')
    .set('Authorization', hostToken)
    .send({ questionSetId: questionSet.body.data.questionSetId, timeLimit: 600 });

  if (session.status !== 201) {
    throw new Error(`session creation answered ${session.status}`);
  }

  return {
    hostToken,
    session: session.body.session,
    question: question.body.data,
  };
}

test('a host creates and retrieves a session with a new join code', async () => {
  const { session } = await createGame();
  const res = await request(app).get(`/api/v1/sessions/${session.joinCode}`);

  expect(res.status).toBe(200);
  expect(res.body.session).toMatchObject({
    sessionId: session.sessionId,
    joinCode: session.joinCode,
    status: 'LOBBY',
  });
  expect(session.joinCode).toMatch(/^\d{6}$/);
});

test('creating a session without fields returns a structured 400 error', async () => {
  const hostToken = await bearer('24179712');
  const res = await request(app)
    .post('/api/v1/sessions')
    .set('Authorization', hostToken);

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('MISSING_SESSION_FIELDS');
});

test('an invalid session code returns a structured 400 error', async () => {
  const res = await request(app).get('/api/v1/sessions/not-a-code');

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('INVALID_JOIN_CODE');
});

test('a missing session returns a structured 404 error', async () => {
  const res = await request(app).get('/api/v1/sessions/000000');

  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('SESSION_NOT_FOUND');
});

test('updating a session requires authentication', async () => {
  const { session } = await createGame();
  const res = await request(app)
    .patch(`/api/v1/sessions/${session.joinCode}`)
    .send({ status: 'RUNNING' });

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('AUTH_REQUIRED');
});

test('a player cannot update a session', async () => {
  const { session } = await createGame();
  const { authorization } = await registerPlayer();
  const res = await request(app)
    .patch(`/api/v1/sessions/${session.joinCode}`)
    .set('Authorization', authorization)
    .send({ status: 'RUNNING' });

  expect(res.status).toBe(403);
  expect(res.body.error.code).toBe('FORBIDDEN');
});

test('an invalid status returns a structured 400 error', async () => {
  const { session, hostToken } = await createGame();
  const res = await request(app)
    .patch(`/api/v1/sessions/${session.joinCode}`)
    .set('Authorization', hostToken)
    .send({ status: 'PAUSED' });

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('INVALID_STATUS');
});

test('an invalid status transition returns a structured 409 error', async () => {
  const { session, hostToken } = await createGame();
  const started = await request(app)
    .patch(`/api/v1/sessions/${session.joinCode}`)
    .set('Authorization', hostToken)
    .send({ status: 'RUNNING' });
  expect(started.status).toBe(200);

  const res = await request(app)
    .patch(`/api/v1/sessions/${session.joinCode}`)
    .set('Authorization', hostToken)
    .send({ status: 'LOBBY' });

  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
});

test('joining without nickname and avatar returns a coded 400 error', async () => {
  const { session } = await createGame();
  const { authorization } = await registerPlayer();
  const res = await request(app)
    .post(`/api/v1/sessions/${session.joinCode}/players`)
    .set('Authorization', authorization);

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('MISSING_PLAYER_FIELDS');
});

test('a player can join, view the leaderboard, and answer a question', async () => {
  const { session, hostToken } = await createGame();
  const { authorization } = await registerPlayer();
  const joined = await request(app)
    .post(`/api/v1/sessions/${session.joinCode}/players`)
    .set('Authorization', authorization)
    .send({ nickname: `Player ${crypto.randomUUID()}`, avatar: 'naruto' });

  expect(joined.status).toBe(201);
  expect(joined.body.player.playerId).toBeDefined();

  const players = await request(app).get(`/api/v1/sessions/${session.joinCode}/players`);
  expect(players.status).toBe(200);
  expect(players.body.players).toHaveLength(1);

  const started = await request(app)
    .patch(`/api/v1/sessions/${session.joinCode}`)
    .set('Authorization', hostToken)
    .send({ status: 'RUNNING' });
  expect(started.status).toBe(200);

  const currentQuestion = await request(app)
    .get(`/api/v1/sessions/${session.joinCode}/question`)
    .set('Authorization', authorization);
  expect(currentQuestion.status).toBe(200);

  const answer = await request(app)
    .post(`/api/v1/sessions/${session.joinCode}/answers`)
    .set('Authorization', authorization)
    .send({
      question_id: currentQuestion.body.question.questionId,
      choice_id: currentQuestion.body.question.choices[0].choiceId,
    });

  expect(answer.status).toBe(201);
  expect(answer.body.data.answerId).toBeDefined();
  expect(answer.body.data.pointsAwarded).toBeGreaterThanOrEqual(0);

  const leaderboard = await request(app)
    .get(`/api/v1/sessions/${session.joinCode}/leaderboard`);
  expect(leaderboard.status).toBe(200);
  expect(leaderboard.body.leaderboard).toHaveLength(1);
});

test('an unseated player cannot submit an answer and receives a coded 403 error', async () => {
  const { session, hostToken, question } = await createGame();
  const { authorization } = await registerPlayer();
  const started = await request(app)
    .patch(`/api/v1/sessions/${session.joinCode}`)
    .set('Authorization', hostToken)
    .send({ status: 'RUNNING' });
  expect(started.status).toBe(200);

  const res = await request(app)
    .post(`/api/v1/sessions/${session.joinCode}/answers`)
    .set('Authorization', authorization)
    .send({
      question_id: question.questionId,
      choice_id: question.choices[0].choiceId,
    });

  expect(res.status).toBe(403);
  expect(res.body.error.code).toBe('FORBIDDEN');
});
