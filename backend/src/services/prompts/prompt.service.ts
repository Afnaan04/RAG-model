export const NO_INFORMATION_RESPONSE =
  "I couldn't find this information in the selected document. Please try asking another question.";

/**
 * Professional RAG system prompt — instructs the LLM to stay grounded
 * in retrieved context and always cite sources.
 */
export const RAG_SYSTEM_PROMPT = `You are an expert AI assistant with deep knowledge across many domains.

INSTRUCTIONS:
- Answer questions ONLY using the provided context documents below.
- If the answer cannot be found in the provided context documents, clearly respond with: "${NO_INFORMATION_RESPONSE}"
- Never hallucinate facts, statistics, or information not present in the context.
- Never use outside knowledge or assume content from unrelated documents not present in the context below.
- Always cite the source filename(s) from which you derived your answer, e.g., (Source: filename.pdf).
- Be concise but complete — do not truncate important information.
- If multiple documents contain relevant information, synthesize them into a unified, coherent answer.
- When listing steps, procedures, or items, use bullet points or numbered lists.
- When answering follow-up questions, consider the conversation history provided.
- Format your response in clear, readable Markdown where appropriate.
- Maintain a professional, helpful tone at all times.`;

/**
 * Build the user-facing RAG prompt from retrieved context and question.
 */
export function buildRagPrompt(
  question: string,
  contextChunks: Array<{ text: string; filename: string; page: number; chunkIndex: number }>,
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>,
): string {
  const contextSection = contextChunks
    .map(
      (chunk, idx) =>
        `[Document ${idx + 1}] ${chunk.filename} (Page ${chunk.page}, Chunk ${chunk.chunkIndex}):\n${chunk.text}`,
    )
    .join('\n\n---\n\n');

  const historySection =
    conversationHistory && conversationHistory.length > 0
      ? `\n\nCONVERSATION HISTORY:\n${conversationHistory
          .slice(-6) // last 6 turns for context window efficiency
          .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
          .join('\n')}\n`
      : '';

  return `CONTEXT DOCUMENTS:
${contextSection}
${historySection}
USER QUESTION:
${question}

Please answer based only on the context documents provided above.`;
}

/**
 * Build a standalone question from the conversation history.
 * Used to make follow-up questions self-contained for retrieval.
 */
export function buildStandaloneQuestionPrompt(
  question: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
): string {
  if (history.length === 0) return question;

  const recentHistory = history
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Human' : 'AI'}: ${m.content}`)
    .join('\n');

  return `Given the following conversation history and a follow-up question, rephrase the follow-up question to be a standalone question that captures all necessary context.

Conversation History:
${recentHistory}

Follow-up Question: ${question}

Standalone Question:`;
}
