import { describe, it, expect } from 'vitest';
import {
  generateId,
  formatBytes,
  sanitizeForLog,
  truncate,
  isValidUuid,
  uniqueBy,
  chunkArray,
  elapsed,
} from '../../src/utils/helpers';

describe('helpers', () => {
  describe('generateId', () => {
    it('returns a valid UUID v4', () => {
      const id = generateId();
      expect(isValidUuid(id)).toBe(true);
    });

    it('generates unique IDs', () => {
      const ids = new Set(Array.from({ length: 100 }, () => generateId()));
      expect(ids.size).toBe(100);
    });
  });

  describe('formatBytes', () => {
    it('formats 0 bytes', () => expect(formatBytes(0)).toBe('0 Bytes'));
    it('formats KB', () => expect(formatBytes(1024)).toBe('1 KB'));
    it('formats MB', () => expect(formatBytes(1024 * 1024)).toBe('1 MB'));
    it('formats GB', () => expect(formatBytes(1024 * 1024 * 1024)).toBe('1 GB'));
  });

  describe('truncate', () => {
    it('truncates long string', () => {
      expect(truncate('Hello World', 8)).toBe('Hello...');
    });
    it('does not truncate short string', () => {
      expect(truncate('Hello', 10)).toBe('Hello');
    });
  });

  describe('sanitizeForLog', () => {
    it('trims to maxLength', () => {
      const input = 'a'.repeat(300);
      expect(sanitizeForLog(input).length).toBe(200);
    });
    it('replaces newlines with spaces', () => {
      expect(sanitizeForLog('line1\nline2')).toBe('line1 line2');
    });
  });

  describe('uniqueBy', () => {
    it('removes duplicates by key', () => {
      const items = [{ id: 1 }, { id: 2 }, { id: 1 }];
      expect(uniqueBy(items, (i) => i.id)).toHaveLength(2);
    });
  });

  describe('chunkArray', () => {
    it('chunks array into batches', () => {
      const arr = [1, 2, 3, 4, 5];
      expect(chunkArray(arr, 2)).toEqual([[1, 2], [3, 4], [5]]);
    });
    it('handles empty array', () => {
      expect(chunkArray([], 3)).toEqual([]);
    });
  });

  describe('elapsed', () => {
    it('returns positive elapsed time', async () => {
      const start = Date.now() - 100;
      expect(elapsed(start)).toBeGreaterThanOrEqual(100);
    });
  });
});
