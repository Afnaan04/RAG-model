import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { ChatMessage, SourceCitation, Timings } from "../types";
import { generateSessionId } from "../lib/utils";

interface ChatContextValue {
  messages: ChatMessage[];
  sessionId: string;
  isLoading: boolean;
  isStreaming: boolean;
  currentNamespace: string;
  selectedDocumentIds: string[];
  draftInput: string;
  addMessage: (message: ChatMessage) => void;
  updateLastMessage: (
    content: string,
    sources?: SourceCitation[],
    timings?: Timings,
    stillStreaming?: boolean,
  ) => void;
  setLoading: (loading: boolean) => void;
  setStreaming: (streaming: boolean) => void;
  clearChat: () => void;
  newSession: () => void;
  startSessionWithDocuments: (documentIds: string[]) => void;
  loadSession: (
    sessionId: string,
    messages: ChatMessage[],
    documentIds?: string[],
  ) => void;
  setNamespace: (ns: string) => void;
  setSelectedDocumentIds: (ids: string[]) => void;
  toggleDocumentId: (id: string) => void;
  setDraftInput: (draft: string) => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({
  children,
}: {
  children: ReactNode;
}): React.JSX.Element {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState(generateSessionId);
  const [isLoading, setLoading] = useState(false);
  const [isStreaming, setStreaming] = useState(false);
  const [currentNamespace, setNamespace] = useState("default");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [draftInput, setDraftInput] = useState("");

  const addMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  const updateLastMessage = useCallback(
    (
      content: string,
      sources?: SourceCitation[],
      timings?: Timings,
      stillStreaming = false,
    ) => {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (!last || last.role !== "assistant") return prev;
        return [
          ...prev.slice(0, -1),
          {
            ...last,
            content,
            sources: sources ?? last.sources,
            timings: timings ?? last.timings,
            isStreaming: stillStreaming,
          },
        ];
      });
    },
    [],
  );

  const clearChat = useCallback(() => {
    setMessages([]);
  }, []);

  const newSession = useCallback(() => {
    setMessages([]);
    setSelectedDocumentIds([]);
    setSessionId(generateSessionId());
  }, []);

  const startSessionWithDocuments = useCallback((documentIds: string[]) => {
    setMessages([]);
    setSelectedDocumentIds([...new Set(documentIds)]);
    setSessionId(generateSessionId());
  }, []);

  const loadSession = useCallback(
    (
      targetSessionId: string,
      loadedMessages: ChatMessage[],
      documentIds: string[] = [],
    ) => {
      setSessionId(targetSessionId);
      setMessages(loadedMessages);
      setSelectedDocumentIds(documentIds);
    },
    [],
  );

  const toggleDocumentId = useCallback((id: string) => {
    setSelectedDocumentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  return (
    <ChatContext.Provider
      value={{
        messages,
        sessionId,
        isLoading,
        isStreaming,
        currentNamespace,
        selectedDocumentIds,
        draftInput,
        addMessage,
        updateLastMessage,
        setLoading,
        setStreaming,
        clearChat,
        newSession,
        startSessionWithDocuments,
        loadSession,
        setNamespace,
        setSelectedDocumentIds,
        toggleDocumentId,
        setDraftInput,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChatContext(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChatContext must be used inside ChatProvider");
  return ctx;
}
