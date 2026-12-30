export interface HumanChallenge {
  a: number;
  b: number;
  operator: '+' | '-';
  prompt: string;
  answer: number;
}

/**
 * Generate a simple, friendly Vietnamese arithmetic challenge for human verification.
 * Uses only addition and non-negative subtraction with small integers (1..15).
 */
export function generateHumanChallenge(randomFn: () => number = Math.random): HumanChallenge {
  const isAdd = randomFn() >= 0.4;
  if (isAdd) {
    const a = Math.floor(randomFn() * 12) + 2; // 2..13
    const b = Math.floor(randomFn() * 9) + 1;  // 1..9
    return {
      a,
      b,
      operator: '+',
      prompt: `${a} + ${b} = ?`,
      answer: a + b,
    };
  }
  const big = Math.floor(randomFn() * 10) + 8; // 8..17
  const small = Math.floor(randomFn() * 6) + 1; // 1..6
  return {
    a: big,
    b: small,
    operator: '-',
    prompt: `${big} - ${small} = ?`,
    answer: big - small,
  };
}

/**
 * Strictly verify the user's answer against the active challenge.
 */
export function verifyHumanChallenge(challenge: HumanChallenge, input: string): boolean {
  const trimmed = input.trim();
  if (!/^-?\d+$/.test(trimmed)) return false;
  return Number(trimmed) === challenge.answer;
}
