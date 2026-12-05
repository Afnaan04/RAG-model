import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Search,
  Trash2,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Upload,
  Filter,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Database,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDocuments, useDeleteDocument } from "@/hooks/useDocuments";
import { useChatContext } from "@/contexts/ChatContext";
import { toast } from "@/hooks/useToast";
import {
  formatFileSize,
  formatDate,
  getFileExtension,
  cn,
} from "@/lib/utils";
import { Document } from "@/types";

type SortOption =
  | "date-desc"
  | "date-asc"
  | "name-asc"
  | "size-desc"
  | "chunks-desc";

export function DocumentsPage(): React.JSX.Element {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [namespaceFilter, setNamespaceFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("date-desc");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const {
    data: documents = [],
    isLoading,
    isError,
    refetch,
  } = useDocuments();
  const { mutateAsync: deleteDoc, isPending: isDeleting } = useDeleteDocument();
  const { startSessionWithDocuments } = useChatContext();

  const namespaces = useMemo(() => {
    const unique = Array.from(new Set(documents.map((d) => d.namespace)));
    return unique.sort();
  }, [documents]);

  const fileTypes = useMemo(() => {
    const unique = Array.from(
      new Set(documents.map((d) => getFileExtension(d.filename))),
    );
    return unique.sort();
  }, [documents]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = documents.filter((d) => {
      const matchesSearch =
        !q ||
        d.filename.toLowerCase().includes(q) ||
        d.namespace.toLowerCase().includes(q);
      const matchesType =
        typeFilter === "ALL" || getFileExtension(d.filename) === typeFilter;
      const matchesNs =
        namespaceFilter === "ALL" || d.namespace === namespaceFilter;
      return matchesSearch && matchesType && matchesNs;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "date-asc":
          return (
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        case "name-asc":
          return a.filename.localeCompare(b.filename);
        case "size-desc":
          return b.size - a.size;
        case "chunks-desc":
          return b.chunkCount - a.chunkCount;
        case "date-desc":
        default:
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
      }
    });
  }, [documents, search, typeFilter, namespaceFilter, sortBy]);

  const processedCount = useMemo(
    () => documents.filter((d) => d.chunkCount > 0).length,
    [documents],
  );
  const processingCount = 0;
  const failedCount = useMemo(
    () => documents.filter((d) => d.chunkCount === 0).length,
    [documents],
  );

  const handleDelete = async (doc: Document): Promise<void> => {
    setDeletingId(doc.id);
    setConfirmDeleteId(null);
    try {
      await deleteDoc(doc.id);
      toast({
        title: "Document removed",
        description: `${doc.filename} and its vectors were deleted.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      {/* Header */}
      <header className="px-5 sm:px-8 py-5 border-b border-border bg-secondary/50 shrink-0">
        <div className="max-w-6xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-card border border-rosegold/40">
                <FileText className="h-5 w-5 text-rosegold" />
              </div>
              <div>
                <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-rosegold">
                  KNOWLIX AI · REPOSITORY
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-foreground">
                  Your Knowledge Library
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Manage indexed files, vector chunks, and namespaces across
                  your enterprise store.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                className="gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5 text-rosegold" />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
              <Button
                size="sm"
                onClick={() => navigate("/upload")}
                className="gap-1.5"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload</span>
              </Button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <SummaryStat
              label="Total Uploaded"
              value={documents.length}
              icon={FileText}
              accent="text-rosegold-light"
            />
            <SummaryStat
              label="Successfully Processed"
              value={processedCount}
              icon={CheckCircle2}
              accent="text-emerald-300"
            />
            <SummaryStat
              label="Processing"
              value={processingCount}
              icon={Clock}
              accent="text-rosegold"
            />
            <SummaryStat
              label="Failed"
              value={failedCount}
              icon={XCircle}
              accent="text-red-300"
            />
          </div>

          {/* Search, Filter & Sort Controls */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-rosegold/80" />
              <Input
                placeholder="Search by document name or namespace…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 rounded-lg border border-input bg-secondary/80 px-2.5 h-10 text-xs">
                <Filter className="h-3.5 w-3.5 text-rosegold shrink-0" />
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  aria-label="Filter by file type"
                  className="bg-transparent text-foreground focus:outline-none pr-1"
                >
                  <option value="ALL" className="bg-card">
                    All Types
                  </option>
                  {fileTypes.map((ext) => (
                    <option key={ext} value={ext} className="bg-card">
                      {ext}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-input bg-secondary/80 px-2.5 h-10 text-xs">
                <Database className="h-3.5 w-3.5 text-rosegold shrink-0" />
                <select
                  value={namespaceFilter}
                  onChange={(e) => setNamespaceFilter(e.target.value)}
                  aria-label="Filter by namespace"
                  className="bg-transparent text-foreground focus:outline-none pr-1"
                >
                  <option value="ALL" className="bg-card">
                    All Namespaces
                  </option>
                  {namespaces.map((ns) => (
                    <option key={ns} value={ns} className="bg-card">
                      {ns}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-input bg-secondary/80 px-2.5 h-10 text-xs">
                <ArrowUpDown className="h-3.5 w-3.5 text-rosegold shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort documents"
                  className="bg-transparent text-foreground focus:outline-none pr-1"
                >
                  <option value="date-desc" className="bg-card">
                    Newest First
                  </option>
                  <option value="date-asc" className="bg-card">
                    Oldest First
                  </option>
                  <option value="name-asc" className="bg-card">
                    Name (A–Z)
                  </option>
                  <option value="size-desc" className="bg-card">
                    Size (Largest)
                  </option>
                  <option value="chunks-desc" className="bg-card">
                    Chunks (Most)
                  </option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Document List */}
      <ScrollArea className="flex-1">
        <div className="px-5 sm:px-8 py-6 max-w-6xl mx-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-44">
              <Loader2 className="h-6 w-6 animate-spin text-rosegold" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center h-44 gap-3 text-muted-foreground glass-card">
              <AlertCircle className="h-8 w-8 text-rosegold" />
              <p className="text-sm">Failed to load documents from server</p>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          ) : filteredAndSorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3 text-center glass-card px-6">
              <FileText className="h-10 w-10 text-rosegold/50" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  {documents.length === 0
                    ? "Your Knowledge Library is empty"
                    : "No documents match your active filters"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {documents.length === 0
                    ? "Upload PDF, DOCX, TXT, CSV, or Markdown files to begin."
                    : "Try clearing your search query or switching filters."}
                </p>
              </div>
              {documents.length === 0 && (
                <Button
                  size="sm"
                  onClick={() => navigate("/upload")}
                  className="mt-2 gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Documents
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              <AnimatePresence>
                {filteredAndSorted.map((doc, i) => {
                  const isExpanded = expandedId === doc.id;
                  const isConfirming = confirmDeleteId === doc.id;
                  const isRowDeleting = isDeleting && deletingId === doc.id;
                  const statusLabel =
                    doc.chunkCount > 0 ? "Indexed" : "Attention";

                  return (
                    <motion.div
                      key={doc.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ delay: Math.min(i * 0.03, 0.3) }}
                    >
                      <Card className="hover:border-rosegold/40 transition-colors">
                        <CardContent className="p-4">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                            {/* Icon & Primary Info */}
                            <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary border border-rosegold/25">
                                <FileText className="h-5 w-5 text-rosegold" />
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-sm truncate text-foreground">
                                    {doc.filename}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] font-mono"
                                  >
                                    {getFileExtension(doc.filename)}
                                  </Badge>
                                  <Badge
                                    variant={
                                      doc.chunkCount > 0
                                        ? "success"
                                        : "warning"
                                    }
                                    className="text-[10px]"
                                  >
                                    {statusLabel}
                                  </Badge>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-muted-foreground">
                                  <span>{formatFileSize(doc.size)}</span>
                                  <span>·</span>
                                  <span>{doc.chunkCount} chunks</span>
                                  <span>·</span>
                                  <span className="font-mono text-rosegold-light/90">
                                    {doc.namespace}
                                  </span>
                                  <span>·</span>
                                  <span>{formatDate(doc.createdAt)}</span>
                                </div>
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center justify-end gap-2 shrink-0">
                              {doc.chunkCount > 0 && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    startSessionWithDocuments([doc.id]);
                                    navigate("/");
                                  }}
                                  className="text-xs gap-1.5 border-rosegold/35 text-rosegold-light hover:bg-primary/15"
                                >
                                  <MessageSquare className="h-3.5 w-3.5 text-rosegold" />
                                  <span>Ask AI</span>
                                </Button>
                              )}

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setExpandedId(isExpanded ? null : doc.id)
                                }
                                className="text-xs gap-1"
                              >
                                <span>Details</span>
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </Button>

                              {isConfirming ? (
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => void handleDelete(doc)}
                                    disabled={isRowDeleting}
                                    className="text-xs h-8"
                                  >
                                    {isRowDeleting ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      "Confirm"
                                    )}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="text-xs h-8"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => setConfirmDeleteId(doc.id)}
                                  disabled={isRowDeleting}
                                  aria-label={`Delete ${doc.filename}`}
                                  className="text-muted-foreground hover:text-red-300 hover:bg-destructive/15"
                                >
                                  {isRowDeleting ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
                                </Button>
                              )}
                            </div>
                          </div>

                          {/* Expandable Metadata */}
                          {isExpanded && (
                            <div className="mt-3.5 pt-3.5 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                              <div className="rounded-lg bg-secondary/70 border border-border px-3 py-2">
                                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                  Document ID
                                </p>
                                <p className="font-mono text-foreground truncate mt-0.5">
                                  {doc.id}
                                </p>
                              </div>
                              <div className="rounded-lg bg-secondary/70 border border-border px-3 py-2">
                                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                  MIME Type
                                </p>
                                <p className="font-mono text-foreground truncate mt-0.5">
                                  {doc.mimeType}
                                </p>
                              </div>
                              <div className="rounded-lg bg-secondary/70 border border-border px-3 py-2">
                                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                  Last Updated
                                </p>
                                <p className="text-foreground truncate mt-0.5">
                                  {formatDate(doc.updatedAt)}
                                </p>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function SummaryStat({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}): React.JSX.Element {
  return (
    <div className="rounded-xl border border-border bg-card/85 px-4 py-3 flex items-center justify-between gap-3">
      <div>
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="text-xl font-bold text-foreground mt-0.5">{value}</p>
      </div>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary border border-border">
        <Icon className={cn("h-4 w-4", accent)} />
      </div>
    </div>
  );
}
