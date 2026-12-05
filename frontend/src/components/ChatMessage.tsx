import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Copy,
  Check,
  User,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Clock,
  FileText,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BrandMark } from "@/components/BrandLogo";
import { ChatMessage as ChatMessageType, SourceCitation } from "@/types";
import {
  cn,
  formatRelativeTime,
  scoreToColor,
  scoreToLabel,
  copyToClipboard,
} from "@/lib/utils";

interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(true);

  const isUser = message.role === "user";

  const handleCopy = async (): Promise<void> => {
    await copyToClipboard(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={cn(
        "flex gap-3 sm:gap-4 group",
        isUser ? "flex-row-reverse" : "flex-row",
      )}
    >
      {/* Avatar */}
      {isUser ? (
        <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl border border-rosegold/40 bg-primary/25 text-rosegold-light">
          <User className="h-4 w-4" />
        </div>
      ) : (
        <BrandMark size={34} className="mt-0.5" />
      )}

      {/* Bubble & Metadata */}
      <div
        className={cn(
          "flex flex-col max-w-[88%] sm:max-w-[82%] min-w-0",
          isUser ? "items-end" : "items-start",
        )}
      >
        <div
          className={cn(
            "relative px-4 py-3.5 text-sm leading-relaxed break-words",
            isUser ? "message-user" : "message-assistant",
          )}
        >
          {message.isStreaming && message.content === "" ? (
            <div className="flex items-center gap-2.5 py-1">
              <div className="flex gap-1.5 items-center">
                <div className="typing-dot" />
                <div className="typing-dot" />
                <div className="typing-dot" />
              </div>
              <span className="text-xs text-muted-foreground">
                Retrieving context & generating answer…
              </span>
            </div>
          ) : isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <div className="prose-rag">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  code({ node: _node, className, children, ...props }: any) {
                    const match = /language-(\w+)/.exec(className ?? "");
                    const isBlock = match !== null;
                    return isBlock ? (
                      <CodeBlock language={match[1]}>
                        {String(children).replace(/\n$/, "")}
                      </CodeBlock>
                    ) : (
                      <code
                        className={cn(
                          "bg-secondary border border-border/80 px-1.5 py-0.5 rounded text-xs font-mono text-rosegold-light",
                          className,
                        )}
                        {...props}
                      >
                        {children}
                      </code>
                    );
                  },
                  table({ children }) {
                    return (
                      <div className="overflow-x-auto my-3 rounded-lg border border-border">
                        <table className="min-w-full divide-y divide-border">
                          {children}
                        </table>
                      </div>
                    );
                  },
                  a({ href, children }) {
                    return (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-rosegold hover:text-rosegold-light hover:underline"
                      >
                        {children}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    );
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}

          {/* Streaming cursor */}
          {message.isStreaming && message.content.length > 0 && (
            <span className="inline-block w-0.5 h-4 bg-rosegold ml-1 align-middle animate-pulse-soft" />
          )}
        </div>

        {/* Footer: timestamp + copy + latency */}
        <div
          className={cn(
            "flex items-center gap-2 mt-1.5 text-[11px] text-muted-foreground",
            isUser ? "flex-row-reverse" : "flex-row",
          )}
        >
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3 text-rosegold/70" />
            {formatRelativeTime(message.timestamp)}
          </span>

          {!isUser && !message.isStreaming && message.content && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => void handleCopy()}
                  aria-label="Copy response"
                  className="h-6 w-6 text-muted-foreground hover:text-rosegold-light"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-300" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copy response</TooltipContent>
            </Tooltip>
          )}

          {message.timings && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-secondary border border-border text-muted-foreground">
              {(message.timings.total / 1000).toFixed(2)}s
            </span>
          )}
        </div>

        {/* Source Citations */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="mt-2.5 w-full">
            <button
              type="button"
              onClick={() => setSourcesOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 text-xs text-rosegold hover:text-rosegold-light transition-colors py-1"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="font-medium">
                {message.sources.length} Referenced Source
                {message.sources.length !== 1 ? "s" : ""}
              </span>
              {sourcesOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            <AnimatePresence>
              {sourcesOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-hidden"
                >
                  {message.sources.map((source, i) => (
                    <SourceChip
                      key={`${source.documentId}-${source.chunkIndex}-${i}`}
                      source={source}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function CodeBlock({
  language,
  children,
}: {
  language: string;
  children: string;
}): React.JSX.Element {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (): Promise<void> => {
    await copyToClipboard(children);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-border bg-sidebar">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border bg-secondary/80 text-[11px] text-muted-foreground">
        <span className="font-mono uppercase tracking-wider text-rosegold">
          {language}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-300" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        style={oneDark}
        language={language}
        PreTag="div"
        customStyle={{
          margin: 0,
          background: "#1A0E14",
          fontSize: "0.78rem",
          padding: "0.9rem 1rem",
        }}
      >
        {children}
      </SyntaxHighlighter>
    </div>
  );
}

function SourceChip({ source }: { source: SourceCitation }): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => setExpanded((e) => !e)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setExpanded((prev) => !prev);
        }
      }}
      className="burgundy-panel p-2.5 text-xs cursor-pointer hover:border-rosegold/45 transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-card border border-border">
            <FileText className="h-3.5 w-3.5 text-rosegold" />
          </div>
          <div className="min-w-0">
            <span className="font-medium truncate block text-foreground">
              {source.filename}
            </span>
            <span className="text-[10px] text-muted-foreground font-mono block truncate">
              doc:{source.documentId.slice(0, 8)} · chunk #{source.chunkIndex + 1}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] text-muted-foreground font-mono">
            p.{source.page}
          </span>
          <Badge
            variant="outline"
            className={cn("text-[10px] px-1.5 py-0", scoreToColor(source.score))}
          >
            {scoreToLabel(source.score)} {(source.score * 100).toFixed(0)}%
          </Badge>
        </div>
      </div>

      <AnimatePresence>
        {expanded && source.text && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-2 text-muted-foreground border-t border-border pt-2 overflow-hidden line-clamp-4 leading-relaxed"
          >
            {source.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
