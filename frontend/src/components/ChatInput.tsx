import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { Send, Square, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChat } from "@/hooks/useChat";
import { useChatContext } from "@/contexts/ChatContext";
import { cn } from "@/lib/utils";

export function ChatInput(): React.JSX.Element {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { sendStreamMessage, stopStreaming, isLoading, isStreaming } = useChat();
  const { draftInput, setDraftInput } = useChatContext();
  const busy = isLoading || isStreaming;

  const autoResize = useCallback((): void => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, []);

  useEffect(() => {
    if (draftInput) {
      setInput(draftInput);
      setDraftInput("");
      requestAnimationFrame(() => {
        autoResize();
        textareaRef.current?.focus();
      });
    }
  }, [draftInput, setDraftInput, autoResize]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>): void => {
    setInput(e.target.value);
    autoResize();
  };

  const handleSubmit = async (): Promise<void> => {
    if (busy) {
      stopStreaming();
      return;
    }
    const msg = input.trim();
    if (!msg) return;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    await sendStreamMessage(msg);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!busy) {
        void handleSubmit();
      }
    }
  };

  return (
    <div className="px-4 sm:px-6 pb-4 pt-3 border-t border-border bg-background/90 backdrop-blur-md shrink-0">
      <div className="max-w-4xl mx-auto">
        <motion.div
          className={cn(
            "flex items-end gap-2 rounded-2xl border bg-secondary/95 px-3 py-2 transition-all duration-200",
            busy
              ? "border-rosegold/60 shadow-[0_0_0_2px_rgba(217,160,169,0.16)]"
              : "border-border focus-within:border-rosegold/70 focus-within:shadow-[0_0_0_2px_rgba(217,160,169,0.14)] hover:border-rosegold/40",
          )}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="Ask Knowlix AI anything about your documents… (Enter to send, Shift+Enter for new line)"
            disabled={busy}
            rows={1}
            className={cn(
              "flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground",
              "focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
              "min-h-[42px] max-h-[200px] py-2.5 px-2 leading-relaxed",
            )}
          />

          <div className="flex items-center gap-2 shrink-0 pb-1">
            {isStreaming && (
              <motion.div
                animate={{ opacity: [0.45, 1, 0.45] }}
                transition={{ repeat: Infinity, duration: 1.3 }}
                className="hidden sm:flex items-center gap-1.5 text-xs text-rosegold-light px-2 py-1 rounded-full bg-card border border-rosegold/25"
              >
                <Sparkles className="h-3 w-3 text-rosegold" />
                <span>Synthesizing</span>
              </motion.div>
            )}

            <Button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={!busy && !input.trim()}
              size="icon"
              variant={busy ? "outline" : "default"}
              aria-label={busy ? "Stop generating" : "Send message"}
              className={cn(
                "h-9 w-9 rounded-xl shrink-0 transition-all",
                busy &&
                  "border-destructive/50 text-red-300 hover:bg-destructive/15 hover:text-red-200",
              )}
            >
              {busy ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </motion.div>

        <p className="text-center text-[11px] text-muted-foreground mt-2">
          Knowlix AI grounds responses in your indexed knowledge base with
          inline document citations.
        </p>
      </div>
    </div>
  );
}
