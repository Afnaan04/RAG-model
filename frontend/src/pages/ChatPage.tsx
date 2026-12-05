import React, { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  ArrowUpRight,
  FileSearch,
  Layers,
  GitCompare,
  ListChecks,
  Upload,
  Plus,
  Database,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/BrandLogo";
import { ChatMessage } from "@/components/ChatMessage";
import { ChatInput } from "@/components/ChatInput";
import { useChatContext } from "@/contexts/ChatContext";
import { useSettings } from "@/hooks/useSettings";
import { useDocuments } from "@/hooks/useDocuments";

const SUGGESTION_CARDS = [
  {
    prompt: "What are the key findings in my documents?",
    category: "Key Insights",
    icon: ListChecks,
  },
  {
    prompt: "Summarize my uploaded documents.",
    category: "Executive Summary",
    icon: Layers,
  },
  {
    prompt: "Find information about a specific topic.",
    category: "Targeted Search",
    icon: FileSearch,
  },
  {
    prompt: "Compare information across multiple documents.",
    category: "Cross-Document Analysis",
    icon: GitCompare,
  },
];

export function ChatPage(): React.JSX.Element {
  const { messages, setDraftInput, newSession, currentNamespace } =
    useChatContext();
  const { data: settings } = useSettings();
  const { data: documents = [] } = useDocuments();
  const navigate = useNavigate();
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeNamespace = settings?.namespace ?? currentNamespace;
  const activeModel = settings?.model ?? "openai/gpt-oss-120b";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col h-full min-w-0 bg-background">
      {/* Application Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-border bg-secondary/60 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark size={34} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-[0.1em] uppercase gradient-text">
                KNOWLIX AI
              </h1>
              <Badge variant="info" className="hidden sm:inline-flex text-[10px]">
                Enterprise RAG
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              Your Documents. Your Knowledge. One Intelligent AI.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden lg:flex items-center gap-2 rounded-lg border border-border bg-card/70 px-3 py-1.5 text-xs text-muted-foreground">
            <Database className="h-3.5 w-3.5 text-rosegold" />
            <span>
              {documents.length} doc{documents.length !== 1 ? "s" : ""}
            </span>
            <span className="text-border">•</span>
            <span className="font-mono text-[11px] text-rosegold-light">
              {activeNamespace}
            </span>
            <span className="text-border">•</span>
            <span className="font-mono text-[11px] truncate max-w-[150px]">
              {activeModel}
            </span>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/upload")}
            className="gap-1.5 text-xs"
          >
            <Upload className="h-3.5 w-3.5 text-rosegold" />
            <span className="hidden sm:inline">Upload</span>
          </Button>

          {messages.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={newSession}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5 text-rosegold" />
              <span>New Chat</span>
            </Button>
          )}
        </div>
      </header>

      {/* Messages / Welcome Area */}
      <ScrollArea className="flex-1">
        <div className="px-4 sm:px-6 py-6 sm:py-8 space-y-6 max-w-4xl mx-auto">
          {messages.length === 0 ? (
            <WelcomeState onSelectPrompt={(prompt) => setDraftInput(prompt)} />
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

function WelcomeState({
  onSelectPrompt,
}: {
  onSelectPrompt: (prompt: string) => void;
}): React.JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center justify-center min-h-[62vh] text-center py-4"
    >
      {/* Emblem & Brand Pill */}
      <div className="relative mb-5">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-rosegold/40 bg-gradient-to-br from-card to-secondary glow-rosegold">
          <BrandMark size={52} className="border-0 bg-transparent shadow-none" />
        </div>
        <div className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#BE667C] to-[#E8BBC3] text-[#140B10] shadow-md">
          <Sparkles className="h-3.5 w-3.5" />
        </div>
      </div>

      {/* Official Brand Title & Tagline */}
      <p className="text-xs sm:text-sm font-bold tracking-[0.22em] uppercase gradient-text">
        KNOWLIX AI
      </p>
      <p className="text-xs sm:text-sm text-rosegold-light/90 font-medium mt-1">
        “Your Documents. Your Knowledge. One Intelligent AI.”
      </p>

      {/* Main Heading & Description */}
      <h2 className="mt-5 text-2xl sm:text-4xl font-bold tracking-tight text-foreground max-w-xl">
        Your Knowledge, Intelligently Connected.
      </h2>
      <p className="mt-3 text-sm sm:text-base text-muted-foreground max-w-lg leading-relaxed">
        Upload your documents, ask questions, and discover valuable insights
        with your intelligent AI-powered knowledge assistant.
      </p>

      {/* Suggestion Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full max-w-2xl mt-8">
        {SUGGESTION_CARDS.map(({ prompt, category, icon: Icon }, i) => (
          <motion.button
            key={prompt}
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.07 * i, duration: 0.25 }}
            onClick={() => onSelectPrompt(prompt)}
            className="group text-left rounded-xl border border-border bg-card/85 hover:bg-card hover:border-rosegold/50 p-4 transition-all duration-200 shadow-sm hover:shadow-[0_10px_28px_-14px_rgba(190,102,124,0.45)]"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rosegold">
                <Icon className="h-3.5 w-3.5" />
                {category}
              </span>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-rosegold-light group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
            </div>
            <p className="text-sm font-medium text-foreground/95 group-hover:text-foreground leading-snug">
              {prompt}
            </p>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}
