// tests/assert.ts
// Thin wrappers over bun:test `expect`, keeping the assertion names used by
// the upstream test suite so future upstream test changes merge cleanly.

import { expect } from "bun:test";

export const assertEquals = (actual: unknown, expected: unknown): void => {
  expect(actual).toStrictEqual(expected);
};

export const assertRejects = async (
  fn: () => Promise<unknown>,
  // deno-style signature: (fn, ErrorClass?, msgIncludes?)
  ErrorClass: new (...args: never[]) => Error = Error,
  msgIncludes?: string,
): Promise<void> => {
  let error: unknown;
  try {
    await fn();
  } catch (err) {
    error = err;
  }
  expect(error).toBeInstanceOf(ErrorClass);
  if (msgIncludes) {
    expect((error as Error).message).toContain(msgIncludes);
  }
};
