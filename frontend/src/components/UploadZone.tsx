import React, { useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  FileText,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useUploadDocuments } from "@/hooks/useDocuments";
import { useChatContext } from "@/contexts/ChatContext";
import { toast } from "@/hooks/useToast";
import { cn, formatFileSize, getFileExtension } from "@/lib/utils";

interface FileItem {
  file: File;
  id: string;
  progress: number;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
  retryable?: boolean;
}

interface UploadZoneProps {
  namespace?: string;
  onSuccess?: () => void;
}

const ALLOWED_TYPES = [".pdf", ".docx", ".txt", ".csv", ".md", ".markdown"];
const MAX_SIZE_MB = 20;

export function UploadZone({
  namespace = "default",
  onSuccess,
}: UploadZoneProps): React.JSX.Element {
  const [isDragging, setDragging] = useState(false);
  const [files, setFiles] = useState<FileItem[]>([]);
  const { mutateAsync: upload, isPending } = useUploadDocuments();
  const { startSessionWithDocuments } = useChatContext();

  const validateFile = (file: File): string | null => {
    const ext = `.${file.name.split(".").pop()?.toLowerCase()}`;
    if (!ALLOWED_TYPES.includes(ext)) return `Unsupported type: ${ext}`;
    if (file.size > MAX_SIZE_MB * 1024 * 1024)
      return `File too large (max ${MAX_SIZE_MB}MB)`;
    return null;
  };

  const addFiles = useCallback((incoming: FileList | File[]): void => {
    const newItems: FileItem[] = Array.from(incoming).map((file, idx) => {
      const error = validateFile(file);
      return {
        file,
        id: `${file.name}-${Date.now()}-${idx}`,
        progress: 0,
        status: error ? "error" : "pending",
        error: error ?? undefined,
        retryable: !error,
      };
    });
    setFiles((prev) => [...prev, ...newItems]);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>): void => {
      e.preventDefault();
      setDragging(false);
      addFiles(e.dataTransfer.files);
    },
    [addFiles],
  );

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>): void => {
    if (e.target.files) addFiles(e.target.files);
    e.target.value = "";
  };

  const removeFile = (id: string): void => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const clearCompleted = (): void => {
    setFiles((prev) => prev.filter((f) => f.status !== "done"));
  };

  const uploadItems = async (targetItems: FileItem[]): Promise<void> => {
    if (targetItems.length === 0) return;
    const targetIds = new Set(targetItems.map((item) => item.id));

    setFiles((prev) =>
      prev.map((f) =>
        targetIds.has(f.id)
          ? { ...f, status: "uploading", progress: 5, error: undefined }
          : f,
      ),
    );

    try {
      const result = await upload({
        files: targetItems.map((f) => f.file),
        namespace,
        onProgress: (p) => {
          setFiles((prev) =>
            prev.map((f) =>
              targetIds.has(f.id) && f.status === "uploading"
                ? { ...f, progress: p }
                : f,
            ),
          );
        },
      });

      setFiles((prev) =>
        prev.map((f) =>
          targetIds.has(f.id) && f.status === "uploading"
            ? { ...f, status: "done", progress: 100, error: undefined }
            : f,
        ),
      );

      if (result.documents && result.documents.length > 0) {
        startSessionWithDocuments(result.documents.map((d) => d.id));
      }

      toast({
        title: "Documents indexed successfully",
        description: `${targetItems.length} file(s) processed (${result.totalChunks} chunks created).`,
        variant: "success",
      });
      onSuccess?.();
    } catch (error) {
      const errMessage = (error as Error).message || "Upload failed";
      setFiles((prev) =>
        prev.map((f) =>
          targetIds.has(f.id) && f.status === "uploading"
            ? {
              ...f,
              status: "error",
              progress: 0,
              error: errMessage,
              retryable: true,
            }
            : f,
        ),
      );
      toast({
        title: "Upload failed",
        description: errMessage,
        variant: "destructive",
      });
    }
  };

  const handleUpload = async (): Promise<void> => {
    const pendingFiles = files.filter((f) => f.status === "pending");
    await uploadItems(pendingFiles);
  };

  const handleRetryFile = async (item: FileItem): Promise<void> => {
    if (isPending || !item.retryable) return;
    await uploadItems([item]);
  };

  const handleRetryAllFailed = async (): Promise<void> => {
    const retryableFiles = files.filter(
      (f) => f.status === "error" && f.retryable,
    );
    await uploadItems(retryableFiles);
  };

  const pendingCount = files.filter((f) => f.status === "pending").length;
  const doneCount = files.filter((f) => f.status === "done").length;
  const retryableFailedCount = files.filter(
    (f) => f.status === "error" && f.retryable,
  ).length;

  return (
    <div className="space-y-5">
      {/* Drop Zone */}
      <motion.div
        onDragEnter={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => document.getElementById("file-input")?.click()}
        className={cn(
          "relative rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center cursor-pointer transition-all duration-200",
          isDragging
            ? "border-rosegold bg-primary/10 shadow-[0_0_0_3px_rgba(217,160,169,0.15)]"
            : "border-border bg-card/60 hover:border-rosegold/55 hover:bg-card/85",
        )}
      >
        <input
          id="file-input"
          type="file"
          multiple
          className="hidden"
          accept={ALLOWED_TYPES.join(",")}
          onChange={handleFileInput}
        />

        <motion.div
          animate={{ scale: isDragging ? 1.06 : 1, y: isDragging ? -3 : 0 }}
          transition={{ type: "spring", stiffness: 280, damping: 20 }}
          className="flex flex-col items-center gap-4"
        >
          <div
            className={cn(
              "flex h-16 w-16 items-center justify-center rounded-2xl border transition-colors",
              isDragging
                ? "bg-primary/25 border-rosegold text-rosegold-light"
                : "bg-secondary border-rosegold/35 text-rosegold",
            )}
          >
            <Upload className="h-7 w-7" />
          </div>

          <div>
            <p className="font-semibold text-base text-foreground">
              {isDragging
                ? "Release files to add to Knowlix AI"
                : "Drag & drop documents here, or click to browse"}
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1.5">
              Maximum {MAX_SIZE_MB} MB per file · Up to 10 files per batch
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {["PDF", "DOCX", "TXT", "CSV", "MD"].map((ext) => (
              <Badge key={ext} variant="secondary" className="text-[11px] font-mono">
                .{ext.toLowerCase()}
              </Badge>
            ))}
          </div>
        </motion.div>
      </motion.div>

      {/* Queue & Upload List */}
      <AnimatePresence>
        {files.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-3"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
              <span>
                {files.length} file{files.length !== 1 ? "s" : ""} selected
              </span>
              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={clearCompleted}
                  className="text-rosegold hover:text-rosegold-light transition-colors"
                >
                  Clear completed
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {files.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  className="glass-card p-3.5 flex items-center gap-3.5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary border border-border">
                    <FileText className="h-4 w-4 text-rosegold" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium truncate text-foreground">
                        {item.file.name}
                      </span>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {getFileExtension(item.file.name)}
                      </Badge>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {formatFileSize(item.file.size)}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>

                    {item.status === "uploading" && (
                      <div className="mt-2 space-y-1">
                        <Progress value={item.progress} className="h-1.5" />
                        <p className="text-[11px] text-muted-foreground">
                          {item.progress < 100
                            ? `Uploading file (${item.progress}%)…`
                            : "Extracting text, generating embeddings & indexing in Pinecone…"}
                        </p>
                      </div>
                    )}

                    {item.error && (
                      <p className="text-xs text-red-300 mt-1">{item.error}</p>
                    )}
                  </div>

                  {item.status !== "uploading" && (
                    <div className="flex items-center gap-1 shrink-0">
                      {item.status === "error" && item.retryable && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending}
                          onClick={() => void handleRetryFile(item)}
                          aria-label={`Retry ${item.file.name}`}
                          title="Retry upload"
                          className="text-rosegold hover:text-rosegold-light"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => removeFile(item.id)}
                        aria-label={`Remove ${item.file.name}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>

            {pendingCount > 0 && (
              <Button
                onClick={() => void handleUpload()}
                disabled={isPending}
                size="lg"
                className="w-full rounded-xl"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing & Indexing Documents…
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Upload & Index {pendingCount} File
                    {pendingCount !== 1 ? "s" : ""}
                  </>
                )}
              </Button>
            )}

            {pendingCount === 0 && retryableFailedCount > 0 && (
              <Button
                onClick={() => void handleRetryAllFailed()}
                disabled={isPending}
                size="lg"
                variant="outline"
                className="w-full rounded-xl border-rosegold/40 text-rosegold-light hover:bg-primary/15"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Retrying Indexing…
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    Retry {retryableFailedCount} Failed File
                    {retryableFailedCount !== 1 ? "s" : ""}
                  </>
                )}
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: FileItem["status"];
}): React.JSX.Element {
  const map: Record<FileItem["status"], React.JSX.Element> = {
    pending: (
      <Badge variant="secondary" className="text-[10px]">
        <Clock className="h-2.5 w-2.5 mr-1 text-rosegold" /> Ready
      </Badge>
    ),
    uploading: (
      <Badge variant="info" className="text-[10px]">
        <Loader2 className="h-2.5 w-2.5 animate-spin mr-1" /> Processing
      </Badge>
    ),
    done: (
      <Badge variant="success" className="text-[10px]">
        <CheckCircle2 className="h-2.5 w-2.5 mr-1" /> Indexed
      </Badge>
    ),
    error: (
      <Badge variant="destructive" className="text-[10px]">
        <AlertCircle className="h-2.5 w-2.5 mr-1" /> Failed
      </Badge>
    ),
  };
  return map[status];
}
