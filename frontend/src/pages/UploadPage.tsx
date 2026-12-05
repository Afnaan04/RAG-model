import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  ArrowRight,
  CheckCircle2,
  FileText,
  Sparkles,
  Database,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { UploadZone } from "@/components/UploadZone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSettings } from "@/hooks/useSettings";
import { useDocuments } from "@/hooks/useDocuments";
import { formatFileSize, formatRelativeTime, getFileExtension } from "@/lib/utils";

export function UploadPage(): React.JSX.Element {
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const { data: documents = [] } = useDocuments();
  const [targetNamespace, setTargetNamespace] = useState(
    settings?.namespace ?? "default",
  );

  useEffect(() => {
    if (settings?.namespace) {
      setTargetNamespace(settings.namespace);
    }
  }, [settings?.namespace]);

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      {/* Header */}
      <header className="px-5 sm:px-8 py-5 border-b border-border bg-secondary/50 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-4 max-w-5xl mx-auto">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-card border border-rosegold/40">
              <Upload className="h-5 w-5 text-rosegold" />
            </div>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-rosegold">
                KNOWLIX AI · INGESTION
              </p>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">
                Build Your Knowledge Library
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Upload your documents and let Knowlix AI transform them into
                searchable intelligence.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/documents")}
            className="gap-2"
          >
            View Library <ArrowRight className="h-3.5 w-3.5 text-rosegold" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <ScrollArea className="flex-1">
        <div className="px-5 sm:px-8 py-6 sm:py-8 max-w-5xl mx-auto space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          >
            {/* Left / Primary Upload Column */}
            <div className="lg:col-span-2 space-y-5">
              {/* Target Namespace Selector */}
              <div className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Database className="h-4 w-4 text-rosegold shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Target Namespace
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Isolate uploaded embeddings within a dedicated Pinecone
                      namespace
                    </p>
                  </div>
                </div>
                <Input
                  value={targetNamespace}
                  onChange={(e) => setTargetNamespace(e.target.value)}
                  placeholder="default"
                  className="sm:w-44 font-mono text-xs"
                  aria-label="Target namespace"
                />
              </div>

              <UploadZone namespace={targetNamespace.trim() || "default"} />
            </div>

            {/* Right / Guidance & Recent Uploads */}
            <div className="space-y-5">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-rosegold" />
                    Ingestion Best Practices
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3 text-xs sm:text-sm text-muted-foreground">
                    {[
                      "Use clean, structured documents for optimal semantic chunking.",
                      "PDFs with selectable text yield significantly higher citation accuracy.",
                      "Group related briefs or manuals under the same namespace.",
                      "Fine-tune chunk size and overlap anytime in Settings.",
                    ].map((tip, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-rosegold shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center justify-between">
                    <span>Recently Indexed</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {documents.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {documents.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-2">
                      No documents indexed yet. Upload files on the left to
                      populate your library.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {documents.slice(0, 5).map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-secondary/75 border border-border px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-3.5 w-3.5 text-rosegold shrink-0" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {doc.filename}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {formatFileSize(doc.size)} · {doc.chunkCount}{" "}
                                chunks · {formatRelativeTime(doc.createdAt)}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono shrink-0"
                          >
                            {getFileExtension(doc.filename)}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </motion.div>
        </div>
      </ScrollArea>
    </div>
  );
}
