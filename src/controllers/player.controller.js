const playerService = require('../services/player.service');
const { badRequest } = require('../errors/app-error');

async function joinSession(req, res, next) {
  try {
    const { nickname, avatar } = req.body || {};

    if (!nickname || !avatar) {
      throw badRequest(
        'MISSING_PLAYER_FIELDS',
        'nickname and avatar are required.'
      );
    }

    const result = await playerService.joinSession(
      req.params.code,
      req.user.user_id,
      nickname,
      avatar
    );

    return res.status(result.rejoined ? 200 : 201).json({
      message: result.rejoined
        ? 'Player rejoined successfully.'
        : 'Player joined successfully.',
      rejoined: result.rejoined,
      player: result.player,
    });
  } catch (error) {
    next(error);
  }
}

async function getSessionPlayers(req, res, next) {
  try {
    const joinCode = req.params.code;

    // Validate the join code before querying the database.
    if (!/^\d{6}$/.test(joinCode)) {
      throw badRequest('INVALID_JOIN_CODE', 'Invalid join code format.');
    }

    const players = await playerService.getSessionPlayers(joinCode);

    return res.status(200).json({ players });
  } catch (error) {
    next(error);
  }
}


async function getLeaderboard(req, res, next) {
  try {
    const joinCode = req.params.code;

    if (!/^\d{6}$/.test(joinCode)) {
      throw badRequest('INVALID_JOIN_CODE', 'Invalid join code format.');
    }

    const limit = Number(req.query.limit || 10);

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw badRequest(
        'INVALID_LEADERBOARD_LIMIT',
        'limit must be between 1 and 100.'
      );
    }

    const players = await playerService.getLeaderboard(
      joinCode,
      limit
    );

    return res.status(200).json({ leaderboard: players });
  } catch (error) {
    next(error);
  }
}


module.exports = {
  joinSession,
  getSessionPlayers,
  getLeaderboard,
};