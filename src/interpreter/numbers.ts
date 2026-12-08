export function formatPositiveInteger(n: number): string {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(
      `formatPositiveInteger expects a non-negative integer, got ${n} (slice 1 subset of BR-11)`,
    );
  }
  return ` ${n} `;
}
