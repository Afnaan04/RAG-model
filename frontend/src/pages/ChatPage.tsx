import React, { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Sparkles } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChatMessage } from "@/components/ChatMessage";
import { ChatInput } from "@/components/ChatInput";
import { useChatContext } from "@/contexts/ChatContext";

export function ChatPage(): React.JSX.Element {
  const { messages } = useChatContext();
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-background/80 backdrop-blur-xl shrink-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20 border border-primary/30">
          <Bot className="h-4 w-4 text-primary" />
        </div>
        <div>
          <h1 className="text-sm font-semibold">Enterprise RAG Assistant</h1>
          <p className="text-xs text-muted-foreground">
            Powered by Groq · Pinecone · HuggingFace
          </p>
        </div>
      </div>

      {/* Messages area */}
      <ScrollArea className="flex-1">
        <div className="px-6 py-6 space-y-6 max-w-4xl mx-auto">
          {messages.length === 0 ? (
            <EmptyState />
          ) : (
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} />
              ))}
            </AnimatePresence>
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      {/* Input */}
      <ChatInput />
    </div>
  );
}

function EmptyState(): React.JSX.Element {
  const suggestions = [
    "What are the key findings in the uploaded documents?",
    "Summarize the main topics covered in the files.",
    "What does the document say about [specific topic]?",
    "Compare information across the uploaded files.",
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-8"
    >
      {/* Icon */}
      <motion.div
        animate={{ rotate: [0, 5, -5, 0] }}
        transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
        className="relative"
      >
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary/20 border border-primary/30 shadow-lg shadow-primary/20">
          <Bot className="h-10 w-10 text-primary" />
        </div>
        <div className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary shadow-lg shadow-primary/40">
          <Sparkles className="h-3 w-3 text-primary-foreground" />
        </div>
      </motion.div>

      <div>
        <h2 className="text-2xl font-bold gradient-text">Ask Your Documents</h2>
        <p className="text-muted-foreground text-sm mt-2 max-w-md">
          Upload documents and start asking questions. I'll retrieve the most
          relevant context and generate accurate, cited answers.
        </p>
      </div>

      {/* Suggestion chips */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
        {suggestions.map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 * i }}
          >
            <SuggestionChip text={s} />
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

function SuggestionChip({ text }: { text: string }): React.JSX.Element {
  // Chips are display-only — user types own query in the input
  return (
    <div className="glass-card p-3 text-left text-sm text-muted-foreground hover:text-foreground hover:border-primary/30 cursor-default transition-colors">
      {text}
    </div>
  );
}
