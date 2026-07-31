import React, { useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  File,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useUploadDocuments } from "@/hooks/useDocuments";
import { toast } from "@/hooks/useToast";
import { cn, formatFileSize } from "@/lib/utils";

interface FileItem {
  file: File;
  id: string;
  progress: number;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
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

  const validateFile = (file: File): string | null => {
    const ext = `.${file.name.split(".").pop()?.toLowerCase()}`;
    if (!ALLOWED_TYPES.includes(ext)) return `Unsupported type: ${ext}`;
    if (file.size > MAX_SIZE_MB * 1024 * 1024)
      return `File too large (max ${MAX_SIZE_MB}MB)`;
    return null;
  };

  const addFiles = useCallback((incoming: FileList | File[]): void => {
    const newItems: FileItem[] = Array.from(incoming).map((file) => ({
      file,
      id: `${file.name}-${Date.now()}`,
      progress: 0,
      status: validateFile(file) ? "error" : "pending",
      error: validateFile(file) ?? undefined,
    }));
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

  const handleUpload = async (): Promise<void> => {
    const pendingFiles = files.filter((f) => f.status === "pending");
    if (pendingFiles.length === 0) return;

    setFiles((prev) =>
      prev.map((f) =>
        f.status === "pending" ? { ...f, status: "uploading" } : f,
      ),
    );

    try {
      await upload({
        files: pendingFiles.map((f) => f.file),
        namespace,
        onProgress: (p) => {
          setFiles((prev) =>
            prev.map((f) =>
              f.status === "uploading" ? { ...f, progress: p } : f,
            ),
          );
        },
      });

      setFiles((prev) =>
        prev.map((f) =>
          f.status === "uploading"
            ? { ...f, status: "done", progress: 100 }
            : f,
        ),
      );

      toast({
        title: "✅ Upload successful",
        description: `${pendingFiles.length} file(s) processed`,
        variant: "success",
      });
      onSuccess?.();
    } catch (error) {
      setFiles((prev) =>
        prev.map((f) =>
          f.status === "uploading"
            ? { ...f, status: "error", error: (error as Error).message }
            : f,
        ),
      );
      toast({
        title: "Upload failed",
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  };

  const pendingCount = files.filter((f) => f.status === "pending").length;

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <motion.div
        onDragEnter={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        animate={{
          borderColor: isDragging ? "hsl(252 87% 67%)" : "hsl(222 47% 20%)",
          backgroundColor: isDragging
            ? "hsl(252 87% 67% / 0.05)"
            : "transparent",
        }}
        className="relative rounded-xl border-2 border-dashed p-10 text-center cursor-pointer transition-colors"
        onClick={() => document.getElementById("file-input")?.click()}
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
          animate={{ scale: isDragging ? 1.1 : 1, y: isDragging ? -4 : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="flex flex-col items-center gap-3"
        >
          <div
            className={cn(
              "flex h-14 w-14 items-center justify-center rounded-2xl border transition-colors",
              isDragging
                ? "bg-primary/20 border-primary/50"
                : "bg-muted border-border",
            )}
          >
            <Upload
              className={cn(
                "h-6 w-6",
                isDragging ? "text-primary" : "text-muted-foreground",
              )}
            />
          </div>

          <div>
            <p className="font-semibold text-sm">
              {isDragging
                ? "Drop files here"
                : "Drag & drop files or click to browse"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {ALLOWED_TYPES.join(", ")} · Max {MAX_SIZE_MB}MB each
            </p>
          </div>
        </motion.div>
      </motion.div>

      {/* File list */}
      <AnimatePresence>
        {files.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-2"
          >
            {files.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="glass-card p-3 flex items-center gap-3"
              >
                {/* Icon */}
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-lg">
                  <File className="h-4 w-4 text-muted-foreground" />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {item.file.name}
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {formatFileSize(item.file.size)}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  {item.status === "uploading" && (
                    <Progress value={item.progress} className="mt-1.5 h-1" />
                  )}
                  {item.error && (
                    <p className="text-xs text-destructive mt-0.5">
                      {item.error}
                    </p>
                  )}
                </div>

                {/* Remove */}
                {item.status !== "uploading" && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeFile(item.id)}
                    className="shrink-0"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </motion.div>
            ))}

            {/* Upload button */}
            {pendingCount > 0 && (
              <Button
                onClick={() => void handleUpload()}
                disabled={isPending}
                className="w-full"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing…
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Upload {pendingCount} file{pendingCount !== 1 ? "s" : ""}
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
}): React.JSX.Element | null {
  const map = {
    pending: null,
    uploading: (
      <Badge variant="info" className="text-[10px]">
        <Loader2 className="h-2.5 w-2.5 animate-spin mr-1" /> Uploading
      </Badge>
    ),
    done: (
      <Badge variant="success" className="text-[10px]">
        <CheckCircle2 className="h-2.5 w-2.5 mr-1" /> Done
      </Badge>
    ),
    error: (
      <Badge variant="destructive" className="text-[10px]">
        <AlertCircle className="h-2.5 w-2.5 mr-1" /> Error
      </Badge>
    ),
  };
  return map[status];
}
