const { GameSession } = require('../models');
const playerRepository = require('../repositories/player.repository');
const { badRequest, conflict, notFound } = require('../errors/app-error');

async function joinSession(joinCode, userId, nickname, avatar) {
  const session = await GameSession.findOne({
    where: { joinCode },
  });

  if (!session) {
    throw notFound('SESSION_NOT_FOUND', 'Session not found.');
  }

  // Check whether this account already has a seat.
  // An existing player can rejoin even if the session has started or closed.
  const existingPlayer = await playerRepository.findSeat(
    session.sessionId,
    userId
  );

  if (existingPlayer) {
    return {
      player: existingPlayer,
      session: {
        sessionId: session.sessionId,
        joinCode: session.joinCode,
        status: session.status,
      },
      rejoined: true,
    };
  }

  // Validate the nickname when creating a new seat.
  if (typeof nickname !== 'string' || nickname.trim().length < 2) {
    throw badRequest(
      'INVALID_NICKNAME',
      'Nickname must be at least 2 characters long.'
    );
  }

  // Only new players may join an open lobby.
  if (session.status === 'CLOSED') {
    throw conflict('SESSION_CLOSED', 'This session has ended.');
  }

  if (session.status === 'RUNNING') {
    throw conflict('SESSION_ALREADY_STARTED', 'This session has already started.');
  }

  // Let database constraint errors reach the global error handler.
  const player = await playerRepository.createPlayer({
    sessionId: session.sessionId,
    user_id: userId,
    nickname: nickname.trim(),
    avatar,
    chakra: 0,
  });

  return {
    player,
    session: {
      sessionId: session.sessionId,
      joinCode: session.joinCode,
      status: session.status,
    },
    rejoined: false,
  };
}

async function getSessionPlayers(joinCode) {
  const session = await GameSession.findOne({
    where: { joinCode },
  });

  if (!session) {
    throw notFound('SESSION_NOT_FOUND', 'Session not found.');
  }

  return playerRepository.findPlayersBySession(session.sessionId);
}


async function getLeaderboard(joinCode, limit = 10) {
  const session = await GameSession.findOne({
    where: { joinCode },
  });

  if (!session) {
    throw notFound('SESSION_NOT_FOUND', 'Session not found.');
  }

  const players = await playerRepository.findLeaderboard(
    session.sessionId,
    limit
  );

  return players;
}

module.exports = {
  joinSession,
  getSessionPlayers,
  getLeaderboard,
};