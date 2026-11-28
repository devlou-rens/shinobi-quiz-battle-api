jest.mock('../../src/repositories/user.repository', () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  update: jest.fn(),
}));

const userRepository = require('../../src/repositories/user.repository');
const { listUsers, changeRole } = require('../../src/services/user.service');

beforeEach(() => {
  jest.clearAllMocks();
});

test('lists safe account details without password hashes', async () => {
  userRepository.findAll.mockResolvedValue([
    {
      user_id: 3,
      school_id: '12345678',
      full_name: 'Test Player',
      email: 'player@example.test',
      role: 'player',
      password_hash: 'secret-hash',
    },
  ]);

  await expect(listUsers()).resolves.toEqual([
    {
      user_id: 3,
      school_id: '12345678',
      full_name: 'Test Player',
      email: 'player@example.test',
      role: 'PLAYER',
    },
  ]);
});

test('prevents an administrator from changing their own role', async () => {
  await expect(changeRole(3, 'HOST', 3))
    .rejects.toMatchObject({ status: 409, code: 'CANNOT_CHANGE_OWN_ROLE' });

  expect(userRepository.findById).not.toHaveBeenCalled();
});

test('returns a 404 error when the target account does not exist', async () => {
  userRepository.findById.mockResolvedValue(null);

  await expect(changeRole(4, 'HOST', 3))
    .rejects.toMatchObject({ status: 404, code: 'USER_NOT_FOUND' });
});

test('changes the role of another user and returns safe details', async () => {
  const user = {
    user_id: 4,
    school_id: '87654321',
    full_name: 'Test Host',
    email: 'host@example.test',
    role: 'PLAYER',
  };
  userRepository.findById.mockResolvedValue(user);
  userRepository.update.mockImplementation(async (account, changes) => {
    Object.assign(account, changes);
    return account;
  });

  await expect(changeRole(4, 'HOST', 3)).resolves.toEqual({
    user_id: 4,
    school_id: '87654321',
    full_name: 'Test Host',
    email: 'host@example.test',
    role: 'HOST',
  });

  expect(userRepository.update).toHaveBeenCalledWith(user, { role: 'HOST' });
});
