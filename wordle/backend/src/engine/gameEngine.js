// Pure game logic. No Express, Socket.IO or Prisma in here, so it can be tested alone.

export const WORD_LENGTH = 5;
export const MAX_ATTEMPTS = 6;

export const normalizeGuess = (raw) => String(raw ?? '').trim().toLowerCase();
export const isWellFormed = (word) => /^[a-z]{5}$/.test(word);

/** Standard Wordle scoring, including correct handling of duplicate letters. */
export function scoreGuess(guess, answer) {
  const result = Array(WORD_LENGTH).fill('absent');
  const remaining = {};

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guess[i] === answer[i]) result[i] = 'correct';
    else remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === 'correct') continue;
    if (remaining[guess[i]] > 0) {
      result[i] = 'present';
      remaining[guess[i]]--;
    }
  }
  return result;
}

export const isSolved = (feedback) => feedback.every((s) => s === 'correct');

// Stored in the DB as a compact string such as "cpaac".
export const encodeFeedback = (feedback) => feedback.map((s) => s[0]).join('');
export const decodeFeedback = (text) =>
  [...text].map((ch) => ({ c: 'correct', p: 'present', a: 'absent' })[ch]);

/**
 * Next player in turn order who can still play, starting after `currentId`.
 * Returns null when nobody can play. May return the current member
 * when they are the only one left.
 */
export function nextActiveMember(members, currentId) {
  const ordered = [...members].sort((a, b) => a.turnOrder - b.turnOrder);
  const canPlay = (m) => !m.isEliminated && m.attemptsUsed < MAX_ATTEMPTS;
  const start = ordered.findIndex((m) => m.id === currentId);
  for (let step = 1; step <= ordered.length; step++) {
    const candidate = ordered[(start + step + ordered.length) % ordered.length];
    if (canPlay(candidate)) return candidate;
  }
  return null;
}
