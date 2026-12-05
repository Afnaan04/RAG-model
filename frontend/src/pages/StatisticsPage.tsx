import React, { useMemo } from "react";
import { motion } from "framer-motion";
import {
  BarChart2,
  FileText,
  Layers,
  Database,
  Loader2,
  AlertCircle,
  RefreshCw,
  MessageSquare,
  HardDrive,
  Activity,
  Clock,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useStatistics, useDocuments } from "@/hooks/useDocuments";
import { useQuery } from "@tanstack/react-query";
import { chatApi } from "@/api/client";
import {
  formatFileSize,
  formatRelativeTime,
  getFileExtension,
  cn,
} from "@/lib/utils";

const ROSE_PALETTE = [
  "#D9A0A9",
  "#BE667C",
  "#E8BBC3",
  "#9E4B60",
  "#7D394A",
];

export function StatisticsPage(): React.JSX.Element {
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useStatistics();
  const {
    data: documents = [],
    isLoading: docsLoading,
    refetch: refetchDocs,
  } = useDocuments();
  const {
    data: sessions = [],
    isLoading: sessionsLoading,
    refetch: refetchSessions,
  } = useQuery({
    queryKey: ["sessions"],
    queryFn: chatApi.getSessions,
    refetchInterval: 15_000,
  });

  const isLoading = statsLoading || docsLoading || sessionsLoading;

  const handleRefreshAll = (): void => {
    void Promise.all([refetchStats(), refetchDocs(), refetchSessions()]);
  };

  const namespaceChartData = useMemo(() => {
    if (!stats?.namespaceStats) return [];
    return Object.entries(stats.namespaceStats).map(([ns, val]) => ({
      name: ns || "default",
      vectors: val.vectorCount,
    }));
  }, [stats]);

  const fileFormatData = useMemo(() => {
    const counts: Record<string, number> = {};
    documents.forEach((doc) => {
      const ext = getFileExtension(doc.filename);
      counts[ext] = (counts[ext] ?? 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({
      name,
      count,
    }));
  }, [documents]);

  const totalStorageBytes = useMemo(
    () => documents.reduce((acc, d) => acc + d.size, 0),
    [documents],
  );

  const totalMessages = useMemo(
    () => sessions.reduce((acc, s) => acc + s.messageCount, 0),
    [sessions],
  );

  const totalUserQueries = useMemo(
    () => sessions.reduce((acc, s) => acc + Math.ceil(s.messageCount / 2), 0),
    [sessions],
  );

  const recentActivity = useMemo(() => {
    const docItems = documents.map((d) => ({
      id: `doc-${d.id}`,
      type: "document" as const,
      title: d.filename,
      subtitle: `${d.chunkCount} chunks indexed · ${d.namespace}`,
      timestamp: d.createdAt,
    }));
    const sessionItems = sessions.map((s) => ({
      id: `chat-${s.sessionId}`,
      type: "chat" as const,
      title: s.lastMessage || "Conversation session",
      subtitle: `${s.messageCount} message${s.messageCount !== 1 ? "s" : ""} · ${s.namespace}`,
      timestamp: s.updatedAt,
    }));

    return [...docItems, ...sessionItems]
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, 8);
  }, [documents, sessions]);

  const kpiCards = [
    {
      label: "Total Documents",
      value: stats?.totalDocuments ?? 0,
      hint: "Indexed in library",
      icon: FileText,
    },
    {
      label: "Indexed Chunks",
      value: stats?.totalChunks ?? 0,
      hint: `${(stats?.averageChunksPerDocument ?? 0).toFixed(1)} avg / doc`,
      icon: Layers,
    },
    {
      label: "Session Queries",
      value: totalUserQueries,
      hint: `${sessions.length} active session${sessions.length !== 1 ? "s" : ""}`,
      icon: MessageSquare,
    },
    {
      label: "Active Namespaces",
      value: stats?.namespaces.length ?? 0,
      hint: formatFileSize(totalStorageBytes) + " total source size",
      icon: Database,
    },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      {/* Header */}
      <header className="px-5 sm:px-8 py-5 border-b border-border bg-secondary/50 shrink-0">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-card border border-rosegold/40">
              <BarChart2 className="h-5 w-5 text-rosegold" />
            </div>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-rosegold">
                KNOWLIX AI · ANALYTICS
              </p>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">
                Knowledge Intelligence Metrics
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {stats?.lastUpdated
                  ? `Live index telemetry · Last synced ${new Date(stats.lastUpdated).toLocaleTimeString()}`
                  : "Real-time vector store, document ingestion, and session metrics"}
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshAll}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5 text-rosegold" />
            <span>Refresh</span>
          </Button>
        </div>
      </header>

      <ScrollArea className="flex-1">
        <div className="px-5 sm:px-8 py-6 max-w-6xl mx-auto space-y-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-52">
              <Loader2 className="h-6 w-6 animate-spin text-rosegold" />
            </div>
          ) : statsError ? (
            <div className="flex flex-col items-center justify-center h-52 gap-3 text-muted-foreground glass-card">
              <AlertCircle className="h-8 w-8 text-rosegold" />
              <p className="text-sm">Failed to load statistics from backend</p>
              <Button variant="outline" size="sm" onClick={handleRefreshAll}>
                Retry
              </Button>
            </div>
          ) : (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {kpiCards.map((card, i) => (
                  <motion.div
                    key={card.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                  >
                    <Card className="hover:border-rosegold/40 transition-colors">
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-medium text-muted-foreground">
                            {card.label}
                          </span>
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary border border-rosegold/25">
                            <card.icon className="h-4 w-4 text-rosegold" />
                          </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold text-foreground">
                          {card.value}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-1">
                          {card.hint}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Vectors by Namespace */}
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-base">
                      Vectors by Namespace
                    </CardTitle>
                    <CardDescription>
                      Live vector count reported by Pinecone index stats
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {namespaceChartData.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-[240px] text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                        <Database className="h-7 w-7 text-rosegold/50 mb-2" />
                        No Pinecone namespace vectors recorded yet.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={240}>
                        <BarChart
                          data={namespaceChartData}
                          margin={{ top: 8, right: 12, bottom: 0, left: -12 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#49303A"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 12, fill: "#C4AEB5" }}
                            axisLine={{ stroke: "#49303A" }}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 12, fill: "#C4AEB5" }}
                            axisLine={false}
                            tickLine={false}
                            allowDecimals={false}
                          />
                          <RechartsTooltip
                            cursor={{ fill: "rgba(217,160,169,0.08)" }}
                            contentStyle={{
                              background: "#24141D",
                              border: "1px solid #49303A",
                              borderRadius: 10,
                              color: "#F8EDF0",
                              fontSize: 12,
                            }}
                          />
                          <Bar dataKey="vectors" radius={[6, 6, 0, 0]} maxBarSize={56}>
                            {namespaceChartData.map((_, idx) => (
                              <Cell
                                key={idx}
                                fill={ROSE_PALETTE[idx % ROSE_PALETTE.length]}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                {/* Document Formats */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Document Formats
                    </CardTitle>
                    <CardDescription>
                      Breakdown of uploaded source types
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {fileFormatData.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-[240px] text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                        <FileText className="h-7 w-7 text-rosegold/50 mb-2" />
                        Upload documents to view format distribution.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <ResponsiveContainer width="100%" height={170}>
                          <PieChart>
                            <Pie
                              data={fileFormatData}
                              dataKey="count"
                              nameKey="name"
                              innerRadius={44}
                              outerRadius={70}
                              paddingAngle={3}
                            >
                              {fileFormatData.map((_, idx) => (
                                <Cell
                                  key={idx}
                                  fill={ROSE_PALETTE[idx % ROSE_PALETTE.length]}
                                  stroke="#140B10"
                                  strokeWidth={2}
                                />
                              ))}
                            </Pie>
                            <RechartsTooltip
                              contentStyle={{
                                background: "#24141D",
                                border: "1px solid #49303A",
                                borderRadius: 10,
                                color: "#F8EDF0",
                                fontSize: 12,
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="flex flex-wrap justify-center gap-2">
                          {fileFormatData.map((entry, idx) => (
                            <div
                              key={entry.name}
                              className="flex items-center gap-1.5 text-xs text-muted-foreground"
                            >
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    ROSE_PALETTE[idx % ROSE_PALETTE.length],
                                }}
                              />
                              <span className="font-mono text-foreground">
                                {entry.name}
                              </span>
                              <span>({entry.count})</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Processing Stats + Recent Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Processing Statistics */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <HardDrive className="h-4 w-4 text-rosegold" />
                      Processing & Storage Overview
                    </CardTitle>
                    <CardDescription>
                      Computed from live document and session repositories
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <MetricRow
                      label="Total Source Storage"
                      value={formatFileSize(totalStorageBytes)}
                    />
                    <MetricRow
                      label="Successfully Indexed Files"
                      value={`${documents.filter((d) => d.chunkCount > 0).length} / ${documents.length}`}
                    />
                    <MetricRow
                      label="Average Chunks per Document"
                      value={(stats?.averageChunksPerDocument ?? 0).toFixed(1)}
                    />
                    <MetricRow
                      label="Total Session Messages"
                      value={String(totalMessages)}
                    />

                    {stats && stats.namespaces.length > 0 && (
                      <div className="pt-2">
                        <p className="text-xs font-medium text-muted-foreground mb-2">
                          Active Namespaces
                        </p>
                        <div className="space-y-1.5">
                          {stats.namespaces.map((ns) => {
                            const vectorCount =
                              stats.namespaceStats[ns]?.vectorCount ?? 0;
                            return (
                              <div
                                key={ns}
                                className="flex items-center justify-between rounded-lg bg-secondary/70 border border-border px-3 py-2 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="h-2 w-2 rounded-full bg-rosegold" />
                                  <span className="font-mono text-foreground">
                                    {ns}
                                  </span>
                                </div>
                                <span className="text-muted-foreground">
                                  {vectorCount} vectors
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Recent Activity */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="h-4 w-4 text-rosegold" />
                      Recent Activity
                    </CardTitle>
                    <CardDescription>
                      Latest document ingestions and active chat sessions
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {recentActivity.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                        <Clock className="h-7 w-7 text-rosegold/50 mb-2" />
                        No recent document uploads or chat activity yet.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {recentActivity.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-secondary/70 border border-border px-3.5 py-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={cn(
                                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                                  item.type === "document"
                                    ? "bg-card border-rosegold/35 text-rosegold"
                                    : "bg-primary/20 border-rosegold/35 text-rosegold-light",
                                )}
                              >
                                {item.type === "document" ? (
                                  <FileText className="h-3.5 w-3.5" />
                                ) : (
                                  <MessageSquare className="h-3.5 w-3.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-foreground truncate">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <Badge variant="outline" className="text-[10px] shrink-0">
                              {formatRelativeTime(item.timestamp)}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function MetricRow({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/80 last:border-0 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold font-mono text-foreground">{value}</span>
    </div>
  );
}
