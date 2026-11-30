import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreGuess, nextActiveMember, encodeFeedback, decodeFeedback, isSolved } from '../src/engine/gameEngine.js';
import { ANSWERS, pickAnswer } from '../src/engine/words.js';

test('exact match is all correct', () => {
  assert.ok(isSolved(scoreGuess('crane', 'crane')));
});

test('duplicate letters are only marked as often as they occur', () => {
  assert.deepEqual(scoreGuess('speed', 'abide'), ['absent', 'absent', 'present', 'absent', 'present']);
});

test('greens consume letters before yellows are assigned', () => {
  assert.deepEqual(scoreGuess('allee', 'apple'), ['correct', 'present', 'absent', 'absent', 'correct']);
});

test('feedback survives an encode/decode round trip', () => {
  const fb = scoreGuess('speed', 'abide');
  assert.equal(encodeFeedback(fb), 'aapap');
  assert.deepEqual(decodeFeedback('aapap'), fb);
});

test('turn rotation skips eliminated players and wraps around', () => {
  const m = (id, turnOrder, attemptsUsed = 0, isEliminated = false) => ({ id, turnOrder, attemptsUsed, isEliminated });
  const members = [m('a', 0, 2), m('b', 1, 6, true), m('c', 2, 1)];
  assert.equal(nextActiveMember(members, 'a').id, 'c');
  assert.equal(nextActiveMember(members, 'c').id, 'a');
  assert.equal(nextActiveMember([m('a', 0, 6, true), m('b', 1, 6, true)], 'a'), null);
});

test('word bank is clean', () => {
  assert.ok(ANSWERS.length > 300);
  assert.ok(ANSWERS.every((w) => /^[a-z]{5}$/.test(w)));
  assert.ok(ANSWERS.includes(pickAnswer()));
});
