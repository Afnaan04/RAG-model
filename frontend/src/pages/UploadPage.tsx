import React from "react";
import { motion } from "framer-motion";
import { Upload, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { UploadZone } from "@/components/UploadZone";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/useSettings";

export function UploadPage(): React.JSX.Element {
  const navigate = useNavigate();
  const { data: settings } = useSettings();

  return (
    <div className="flex flex-col h-full overflow-auto">
      {/* Header */}
      <div className="px-8 py-6 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 border border-primary/30">
            <Upload className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Upload Documents</h1>
            <p className="text-sm text-muted-foreground">
              Add files to namespace{" "}
              <span className="text-primary font-medium">
                "{settings?.namespace ?? "default"}"
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-8 py-8 max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <UploadZone
            namespace={settings?.namespace ?? "default"}
            onSuccess={() => navigate("/documents")}
          />

          {/* Tips */}
          <div className="mt-8 glass-card p-5">
            <h3 className="text-sm font-semibold mb-3">
              Tips for better results
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {[
                "Use well-formatted documents for the best text extraction.",
                "PDFs with selectable text work better than scanned images.",
                "Organize related documents into the same namespace.",
                "Chunk size can be adjusted in Settings based on your document type.",
              ].map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-primary mt-0.5">•</span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              variant="ghost"
              onClick={() => navigate("/documents")}
              className="gap-2"
            >
              View Documents <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
