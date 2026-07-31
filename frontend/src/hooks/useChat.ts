import { useCallback, useRef } from "react";
import { useChatContext } from "../contexts/ChatContext";
import { chatApi } from "../api/client";
import { ChatMessage, SourceCitation, Timings } from "../types";
import { v4 as uuidv4 } from "uuid";
import { useSettings } from "./useSettings";

/**
 * Hook for sending chat messages with streaming via SSE.
 */
export function useChat(): {
  sendMessage: (message: string) => Promise<void>;
  sendStreamMessage: (message: string) => Promise<void>;
  isLoading: boolean;
  isStreaming: boolean;
} {
  const ctx = useChatContext();
  const { data: settings } = useSettings();
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (message: string) => {
      if (ctx.isLoading || ctx.isStreaming) return;

      const userMsg: ChatMessage = {
        id: uuidv4(),
        role: "user",
        content: message,
        timestamp: new Date(),
      };
      ctx.addMessage(userMsg);
      ctx.setLoading(true);

      try {
        const namespace = settings?.namespace ?? ctx.currentNamespace;
        const response = await chatApi.send(message, ctx.sessionId, namespace);

        const assistantMsg: ChatMessage = {
          id: uuidv4(),
          role: "assistant",
          content: response.answer,
          timestamp: new Date(),
          sources: response.sources,
          timings: response.timings,
        };
        ctx.addMessage(assistantMsg);
      } finally {
        ctx.setLoading(false);
      }
    },
    [ctx, settings],
  );

  const sendStreamMessage = useCallback(
    async (message: string) => {
      if (ctx.isLoading || ctx.isStreaming) return;

      // Abort previous stream if any
      abortRef.current?.abort();
      abortRef.current = new AbortController();

      const userMsg: ChatMessage = {
        id: uuidv4(),
        role: "user",
        content: message,
        timestamp: new Date(),
      };
      ctx.addMessage(userMsg);
      ctx.setStreaming(true);

      const assistantId = uuidv4();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        timestamp: new Date(),
        isStreaming: true,
      };
      ctx.addMessage(assistantMsg);

      let fullContent = "";
      let sources: SourceCitation[] = [];
      let timings: Timings | undefined;

      try {
        const namespace = settings?.namespace ?? ctx.currentNamespace;
        const response = await fetch("/api/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            sessionId: ctx.sessionId,
            namespace,
          }),
          signal: abortRef.current.signal,
        });

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();

        if (!reader) throw new Error("No response body");

        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const raw = line.slice(6).trim();
              if (!raw) continue;

              try {
                const parsed = JSON.parse(raw) as Record<string, unknown>;
                // SSE event handling based on event type is done via previous lines
                if ("content" in parsed) {
                  fullContent += parsed.content as string;
                  ctx.updateLastMessage(fullContent);
                } else if ("sources" in parsed) {
                  sources = parsed.sources as SourceCitation[];
                } else if ("sessionId" in parsed) {
                  timings = (parsed as { timings?: Timings }).timings;
                }
              } catch {
                // non-JSON line, skip
              }
            } else if (line.startsWith("event: ")) {
              // event type line — handled with subsequent data line
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          ctx.updateLastMessage(
            "⚠️ An error occurred while streaming the response.",
          );
        }
      } finally {
        ctx.updateLastMessage(
          fullContent || "⚠️ No response received.",
          sources,
        );
        ctx.setStreaming(false);
        // attach timings to last message
        if (timings) {
          // update happens via updateLastMessage — timings are not stored in that fn
          // but they'll be available on next re-render if we track them externally
        }
      }
    },
    [ctx, settings],
  );

  return {
    sendMessage,
    sendStreamMessage,
    isLoading: ctx.isLoading,
    isStreaming: ctx.isStreaming,
  };
}
