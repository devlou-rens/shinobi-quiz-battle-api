jest.mock('../../src/models', () => ({
  GameSession: { findOne: jest.fn() },
}));

jest.mock('../../src/repositories/player.repository', () => ({
  findSeat: jest.fn(),
  createPlayer: jest.fn(),
  findPlayersBySession: jest.fn(),
  findLeaderboard: jest.fn(),
}));

const { GameSession } = require('../../src/models');
const playerRepository = require('../../src/repositories/player.repository');
const {
  joinSession,
  getSessionPlayers,
  getLeaderboard,
} = require('../../src/services/player.service');

beforeEach(() => {
  jest.clearAllMocks();
  GameSession.findOne.mockResolvedValue({
    sessionId: 7,
    joinCode: '123456',
    status: 'LOBBY',
  });
  playerRepository.findSeat.mockResolvedValue(null);
});

test('creates a new seat with a trimmed nickname', async () => {
  const player = { playerId: 20, nickname: 'Shinobi' };
  playerRepository.createPlayer.mockResolvedValue(player);

  await expect(
    joinSession('123456', 30, ' Shinobi ', 'naruto')
  ).resolves.toMatchObject({ player, rejoined: false });

  expect(playerRepository.createPlayer).toHaveBeenCalledWith({
    sessionId: 7,
    user_id: 30,
    nickname: 'Shinobi',
    avatar: 'naruto',
    chakra: 0,
  });
});

test('returns an existing seat as a rejoin', async () => {
  const player = { playerId: 20, nickname: 'Returning player' };
  playerRepository.findSeat.mockResolvedValue(player);

  await expect(
    joinSession('123456', 30, 'Ignored nickname', 'naruto')
  ).resolves.toMatchObject({ player, rejoined: true });

  expect(playerRepository.createPlayer).not.toHaveBeenCalled();
});

test('rejects a missing session with a 404 application error', async () => {
  GameSession.findOne.mockResolvedValue(null);

  await expect(joinSession('123456', 30, 'Shinobi', 'naruto'))
    .rejects.toMatchObject({ status: 404, code: 'SESSION_NOT_FOUND' });
});

test('rejects a nickname shorter than two characters with a 400 error', async () => {
  await expect(joinSession('123456', 30, ' ', 'naruto'))
    .rejects.toMatchObject({ status: 400, code: 'INVALID_NICKNAME' });

  expect(playerRepository.createPlayer).not.toHaveBeenCalled();
});

test.each([
  ['RUNNING', 'SESSION_ALREADY_STARTED'],
  ['CLOSED', 'SESSION_CLOSED'],
])('rejects a new seat when the session is %s', async (status, code) => {
  GameSession.findOne.mockResolvedValue({
    sessionId: 7,
    joinCode: '123456',
    status,
  });

  await expect(joinSession('123456', 30, 'Shinobi', 'naruto'))
    .rejects.toMatchObject({ status: 409, code });
});

test('lists players in a session', async () => {
  const players = [{ playerId: 20 }];
  playerRepository.findPlayersBySession.mockResolvedValue(players);

  await expect(getSessionPlayers('123456')).resolves.toBe(players);
  expect(playerRepository.findPlayersBySession).toHaveBeenCalledWith(7);
});

test('returns a limited leaderboard', async () => {
  const leaderboard = [{ playerId: 20, chakra: 500 }];
  playerRepository.findLeaderboard.mockResolvedValue(leaderboard);

  await expect(getLeaderboard('123456', 5)).resolves.toBe(leaderboard);
  expect(playerRepository.findLeaderboard).toHaveBeenCalledWith(7, 5);
});
