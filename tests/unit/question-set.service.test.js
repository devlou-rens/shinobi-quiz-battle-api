jest.mock('../../src/repositories/question-set.repository', () => ({
  findAllByHost: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
}));

const repository = require('../../src/repositories/question-set.repository');
const {
  listQuestionSets,
  getQuestionSet,
  createQuestionSet,
  updateQuestionSet,
  deleteQuestionSet,
} = require('../../src/services/question-set.service');

beforeEach(() => {
  jest.clearAllMocks();
});

test('lists only the current host question sets with supplied options', async () => {
  const result = { rows: [], count: 0 };
  repository.findAllByHost.mockResolvedValue(result);

  await expect(listQuestionSets(12, { page: 2 })).resolves.toBe(result);
  expect(repository.findAllByHost).toHaveBeenCalledWith(12, { page: 2 });
});

test('trims question-set fields when creating a set', async () => {
  const set = { questionSetId: 18 };
  repository.create.mockResolvedValue(set);

  await expect(createQuestionSet(
    { title: '  Science  ', subject: '  Biology  ' },
    12
  )).resolves.toBe(set);

  expect(repository.create).toHaveBeenCalledWith({
    title: 'Science',
    subject: 'Biology',
    hostId: 12,
  });
});

test('rejects a missing question set with a 404 error', async () => {
  repository.findById.mockResolvedValue(null);

  await expect(getQuestionSet(18, 12))
    .rejects.toMatchObject({ status: 404, code: 'QUESTION_SET_NOT_FOUND' });
});

test('forbids another host from accessing the question set', async () => {
  repository.findById.mockResolvedValue({ questionSetId: 18, hostId: 13 });

  await expect(getQuestionSet(18, 12))
    .rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
});

test('rejects an update with no editable fields', async () => {
  repository.findById.mockResolvedValue({ questionSetId: 18, hostId: 12 });

  await expect(updateQuestionSet(18, {}, 12))
    .rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });

  expect(repository.update).not.toHaveBeenCalled();
});

test('deletes an owned question set', async () => {
  const set = { questionSetId: 18, hostId: 12 };
  repository.findById.mockResolvedValue(set);

  await deleteQuestionSet(18, 12);

  expect(repository.remove).toHaveBeenCalledWith(set);
});
