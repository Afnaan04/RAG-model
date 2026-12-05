import { useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
  stopStreaming: () => void;
  isLoading: boolean;
  isStreaming: boolean;
} {
  const ctx = useChatContext();
  const queryClient = useQueryClient();
  const { data: settings } = useSettings();
  const abortRef = useRef<AbortController | null>(null);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
  }, []);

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
        const documentIds =
          ctx.selectedDocumentIds.length > 0 ? ctx.selectedDocumentIds : undefined;
        const response = await chatApi.send(
          message,
          ctx.sessionId,
          namespace,
          documentIds,
        );

        const assistantMsg: ChatMessage = {
          id: uuidv4(),
          role: "assistant",
          content: response.answer,
          timestamp: new Date(),
          sources: response.sources,
          timings: response.timings,
        };
        ctx.addMessage(assistantMsg);
        void queryClient.invalidateQueries({ queryKey: ["sessions"] });
      } finally {
        ctx.setLoading(false);
      }
    },
    [ctx, settings, queryClient],
  );

  const sendStreamMessage = useCallback(
    async (message: string) => {
      if (ctx.isLoading || ctx.isStreaming) return;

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
      let streamError: string | null = null;

      try {
        const namespace = settings?.namespace ?? ctx.currentNamespace;
        const documentIds =
          ctx.selectedDocumentIds.length > 0 ? ctx.selectedDocumentIds : undefined;
        const response = await fetch("/api/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            sessionId: ctx.sessionId,
            namespace,
            ...(documentIds ? { documentIds } : {}),
          }),
          signal: abortRef.current.signal,
        });

        if (!response.ok) {
          throw new Error(`Request failed (${response.status})`);
        }

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();

        if (!reader) throw new Error("No response body");

        let buffer = "";
        let currentEvent = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEvent = line.slice(7).trim();
            } else if (line.startsWith("data: ")) {
              const raw = line.slice(6).trim();
              if (!raw) continue;

              try {
                const parsed = JSON.parse(raw) as Record<string, unknown>;
                if (currentEvent === "error" || "message" in parsed) {
                  if (typeof parsed.message === "string" && !("content" in parsed)) {
                    streamError = parsed.message;
                  }
                }
                if ("content" in parsed) {
                  fullContent += parsed.content as string;
                  ctx.updateLastMessage(fullContent, undefined, undefined, true);
                } else if ("sources" in parsed) {
                  sources = parsed.sources as SourceCitation[];
                } else if ("sessionId" in parsed) {
                  timings = (parsed as { timings?: Timings }).timings;
                }
              } catch {
                // non-JSON line, skip
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          streamError =
            err instanceof Error
              ? err.message
              : "An error occurred while streaming the response.";
        }
      } finally {
        const finalContent =
          fullContent ||
          (streamError
            ? `Unable to generate a response: ${streamError}`
            : "Generation stopped.");
        ctx.updateLastMessage(finalContent, sources, timings, false);
        ctx.setStreaming(false);
        void queryClient.invalidateQueries({ queryKey: ["sessions"] });
      }
    },
    [ctx, settings, queryClient],
  );

  return {
    sendMessage,
    sendStreamMessage,
    stopStreaming,
    isLoading: ctx.isLoading,
    isStreaming: ctx.isStreaming,
  };
}
