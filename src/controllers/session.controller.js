const sessionService = require('../services/session.service');
const { badRequest, notFound } = require('../errors/app-error');

async function createSession(req, res, next) {
  try {
    const body = req.body || {};
    const session = await sessionService.createSession({
      hostId: req.user.user_id,
      questionSetId: body.questionSetId,
      timeLimit: body.timeLimit,
    });

    return res.status(201).json({
      message: 'Session created successfully.',
      session,
    });
  } catch (error) {
    next(error);
  }
}

async function getSession(req, res, next) {
  try {
    const joinCode = req.params.code;

    // Check that the join code contains exactly six digits.
    if (!/^\d{6}$/.test(joinCode)) {
      throw badRequest('INVALID_JOIN_CODE', 'Invalid join code format.');
    }

    const session = await sessionService.getSessionByCode(joinCode);

    if (!session) {
      throw notFound('SESSION_NOT_FOUND', 'Session not found.');
    }

    return res.status(200).json({ session });
  } catch (error) {
    next(error);
  }
}

async function getCurrentQuestion(req, res, next) {
  try {
    const question = await sessionService.getCurrentQuestion(
      req.params.code,
      req.user.user_id
    );

    return res.status(200).json({ question });
  } catch (error) {
    next(error);
  }
}


async function updateSessionStatus(req, res, next) {
  try {
    const body = req.body || {};
    const session = await sessionService.updateSessionStatus(
      req.params.code,
      {
        status: body.status,
        current_position: body.current_position,
      },
      {
        userId: req.user.user_id,
        role: req.user.role,
      }
    );

    return res.status(200).json({
      message: 'Session updated successfully.',
      session,
    });
  } catch (error) {
    next(error);
  }
}


module.exports = {
  createSession,
  getSession,
  getCurrentQuestion,
  updateSessionStatus,
};