import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  Search,
  Trash2,
  RefreshCw,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDocuments, useDeleteDocument } from "@/hooks/useDocuments";
import { toast } from "@/hooks/useToast";
import {
  formatFileSize,
  formatDate,
  mimeTypeToIcon,
  getFileExtension,
} from "@/lib/utils";

export function DocumentsPage(): React.JSX.Element {
  const [search, setSearch] = useState("");
  const { data: documents = [], isLoading, isError, refetch } = useDocuments();
  const { mutateAsync: deleteDoc, isPending: isDeleting } = useDeleteDocument();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = documents.filter((d) =>
    d.filename.toLowerCase().includes(search.toLowerCase()),
  );

  const handleDelete = async (id: string, filename: string): Promise<void> => {
    if (
      !confirm(
        `Delete "${filename}"? This will remove all its vectors from Pinecone.`,
      )
    )
      return;
    setDeletingId(id);
    try {
      await deleteDoc(id);
      toast({
        title: "Document deleted",
        description: filename,
        variant: "default",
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
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-8 py-6 border-b border-border shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 border border-primary/30">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Documents</h1>
              <p className="text-sm text-muted-foreground">
                {documents.length} document{documents.length !== 1 ? "s" : ""}{" "}
                indexed
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {/* Search */}
        <div className="relative mt-4 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documents…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="px-8 py-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center h-40 gap-3 text-muted-foreground">
              <AlertCircle className="h-8 w-8" />
              <p>Failed to load documents</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                Retry
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <FileText className="h-10 w-10 opacity-30" />
              <p className="text-sm">
                {search
                  ? "No documents match your search"
                  : "No documents uploaded yet"}
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              <AnimatePresence>
                {filtered.map((doc, i) => (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: i * 0.04 }}
                  >
                    <Card className="hover:border-primary/20 transition-colors">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                          {/* Icon */}
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted border border-border text-xl">
                            {mimeTypeToIcon(doc.mimeType)}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm truncate">
                                {doc.filename}
                              </span>
                              <Badge
                                variant="outline"
                                className="text-[10px] shrink-0"
                              >
                                {getFileExtension(doc.filename)}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                              <span>{formatFileSize(doc.size)}</span>
                              <span>·</span>
                              <span>{doc.chunkCount} chunks</span>
                              <span>·</span>
                              <span>{doc.namespace}</span>
                              <span>·</span>
                              <span>{formatDate(doc.createdAt)}</span>
                            </div>
                          </div>

                          {/* Actions */}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              void handleDelete(doc.id, doc.filename)
                            }
                            disabled={isDeleting && deletingId === doc.id}
                            className="text-muted-foreground hover:text-destructive shrink-0"
                          >
                            {isDeleting && deletingId === doc.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
