// utils/uuid must produce IDs even on insecure http:// pages, where the
// browser's crypto.randomUUID (and therefore expo-crypto's) is unavailable.
import * as Crypto from 'expo-crypto';
import { randomUUID } from '../utils/uuid';

const V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('randomUUID', () => {
  afterEach(() => jest.restoreAllMocks());

  it('delegates to expo-crypto when it works', () => {
    jest.spyOn(Crypto, 'randomUUID').mockReturnValue('11111111-2222-4333-8444-555555555555');
    expect(randomUUID()).toBe('11111111-2222-4333-8444-555555555555');
  });

  it('falls back to a valid v4 UUID when expo-crypto throws (insecure origin)', () => {
    jest.spyOn(Crypto, 'randomUUID').mockImplementation(() => {
      throw new TypeError('getCrypto(...).randomUUID is not a function');
    });
    const id = randomUUID();
    expect(id).toMatch(V4_RE);
  });

  it('fallback produces unique values', () => {
    jest.spyOn(Crypto, 'randomUUID').mockImplementation(() => {
      throw new TypeError('getCrypto(...).randomUUID is not a function');
    });
    const seen = new Set(Array.from({ length: 50 }, () => randomUUID()));
    expect(seen.size).toBe(50);
  });
});
