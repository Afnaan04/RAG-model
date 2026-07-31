import React, { useState, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Send, Square, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChat } from "@/hooks/useChat";
import { cn } from "@/lib/utils";

export function ChatInput(): React.JSX.Element {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { sendStreamMessage, isLoading, isStreaming } = useChat();
  const busy = isLoading || isStreaming;

  const autoResize = useCallback((): void => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>): void => {
    setInput(e.target.value);
    autoResize();
  };

  const handleSubmit = async (): Promise<void> => {
    const msg = input.trim();
    if (!msg || busy) return;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    await sendStreamMessage(msg);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <div className="p-4 border-t border-border bg-background/80 backdrop-blur-xl">
      <motion.div
        className={cn(
          "flex items-end gap-2 rounded-xl border bg-card p-2 transition-all duration-200",
          busy
            ? "border-primary/50 shadow-lg shadow-primary/10"
            : "border-border hover:border-muted-foreground/40",
        )}
        animate={busy ? { boxShadow: "0 0 0 2px hsl(252 87% 67% / 0.15)" } : {}}
      >
        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything about your documents… (Enter to send, Shift+Enter for new line)"
          disabled={busy}
          rows={1}
          className={cn(
            "flex-1 resize-none bg-transparent text-sm placeholder:text-muted-foreground",
            "focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
            "min-h-[40px] max-h-[200px] py-2 px-2",
          )}
        />

        {/* Controls */}
        <div className="flex items-center gap-1.5 shrink-0 pb-1">
          {/* Stream indicator */}
          {isStreaming && (
            <motion.div
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ repeat: Infinity, duration: 1.2 }}
              className="flex items-center gap-1 text-xs text-primary mr-1"
            >
              <Zap className="h-3 w-3" />
              <span>Streaming</span>
            </motion.div>
          )}

          {/* Send / Stop button */}
          <Button
            onClick={() => void handleSubmit()}
            disabled={busy || !input.trim()}
            size="icon"
            variant={busy ? "ghost" : "default"}
            className={cn(
              "h-9 w-9 rounded-lg shrink-0 transition-all",
              busy &&
                "text-destructive hover:text-destructive hover:bg-destructive/10",
            )}
          >
            {busy ? (
              <Square className="h-4 w-4" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </motion.div>

      <p className="text-center text-[10px] text-muted-foreground mt-2">
        Answers are grounded in your uploaded documents. Always verify important
        information.
      </p>
    </div>
  );
}
