import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ChunkService } from '../../src/services/chunkers/chunk.service';

// Mock app config to avoid env validation in tests
vi.mock('../../src/config/app.config', () => ({
  appConfig: {
    chunker: { chunkSize: 500, chunkOverlap: 50 },
    logging: { level: 'silent', dir: './logs' },
    server: { isProduction: false, nodeEnv: 'test' },
  },
}));

vi.mock('../../src/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), http: vi.fn() },
}));

describe('ChunkService', () => {
  let chunkService: ChunkService;

  beforeEach(() => {
    chunkService = new ChunkService(500, 50);
  });

  it('returns empty array for empty input', async () => {
    const result = await chunkService.splitText('');
    expect(result).toEqual([]);
  });

  it('splits text into chunks with correct indices', async () => {
    const longText = 'word '.repeat(200);
    const chunks = await chunkService.splitText(longText);
    expect(chunks.length).toBeGreaterThan(1);
    chunks.forEach((chunk, i) => {
      expect(chunk.index).toBe(i);
      expect(chunk.text.length).toBeGreaterThan(0);
    });
  });

  it('returns a single chunk for short text', async () => {
    const text = 'Short text that fits in one chunk.';
    const chunks = await chunkService.splitText(text);
    expect(chunks.length).toBe(1);
    expect(chunks[0]?.text).toContain('Short text');
  });

  it('cleans null bytes from text', async () => {
    const text = 'Hello\0World';
    const chunks = await chunkService.splitText(text);
    expect(chunks[0]?.text).not.toContain('\0');
  });

  it('normalizes excessive newlines', async () => {
    const text = 'Line 1\n\n\n\n\nLine 2';
    const chunks = await chunkService.splitText(text);
    expect(chunks[0]?.text).not.toMatch(/\n{3,}/);
  });
});
