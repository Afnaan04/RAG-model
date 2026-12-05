import https from 'https';
import axios, { AxiosHeaders } from 'axios';
import { Pinecone } from '@pinecone-database/pinecone';
import { appConfig } from '../../config/app.config';
import logger from '../../logger';
import { sleep } from '../../utils/helpers';

export interface ErrorCauseInfo {
  name?: string;
  message?: string;
  code?: string;
  status?: number;
  url?: string;
}

const PERMANENT_ERROR_NAMES = new Set([
  'PineconeAuthorizationError',
  'PineconeBadRequestError',
  'PineconeNotFoundError',
  'PineconeConflictError',
  'PineconeConfigurationError',
  'PineconeArgumentError',
  'PineconeNotImplementedError',
]);

const RETRYABLE_ERROR_NAMES = new Set([
  'PineconeConnectionError',
  'PineconeUnavailableError',
  'PineconeInternalServerError',
  'PineconeMaxRetriesExceededError',
  'AbortError',
  'TimeoutError',
]);

const RETRYABLE_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ECONNABORTED',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'ENOTFOUND',
  'EPIPE',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
]);

let sharedClient: Pinecone | null = null;

/**
 * Create a fetch-compatible adapter backed by Axios + Node https.Agent.
 * Avoids Node undici's rigid 10s connectTimeout and stale keep-alive socket resets.
 */
function createTimeoutFetch(timeoutMs: number): typeof fetch {
  const httpsAgent = new https.Agent({
    keepAlive: false,
    timeout: timeoutMs,
  });

  return async (
    input: Parameters<typeof fetch>[0],
    init?: Parameters<typeof fetch>[1],
  ): Promise<Response> => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    const headers: Record<string, string> = {};
    if (init?.headers) {
      if (init.headers instanceof Headers) {
        init.headers.forEach((value, key) => {
          headers[key] = value;
        });
      } else if (Array.isArray(init.headers)) {
        for (const [key, value] of init.headers) {
          headers[key] = value;
        }
      } else {
        Object.assign(headers, init.headers);
      }
    }

    const res = await axios.request<ArrayBuffer>({
      url,
      method: init?.method ?? 'GET',
      headers,
      data: init?.body,
      timeout: timeoutMs,
      signal: init?.signal ?? undefined,
      httpsAgent,
      responseType: 'arraybuffer',
      validateStatus: () => true,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });

    const responseHeaders = new Headers();
    if (res.headers instanceof AxiosHeaders || typeof res.headers === 'object') {
      for (const [key, val] of Object.entries(res.headers)) {
        if (Array.isArray(val)) {
          val.forEach((item) => responseHeaders.append(key, String(item)));
        } else if (val !== undefined) {
          responseHeaders.set(key, String(val));
        }
      }
    }

    // 204/304 responses cannot carry a body in the Web Response constructor
    const nullBodyStatus = res.status === 204 || res.status === 205 || res.status === 304;
    return new Response(nullBodyStatus ? null : res.data, {
      status: res.status,
      statusText: res.statusText,
      headers: responseHeaders,
    });
  };
}

/**
 * Return the shared Pinecone SDK client configured with timeouts and retries.
 */
export function getPineconeClient(): Pinecone {
  if (!sharedClient) {
    if (!appConfig.pinecone.apiKey) {
      throw new Error('PINECONE_API_KEY is missing in environment configuration');
    }

    sharedClient = new Pinecone({
      apiKey: appConfig.pinecone.apiKey,
      fetchApi: createTimeoutFetch(appConfig.pinecone.timeoutMs),
      maxRetries: appConfig.pinecone.maxRetries,
    });
  }
  return sharedClient;
}

/**
 * Reset the cached Pinecone client (primarily for tests).
 */
export function resetPineconeClient(): void {
  sharedClient = null;
}

/**
 * Walk an error and its `.cause` chain so Winston logs preserve network/HTTP details.
 */
export function extractErrorDetails(error: unknown): {
  name: string;
  message: string;
  status?: number;
  code?: string;
  causes: ErrorCauseInfo[];
} {
  const errObj = error as {
    name?: string;
    message?: string;
    status?: number;
    code?: string;
    cause?: unknown;
  };

  const causes: ErrorCauseInfo[] = [];
  let current: unknown = errObj?.cause;
  let depth = 0;

  while (current && typeof current === 'object' && depth < 5) {
    const c = current as {
      name?: string;
      message?: string;
      code?: string;
      status?: number;
      url?: string;
      cause?: unknown;
    };
    causes.push({
      name: c.name,
      message: c.message,
      code: c.code,
      status: c.status,
      url: c.url,
    });
    current = c.cause;
    depth += 1;
  }

  return {
    name: errObj?.name || 'Error',
    message: errObj?.message || (typeof error === 'string' ? error : 'Unknown Pinecone error'),
    status: errObj?.status,
    code: errObj?.code ?? causes.find((c) => c.code)?.code,
    causes,
  };
}

/**
 * Determine whether a Pinecone error represents a transient network/server failure.
 * Permanent errors (401 auth, 400 bad request, 404 not found, 409 conflict) return false.
 */
export function isTransientPineconeError(error: unknown): boolean {
  const details = extractErrorDetails(error);

  if (PERMANENT_ERROR_NAMES.has(details.name)) {
    return false;
  }

  if (details.status !== undefined) {
    if (details.status === 429 || details.status >= 500) {
      return true;
    }
    if (details.status >= 400 && details.status < 500) {
      return false;
    }
  }

  if (RETRYABLE_ERROR_NAMES.has(details.name)) {
    return true;
  }

  if (details.code && RETRYABLE_NETWORK_CODES.has(details.code)) {
    return true;
  }

  const combinedMessages = [
    details.message,
    ...details.causes.map((c) => `${c.name ?? ''} ${c.message ?? ''} ${c.code ?? ''}`),
  ]
    .join(' ')
    .toLowerCase();

  return (
    combinedMessages.includes('fetch failed') ||
    combinedMessages.includes('timed out') ||
    combinedMessages.includes('timeout') ||
    combinedMessages.includes('econnreset') ||
    combinedMessages.includes('socket hang up') ||
    combinedMessages.includes('request failed to reach pinecone')
  );
}

/**
 * Format a concise, actionable error message for backend logs and frontend display.
 */
export function formatPineconeErrorMessage(
  error: unknown,
  fallbackMessage: string,
  indexName?: string,
): string {
  const details = extractErrorDetails(error);

  if (details.name === 'PineconeAuthorizationError' || details.status === 401) {
    return 'Pinecone authentication failed. Verify PINECONE_API_KEY in backend/.env.';
  }

  if (details.name === 'PineconeNotFoundError' || details.status === 404) {
    return indexName
      ? `Pinecone index '${indexName}' was not found. Verify PINECONE_INDEX in backend/.env.`
      : 'Requested Pinecone resource was not found.';
  }

  if (details.name === 'PineconeConnectionError') {
    const rootCause = details.causes.find((c) => c.code || c.message);
    const causeHint = rootCause?.code
      ? ` (${rootCause.code}${rootCause.message ? `: ${rootCause.message}` : ''})`
      : rootCause?.message
        ? ` (${rootCause.message})`
        : '';
    return `Unable to reach Pinecone API${causeHint}. Check internet connectivity, DNS/proxy settings, and try again.`;
  }

  return details.message || fallbackMessage;
}

/**
 * Execute an async Pinecone call with exponential backoff and jitter on transient failures.
 */
export async function withPineconeRetry<T>(
  operation: () => Promise<T>,
  operationName: string,
  maxAttempts = 3,
  baseDelayMs = 600,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const transient = isTransientPineconeError(error);
      const details = extractErrorDetails(error);

      if (!transient || attempt === maxAttempts) {
        logger.error(`${operationName} failed (attempt ${attempt}/${maxAttempts})`, details);
        throw error;
      }

      const jitter = Math.floor(Math.random() * 250);
      const delayMs = Math.min(baseDelayMs * Math.pow(2, attempt - 1) + jitter, 10_000);
      logger.warn(
        `${operationName} transient error (attempt ${attempt}/${maxAttempts}), retrying in ${delayMs}ms`,
        details,
      );
      await sleep(delayMs);
    }
  }

  throw lastError;
}
