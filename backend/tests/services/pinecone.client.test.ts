import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  extractErrorDetails,
  formatPineconeErrorMessage,
  isTransientPineconeError,
  withPineconeRetry,
} from '../../src/services/vectorstore/pinecone.client';

vi.mock('../../src/config/app.config', () => ({
  appConfig: {
    pinecone: {
      apiKey: 'test-key',
      index: 'rag',
      namespace: 'default',
      topK: 5,
      timeoutMs: 30000,
      maxRetries: 3,
    },
    embedding: { model: 'multilingual-e5-large', dimension: 1024, batchSize: 96 },
    logging: { level: 'silent', dir: './logs' },
    server: { isProduction: false, nodeEnv: 'test' },
  },
}));

vi.mock('../../src/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), http: vi.fn() },
}));

describe('pinecone.client helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('extracts nested cause chain details', () => {
    const root = Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' });
    const mid = Object.assign(new Error('fetch failed'), { cause: root });
    const top = Object.assign(new Error('Request failed to reach Pinecone'), {
      name: 'PineconeConnectionError',
      cause: mid,
    });

    const details = extractErrorDetails(top);
    expect(details.name).toBe('PineconeConnectionError');
    expect(details.code).toBe('ETIMEDOUT');
    expect(details.causes).toHaveLength(2);
    expect(details.causes[1]?.code).toBe('ETIMEDOUT');
  });

  it('classifies transient vs permanent Pinecone errors accurately', () => {
    const connErr = Object.assign(new Error('Request failed to reach Pinecone'), {
      name: 'PineconeConnectionError',
    });
    const authErr = Object.assign(new Error('Invalid key'), {
      name: 'PineconeAuthorizationError',
      status: 401,
    });
    const notFoundErr = Object.assign(new Error('Missing index'), {
      name: 'PineconeNotFoundError',
      status: 404,
    });
    const rateLimitErr = Object.assign(new Error('Too many requests'), {
      status: 429,
    });

    expect(isTransientPineconeError(connErr)).toBe(true);
    expect(isTransientPineconeError(rateLimitErr)).toBe(true);
    expect(isTransientPineconeError(authErr)).toBe(false);
    expect(isTransientPineconeError(notFoundErr)).toBe(false);
  });

  it('retries transient errors and succeeds without waiting indefinitely', async () => {
    let attempts = 0;
    const op = vi.fn(async () => {
      attempts += 1;
      if (attempts < 3) {
        const err = Object.assign(new Error('Request failed to reach Pinecone'), {
          name: 'PineconeConnectionError',
        });
        throw err;
      }
      return 'ok';
    });

    const result = await withPineconeRetry(op, 'test-op', 3, 10);
    expect(result).toBe('ok');
    expect(op).toHaveBeenCalledTimes(3);
  });

  it('does not retry permanent authorization errors', async () => {
    const authErr = Object.assign(new Error('Invalid API key'), {
      name: 'PineconeAuthorizationError',
      status: 401,
    });
    const op = vi.fn(async () => {
      throw authErr;
    });

    await expect(withPineconeRetry(op, 'test-auth', 3, 10)).rejects.toThrow('Invalid API key');
    expect(op).toHaveBeenCalledTimes(1);
  });

  it('formats actionable user-facing error messages', () => {
    const authErr = Object.assign(new Error('Unauthorized'), {
      name: 'PineconeAuthorizationError',
      status: 401,
    });
    const notFoundErr = Object.assign(new Error('Not found'), {
      name: 'PineconeNotFoundError',
      status: 404,
    });
    const connErr = Object.assign(new Error('Request failed to reach Pinecone'), {
      name: 'PineconeConnectionError',
      cause: Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }),
    });

    expect(formatPineconeErrorMessage(authErr, 'fallback', 'rag')).toContain('PINECONE_API_KEY');
    expect(formatPineconeErrorMessage(notFoundErr, 'fallback', 'rag')).toContain("index 'rag'");
    expect(formatPineconeErrorMessage(connErr, 'fallback', 'rag')).toContain('ECONNRESET');
  });
});
