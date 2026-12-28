import { vi } from 'vitest';

// Replaces the axios instance with fakes, but keeps the real errorMessage() helper
export async function mockApiModule(importOriginal) {
  const actual = await importOriginal();
  return { ...actual, default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } };
}
