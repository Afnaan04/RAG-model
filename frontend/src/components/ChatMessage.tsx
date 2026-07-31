import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Copy,
  Check,
  Bot,
  User,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ChatMessage as ChatMessageType, SourceCitation } from "@/types";
import {
  cn,
  formatRelativeTime,
  scoreToColor,
  scoreToLabel,
  copyToClipboard,
  mimeTypeToIcon,
} from "@/lib/utils";

interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);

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
        "flex gap-3 group",
        isUser ? "flex-row-reverse" : "flex-row",
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
          isUser
            ? "bg-primary/20 border-primary/40 text-primary"
            : "bg-muted border-border text-muted-foreground",
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      {/* Bubble */}
      <div
        className={cn(
          "flex flex-col max-w-[80%]",
          isUser ? "items-end" : "items-start",
        )}
      >
        <div
          className={cn(
            "relative px-4 py-3 text-sm leading-relaxed",
            isUser ? "message-user" : "message-assistant",
          )}
        >
          {message.isStreaming && message.content === "" ? (
            <div className="flex gap-1 items-center py-1">
              <div className="typing-dot" />
              <div className="typing-dot" />
              <div className="typing-dot" />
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
                      <SyntaxHighlighter
                        style={oneDark}
                        language={match[1]}
                        PreTag="div"
                        className="rounded-lg text-xs"
                        {...props}
                      >
                        {String(children).replace(/\n$/, "")}
                      </SyntaxHighlighter>
                    ) : (
                      <code
                        className={cn(
                          "bg-muted px-1 py-0.5 rounded text-xs font-mono",
                          className,
                        )}
                        {...props}
                      >
                        {children}
                      </code>
                    );
                  },
                  a({ href, children }) {
                    return (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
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
            <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-pulse-soft" />
          )}
        </div>

        {/* Footer: timestamp + actions */}
        <div
          className={cn(
            "flex items-center gap-2 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity",
            isUser ? "flex-row-reverse" : "flex-row",
          )}
        >
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Clock className="h-3 w-3" />
            {formatRelativeTime(message.timestamp)}
          </span>

          {!isUser && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" onClick={handleCopy}>
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copy response</TooltipContent>
            </Tooltip>
          )}

          {message.timings && (
            <span className="text-[10px] text-muted-foreground">
              {message.timings.total}ms
            </span>
          )}
        </div>

        {/* Sources */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="mt-2 w-full">
            <button
              onClick={() => setSourcesOpen((o) => !o)}
              className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <span className="font-medium">
                {message.sources.length} source
                {message.sources.length !== 1 ? "s" : ""}
              </span>
              {sourcesOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>

            <AnimatePresence>
              {sourcesOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mt-2 space-y-1.5 overflow-hidden"
                >
                  {message.sources.map((source, i) => (
                    <SourceChip key={i} source={source} />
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

function SourceChip({ source }: { source: SourceCitation }): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, x: -5 }}
      animate={{ opacity: 1, x: 0 }}
      className="glass-card p-2.5 text-xs cursor-pointer hover:border-primary/30 transition-colors"
      onClick={() => setExpanded((e) => !e)}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base shrink-0">{mimeTypeToIcon("")}</span>
          <span className="font-medium truncate text-foreground">
            {source.filename}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-muted-foreground">p.{source.page}</span>
          <Badge
            variant="outline"
            className={cn("text-[10px]", scoreToColor(source.score))}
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
            className="mt-2 text-muted-foreground border-t border-border pt-2 overflow-hidden line-clamp-4"
          >
            {source.text}
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
