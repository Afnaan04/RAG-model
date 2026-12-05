import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RetrieverService } from '../../src/services/retriever/retriever.service';
import { ChatService } from '../../src/services/chat.service';
import { NO_INFORMATION_RESPONSE } from '../../src/services/prompts/prompt.service';
import { memoryService } from '../../src/services/chat/memory.service';

vi.mock('../../src/config/app.config', () => ({
  appConfig: {
    retrieval: { topK: 5 },
    pinecone: { namespace: 'default' },
    logging: { level: 'silent', dir: './logs' },
    server: { isProduction: false, nodeEnv: 'test' },
  },
}));

vi.mock('../../src/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), http: vi.fn() },
}));

describe('RetrieverService & ChatService document isolation', () => {
  const mockEmbedText = vi.fn(async () => new Array(1024).fill(0.1));
  const mockSimilaritySearch = vi.fn();
  const mockGenerate = vi.fn();
  const mockStreamGenerate = vi.fn();

  let retriever: RetrieverService;
  let chatService: ChatService;

  beforeEach(() => {
    vi.clearAllMocks();
    retriever = new RetrieverService(
      { embedText: mockEmbedText, embedBatch: vi.fn() } as never,
      { similaritySearch: mockSimilaritySearch } as never,
    );
    chatService = new ChatService(
      retriever,
      { generate: mockGenerate, streamGenerate: mockStreamGenerate } as never,
    );
  });

  it('passes $eq documentId filter for single selected document', async () => {
    mockSimilaritySearch.mockResolvedValue([
      {
        id: 'doc-a_0',
        score: 0.92,
        metadata: {
          documentId: 'doc-a',
          filename: 'Internship_Diary.docx',
          text: 'Worked on API optimization.',
          pageNumber: 1,
          chunkIndex: 0,
        },
      },
      // Simulate unexpected leak from vector store to test defense-in-depth post-filter
      {
        id: 'doc-b_0',
        score: 0.88,
        metadata: {
          documentId: 'doc-b',
          filename: 'Malware_Report.pdf',
          text: 'Banking trojan chapter.',
          pageNumber: 3,
          chunkIndex: 2,
        },
      },
    ]);

    const chunks = await retriever.retrieve('internship summary', 'default', 5, ['doc-a']);
    expect(mockSimilaritySearch).toHaveBeenCalledWith(
      expect.any(Array),
      5,
      'default',
      { documentId: { $eq: 'doc-a' } },
    );
    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.documentId).toBe('doc-a');
    expect(chunks[0]?.filename).toBe('Internship_Diary.docx');
  });

  it('passes $in documentId filter for multiple selected documents', async () => {
    mockSimilaritySearch.mockResolvedValue([]);
    await retriever.retrieve('compare', 'default', 5, ['doc-a', 'doc-b']);

    expect(mockSimilaritySearch).toHaveBeenCalledWith(
      expect.any(Array),
      5,
      'default',
      { documentId: { $in: ['doc-a', 'doc-b'] } },
    );
  });

  it('returns NO_INFORMATION_RESPONSE without calling LLM when no chunks match selected document', async () => {
    mockSimilaritySearch.mockResolvedValue([]);
    const sessionId = 'test-empty-session-' + Date.now();

    const response = await chatService.chat({
      message: 'Unrelated question',
      sessionId,
      namespace: 'default',
      documentIds: ['doc-a'],
    });

    expect(response.answer).toBe(NO_INFORMATION_RESPONSE);
    expect(response.sources).toEqual([]);
    expect(mockGenerate).not.toHaveBeenCalled();
    memoryService.deleteSession(sessionId);
  });

  it('isolates conversation history when switching documents in the same session', async () => {
    const sessionId = 'test-switch-session-' + Date.now();

    mockSimilaritySearch.mockResolvedValueOnce([
      {
        id: 'doc-a_0',
        score: 0.91,
        metadata: {
          documentId: 'doc-a',
          filename: 'Internship_Diary.docx',
          text: 'Built REST endpoints during week 1.',
          pageNumber: 1,
          chunkIndex: 0,
        },
      },
    ]);
    mockGenerate.mockResolvedValueOnce('You built REST endpoints (Source: Internship_Diary.docx).');

    await chatService.chat({
      message: 'Summarize my internship activities.',
      sessionId,
      namespace: 'default',
      documentIds: ['doc-a'],
    });

    mockSimilaritySearch.mockResolvedValueOnce([
      {
        id: 'doc-b_0',
        score: 0.9,
        metadata: {
          documentId: 'doc-b',
          filename: 'Other_Doc.pdf',
          text: 'Quarterly revenue increased 20%.',
          pageNumber: 2,
          chunkIndex: 0,
        },
      },
    ]);
    mockGenerate.mockResolvedValueOnce('Revenue increased 20% (Source: Other_Doc.pdf).');

    await chatService.chat({
      message: 'What does this document say?',
      sessionId,
      namespace: 'default',
      documentIds: ['doc-b'],
    });

    // Only 2 LLM calls (no standalone question call bleeding doc-a history into doc-b!)
    expect(mockGenerate).toHaveBeenCalledTimes(2);
    const secondPrompt = mockGenerate.mock.calls[1]?.[0] as string;
    expect(secondPrompt).not.toContain('Summarize my internship activities');
    expect(secondPrompt).not.toContain('REST endpoints');
    memoryService.deleteSession(sessionId);
  });
});
