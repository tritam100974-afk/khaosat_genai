import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHumanCheckSession,
  MCQ_POOL,
  TRUE_FALSE_POOL,
  verifyMcqAnswer,
  verifyPuzzlePiece,
  verifyTrueFalseAnswer,
} from './captcha';

test('createHumanCheckSession generates valid 3-step MCQ, True/False, and 2x2 puzzle challenges', () => {
  const session = createHumanCheckSession(() => 0);

  // First deterministic pick includes the requested signature questions
  assert.equal(session.mcq.id, 'mcq-nam-quoc-son-ha');
  assert.equal(session.mcq.correctOption, 'Lý Thường Kiệt');
  assert.equal(session.mcq.options.length, 4);
  assert.ok(session.mcq.options.includes(session.mcq.correctOption));

  assert.equal(session.trueFalse.id, 'tf-2xy-nhan-tu');
  assert.equal(session.trueFalse.correctAnswer, true);

  assert.equal(session.puzzle.options.length, 4);
  assert.ok(session.puzzle.options.some((opt) => opt.id === session.puzzle.correctOptionId));

  // Verify pool integrity across all questions
  for (const q of MCQ_POOL) {
    assert.ok(q.options.includes(q.correctOption), `MCQ ${q.id} missing correct option`);
  }
  for (const tf of TRUE_FALSE_POOL) {
    assert.equal(typeof tf.correctAnswer, 'boolean');
  }
});

test('verification helpers accept exact correct answers and reject wrong or missing choices', () => {
  const session = createHumanCheckSession(() => 0);

  assert.equal(verifyMcqAnswer(session.mcq, 'Lý Thường Kiệt'), true);
  assert.equal(verifyMcqAnswer(session.mcq, 'Nguyễn Du'), false);
  assert.equal(verifyMcqAnswer(session.mcq, null), false);

  assert.equal(verifyTrueFalseAnswer(session.trueFalse, true), true);
  assert.equal(verifyTrueFalseAnswer(session.trueFalse, false), false);
  assert.equal(verifyTrueFalseAnswer(session.trueFalse, null), false);

  assert.equal(verifyPuzzlePiece(session.puzzle, session.puzzle.correctOptionId), true);
  assert.equal(verifyPuzzlePiece(session.puzzle, 'piece-rot-180'), false);
  assert.equal(verifyPuzzlePiece(session.puzzle, null), false);
});
