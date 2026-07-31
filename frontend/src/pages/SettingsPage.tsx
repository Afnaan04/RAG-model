import React, { useState } from "react";
import { motion } from "framer-motion";
import { Settings, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { toast } from "@/hooks/useToast";
import { Settings as SettingsType } from "@/types";

const GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-70b-versatile",
  "llama-3.1-8b-instant",
  "mixtral-8x7b-32768",
  "gemma2-9b-it",
];

export function SettingsPage(): React.JSX.Element {
  const { data: settings, isLoading } = useSettings();
  const { mutateAsync: update, isPending } = useUpdateSettings();
  const [form, setForm] = useState<Partial<SettingsType>>({});

  const current = { ...settings, ...form };

  const handleChange = <K extends keyof SettingsType>(
    key: K,
    value: SettingsType[K],
  ): void => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (): Promise<void> => {
    if (Object.keys(form).length === 0) return;
    try {
      await update(form);
      setForm({});
      toast({ title: "✅ Settings saved", variant: "success" });
    } catch (err) {
      toast({
        title: "Save failed",
        description: (err as Error).message,
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-8 py-6 border-b border-border shrink-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 border border-primary/30">
            <Settings className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Settings</h1>
            <p className="text-sm text-muted-foreground">
              Configure your RAG pipeline
            </p>
          </div>
        </div>

        <Button
          onClick={() => void handleSave()}
          disabled={isPending || Object.keys(form).length === 0}
          className="gap-2"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Changes
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-8 py-6 max-w-2xl space-y-6">
          {/* Retrieval */}
          <SettingsSection
            title="Retrieval"
            description="Controls how documents are fetched from the vector store"
          >
            <SettingRow
              label="Top K Results"
              hint="Number of document chunks retrieved per query (1–20)"
            >
              <Input
                type="number"
                min={1}
                max={20}
                value={current.topK ?? 5}
                onChange={(e) => handleChange("topK", Number(e.target.value))}
                className="w-24"
              />
            </SettingRow>
            <SettingRow label="Namespace" hint="Pinecone namespace to query">
              <Input
                value={current.namespace ?? "default"}
                onChange={(e) => handleChange("namespace", e.target.value)}
                className="w-48"
              />
            </SettingRow>
          </SettingsSection>

          {/* Generation */}
          <SettingsSection
            title="Generation"
            description="LLM parameters for response generation"
          >
            <SettingRow label="Model" hint="Groq model to use for generation">
              <select
                value={current.model ?? GROQ_MODELS[0]}
                onChange={(e) => handleChange("model", e.target.value)}
                className="h-10 rounded-lg border border-input bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {GROQ_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </SettingRow>
            <SettingRow
              label="Temperature"
              hint="Creativity of responses (0 = deterministic, 2 = very creative)"
            >
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={current.temperature ?? 0.1}
                  onChange={(e) =>
                    handleChange("temperature", Number(e.target.value))
                  }
                  className="w-32 accent-primary"
                />
                <span className="text-sm font-mono w-8">
                  {(current.temperature ?? 0.1).toFixed(1)}
                </span>
              </div>
            </SettingRow>
          </SettingsSection>

          {/* Chunking */}
          <SettingsSection
            title="Chunking"
            description="Controls how documents are split for indexing"
          >
            <SettingRow
              label="Chunk Size"
              hint="Number of characters per chunk (100–8000)"
            >
              <Input
                type="number"
                min={100}
                max={8000}
                step={100}
                value={current.chunkSize ?? 1000}
                onChange={(e) =>
                  handleChange("chunkSize", Number(e.target.value))
                }
                className="w-24"
              />
            </SettingRow>
            <SettingRow
              label="Chunk Overlap"
              hint="Characters shared between adjacent chunks (0–2000)"
            >
              <Input
                type="number"
                min={0}
                max={2000}
                step={50}
                value={current.chunkOverlap ?? 200}
                onChange={(e) =>
                  handleChange("chunkOverlap", Number(e.target.value))
                }
                className="w-24"
              />
            </SettingRow>
          </SettingsSection>
        </div>
      </ScrollArea>
    </div>
  );
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">{children}</CardContent>
      </Card>
    </motion.div>
  );
}

function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
