import test from 'node:test';
import assert from 'node:assert/strict';
import { generateHumanChallenge, verifyHumanChallenge } from './captcha';

test('generateHumanChallenge produces non-negative valid addition and subtraction challenges', () => {
  const addChallenge = generateHumanChallenge(() => 0.8);
  assert.equal(addChallenge.operator, '+');
  assert.equal(addChallenge.answer, addChallenge.a + addChallenge.b);
  assert.equal(addChallenge.prompt, `${addChallenge.a} + ${addChallenge.b} = ?`);

  const subChallenge = generateHumanChallenge(() => 0.1);
  assert.equal(subChallenge.operator, '-');
  assert.equal(subChallenge.answer, subChallenge.a - subChallenge.b);
  assert.ok(subChallenge.answer >= 0);
});

test('verifyHumanChallenge accepts exact numeric match and rejects wrong or malformed input', () => {
  const challenge = { a: 7, b: 5, operator: '+' as const, prompt: '7 + 5 = ?', answer: 12 };
  assert.equal(verifyHumanChallenge(challenge, '12'), true);
  assert.equal(verifyHumanChallenge(challenge, ' 12 '), true);
  assert.equal(verifyHumanChallenge(challenge, '11'), false);
  assert.equal(verifyHumanChallenge(challenge, ''), false);
  assert.equal(verifyHumanChallenge(challenge, '12a'), false);
  assert.equal(verifyHumanChallenge(challenge, '12.5'), false);
});
