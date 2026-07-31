import React from "react";
import { motion } from "framer-motion";
import {
  BarChart2,
  FileText,
  Layers,
  Database,
  Loader2,
  AlertCircle,
  RefreshCw,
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
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useStatistics } from "@/hooks/useDocuments";

const COLORS = [
  "hsl(252,87%,67%)",
  "hsl(190,90%,50%)",
  "hsl(142,72%,50%)",
  "hsl(38,92%,60%)",
];

export function StatisticsPage(): React.JSX.Element {
  const { data: stats, isLoading, isError, refetch } = useStatistics();

  const namespaceChartData = stats && stats.namespaceStats
    ? Object.entries(stats.namespaceStats).map(([ns, val]) => ({
        name: ns,
        vectors: val.vectorCount,
      }))
    : [];

  const statCards = [
    {
      label: "Total Documents",
      value: stats?.totalDocuments ?? 0,
      icon: FileText,
      color: "text-violet-400",
      bg: "bg-violet-500/10",
    },
    {
      label: "Total Chunks",
      value: stats?.totalChunks ?? 0,
      icon: Layers,
      color: "text-cyan-400",
      bg: "bg-cyan-500/10",
    },
    {
      label: "Namespaces",
      value: stats?.namespaces.length ?? 0,
      icon: Database,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Avg Chunks / Doc",
      value: (stats?.averageChunksPerDocument ?? 0).toFixed(1),
      icon: BarChart2,
      color: "text-amber-400",
      bg: "bg-amber-500/10",
    },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-8 py-6 border-b border-border shrink-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 border border-primary/30">
            <BarChart2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Statistics</h1>
            <p className="text-sm text-muted-foreground">
              {stats?.lastUpdated
                ? `Last updated: ${new Date(stats.lastUpdated).toLocaleTimeString()}`
                : "Index overview"}
            </p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={() => void refetch()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-8 py-6 space-y-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3 text-muted-foreground">
              <AlertCircle className="h-8 w-8" />
              <p>Failed to load statistics</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                Retry
              </Button>
            </div>
          ) : (
            <>
              {/* Stat cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map((card, i) => (
                  <motion.div
                    key={card.label}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08 }}
                  >
                    <Card className="hover:border-primary/20 transition-colors">
                      <CardContent className="p-5">
                        <div
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${card.bg} mb-3`}
                        >
                          <card.icon className={`h-5 w-5 ${card.color}`} />
                        </div>
                        <div className="text-2xl font-bold">{card.value}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {card.label}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>

              {/* Namespace chart */}
              {namespaceChartData.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                >
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Vectors by Namespace
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={240}>
                        <BarChart
                          data={namespaceChartData}
                          margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="hsl(222 47% 20%)"
                          />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 12, fill: "hsl(215 20% 65%)" }}
                          />
                          <YAxis
                            tick={{ fontSize: 12, fill: "hsl(215 20% 65%)" }}
                          />
                          <RechartsTooltip
                            contentStyle={{
                              background: "hsl(222 47% 13%)",
                              border: "1px solid hsl(222 47% 20%)",
                              borderRadius: 8,
                              fontSize: 12,
                            }}
                          />
                          <Bar dataKey="vectors" radius={[4, 4, 0, 0]}>
                            {namespaceChartData.map((_, idx) => (
                              <Cell
                                key={idx}
                                fill={COLORS[idx % COLORS.length]}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* Namespace list */}
              {stats && stats.namespaces.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Active Namespaces
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {stats.namespaces.map((ns) => {
                          const vectorCount =
                            stats.namespaceStats[ns]?.vectorCount ?? 0;
                          return (
                            <div
                              key={ns}
                              className="flex items-center justify-between py-2 border-b border-border last:border-0"
                            >
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-2 rounded-full bg-primary" />
                                <span className="text-sm font-mono">{ns}</span>
                              </div>
                              <span className="text-sm text-muted-foreground">
                                {vectorCount} vectors
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
