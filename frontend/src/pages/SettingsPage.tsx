import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Settings,
  Save,
  Loader2,
  Sliders,
  Cpu,
  KeyRound,
  Palette,
  Globe,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Sun,
  Moon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { useTheme } from "@/contexts/ThemeContext";
import { healthApi } from "@/api/client";
import { toast } from "@/hooks/useToast";
import { Settings as SettingsType } from "@/types";
import { cn } from "@/lib/utils";

const GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "llama-3.1-8b-instant",
  "mixtral-8x7b-32768",
  "gemma2-9b-it",
];

export function SettingsPage(): React.JSX.Element {
  const { data: settings, isLoading } = useSettings();
  const { mutateAsync: update, isPending } = useUpdateSettings();
  const { theme, setTheme } = useTheme();
  const [form, setForm] = useState<Partial<SettingsType>>({});
  const [showMaskedLabels, setShowMaskedLabels] = useState(false);

  const { data: health, isError: healthError } = useQuery({
    queryKey: ["health"],
    queryFn: healthApi.check,
    staleTime: 30_000,
    retry: 1,
  });

  const current = { ...settings, ...form };
  const hasChanges = Object.keys(form).length > 0;

  const handleChange = <K extends keyof SettingsType>(
    key: K,
    value: SettingsType[K],
  ): void => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (): Promise<void> => {
    if (!hasChanges) return;
    try {
      await update(form);
      setForm({});
      toast({
        title: "Settings updated",
        description: "Your Knowlix AI pipeline configuration has been saved.",
        variant: "success",
      });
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
      <div className="flex items-center justify-center h-full bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-rosegold" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      {/* Header */}
      <header className="px-5 sm:px-8 py-5 border-b border-border bg-secondary/50 shrink-0">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-card border border-rosegold/40">
              <Settings className="h-5 w-5 text-rosegold" />
            </div>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-rosegold">
                KNOWLIX AI · CONFIGURATION
              </p>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">
                Platform Settings
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Manage AI generation, retrieval parameters, API health, and
                appearance.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasChanges && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setForm({})}
                className="gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
            <Button
              onClick={() => void handleSave()}
              disabled={isPending || !hasChanges}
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
        </div>
      </header>

      <ScrollArea className="flex-1">
        <div className="px-5 sm:px-8 py-6 max-w-4xl mx-auto space-y-6">
          {/* General Settings */}
          <SettingsSection
            icon={Globe}
            title="General Settings"
            description="Workspace identity and default document collection settings"
          >
            <SettingRow
              label="Platform"
              hint="Enterprise Knowledge Intelligence Platform"
            >
              <Badge variant="info" className="font-semibold tracking-wider">
                KNOWLIX AI
              </Badge>
            </SettingRow>
            <SettingRow
              label="Default Namespace"
              hint="Active Pinecone namespace used for queries and uploads"
            >
              <Input
                value={current.namespace ?? "default"}
                onChange={(e) => handleChange("namespace", e.target.value)}
                className="w-48 font-mono text-xs"
              />
            </SettingRow>
          </SettingsSection>

          {/* AI Model Configuration */}
          <SettingsSection
            icon={Cpu}
            title="AI Model Configuration"
            description="Configure the Groq LLM model and generation creativity"
          >
            <SettingRow
              label="Language Model"
              hint="Groq-hosted model used for synthesis and query contextualization"
            >
              <select
                value={current.model ?? GROQ_MODELS[0]}
                onChange={(e) => handleChange("model", e.target.value)}
                aria-label="Language Model"
                className="h-10 rounded-lg border border-input bg-secondary/80 px-3 text-sm text-foreground focus:outline-none focus:border-rosegold focus:ring-2 focus:ring-rosegold/30"
              >
                {GROQ_MODELS.map((m) => (
                  <option key={m} value={m} className="bg-card">
                    {m}
                  </option>
                ))}
              </select>
            </SettingRow>

            <SettingRow
              label="Temperature"
              hint="Controls precision vs. creativity (0.0 = factual, 2.0 = exploratory)"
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
                  aria-label="Temperature"
                  className="w-32 accent-[#D9A0A9] cursor-pointer"
                />
                <span className="text-sm font-mono w-10 text-right text-rosegold-light">
                  {(current.temperature ?? 0.1).toFixed(1)}
                </span>
              </div>
            </SettingRow>
          </SettingsSection>

          {/* Retrieval & Chunking Settings */}
          <SettingsSection
            icon={Sliders}
            title="Retrieval & Indexing Settings"
            description="Control semantic vector search depth and text chunking behavior"
          >
            <SettingRow
              label="Top K Results"
              hint="Number of document chunks retrieved per user query (1–20)"
            >
              <Input
                type="number"
                min={1}
                max={20}
                value={current.topK ?? 5}
                onChange={(e) => handleChange("topK", Number(e.target.value))}
                className="w-24 font-mono text-center"
              />
            </SettingRow>

            <SettingRow
              label="Chunk Size"
              hint="Target characters per indexed text chunk (100–8000)"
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
                className="w-28 font-mono text-center"
              />
            </SettingRow>

            <SettingRow
              label="Chunk Overlap"
              hint="Shared characters between adjacent chunks to preserve context (0–2000)"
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
                className="w-28 font-mono text-center"
              />
            </SettingRow>
          </SettingsSection>

          {/* API Configuration */}
          <SettingsSection
            icon={KeyRound}
            title="API Configuration"
            description="Server-side provider connectivity and masked credential indicators"
          >
            <SettingRow
              label="Backend Service Status"
              hint="Live health check against the Knowlix AI Express API"
            >
              {health && !healthError ? (
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  Connected ({health.environment ?? "active"})
                </Badge>
              ) : (
                <Badge variant="destructive" className="gap-1">
                  <AlertCircle className="h-3 w-3" />
                  Unavailable
                </Badge>
              )}
            </SettingRow>

            <SettingRow
              label="Groq API Key"
              hint="Stored securely on the backend server via environment configuration"
            >
              <div className="flex items-center gap-2">
                <Input
                  type={showMaskedLabels ? "text" : "password"}
                  readOnly
                  value={
                    showMaskedLabels
                      ? "Configured on server (backend/.env)"
                      : "••••••••••••••••••••••••"
                  }
                  aria-label="Groq API key status"
                  className="w-56 font-mono text-xs text-muted-foreground cursor-default"
                />
              </div>
            </SettingRow>

            <SettingRow
              label="Pinecone API Key"
              hint="Vector store credentials remain strictly server-side"
            >
              <div className="flex items-center gap-2">
                <Input
                  type={showMaskedLabels ? "text" : "password"}
                  readOnly
                  value={
                    showMaskedLabels
                      ? "Configured on server (backend/.env)"
                      : "••••••••••••••••••••••••"
                  }
                  aria-label="Pinecone API key status"
                  className="w-56 font-mono text-xs text-muted-foreground cursor-default"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setShowMaskedLabels((v) => !v)}
                  aria-label="Toggle credential label visibility"
                  className="text-rosegold"
                >
                  {showMaskedLabels ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </SettingRow>
          </SettingsSection>

          {/* Appearance */}
          <SettingsSection
            icon={Palette}
            title="Appearance"
            description="Select your preferred Knowlix AI interface theme"
          >
            <SettingRow
              label="Interface Theme"
              hint="Dark Burgundy + Rose Gold is the signature Knowlix AI experience"
            >
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={theme === "dark" ? "default" : "outline"}
                  onClick={() => setTheme("dark")}
                  className={cn("gap-1.5 text-xs")}
                >
                  <Moon className="h-3.5 w-3.5" />
                  Dark Burgundy
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={theme === "light" ? "default" : "outline"}
                  onClick={() => setTheme("light")}
                  className={cn("gap-1.5 text-xs")}
                >
                  <Sun className="h-3.5 w-3.5" />
                  Rose Ivory
                </Button>
              </div>
            </SettingRow>
          </SettingsSection>
        </div>
      </ScrollArea>
    </div>
  );
}

function SettingsSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary border border-rosegold/30">
              <Icon className="h-4 w-4 text-rosegold" />
            </div>
            <div>
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {description}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-5 space-y-5">{children}</CardContent>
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
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
