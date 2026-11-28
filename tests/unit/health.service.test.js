jest.mock('../../src/repositories/health.repository', () => ({
  ping: jest.fn(),
}));

const healthRepository = require('../../src/repositories/health.repository');
const { checkDatabase } = require('../../src/services/health.service');

beforeEach(() => {
  jest.clearAllMocks();
});

test('reports the database as up when the repository ping succeeds', async () => {
  healthRepository.ping.mockResolvedValue();

  await expect(checkDatabase()).resolves.toBe('up');
});

test('reports the database as down when the repository ping fails', async () => {
  healthRepository.ping.mockRejectedValue(new Error('database unavailable'));

  await expect(checkDatabase()).resolves.toBe('down');
});
