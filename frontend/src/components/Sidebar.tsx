import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Upload,
  FileText,
  Settings,
  BarChart2,
  Plus,
  Moon,
  Sun,
  Bot,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { useChatContext } from "@/contexts/ChatContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useQuery } from "@tanstack/react-query";
import { chatApi } from "@/api/client";
import { formatRelativeTime, cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "Chat", icon: MessageSquare, exact: true },
  { to: "/upload", label: "Upload", icon: Upload },
  { to: "/documents", label: "Documents", icon: FileText },
  { to: "/statistics", label: "Statistics", icon: BarChart2 },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar(): React.JSX.Element {
  const [collapsed, setCollapsed] = useState(false);
  const { newSession, sessionId } = useChatContext();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const { data: sessions = [] } = useQuery({
    queryKey: ["sessions"],
    queryFn: chatApi.getSessions,
    refetchInterval: 10_000,
  });

  const handleNewChat = (): void => {
    newSession();
    navigate("/");
  };

  return (
    <TooltipProvider delayDuration={200}>
      <motion.aside
        animate={{ width: collapsed ? 64 : 260 }}
        transition={{ duration: 0.25, ease: "easeInOut" }}
        className="relative flex flex-col h-full bg-sidebar border-r border-sidebar-border overflow-hidden"
      >
        {/* Toggle button */}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="absolute -right-3 top-6 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground shadow-sm transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="h-3 w-3" />
          ) : (
            <ChevronLeft className="h-3 w-3" />
          )}
        </button>

        {/* Logo */}
        <div
          className={cn(
            "flex items-center gap-3 px-4 py-5",
            collapsed && "justify-center px-0",
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/20 border border-primary/30">
            <Bot className="h-5 w-5 text-primary" />
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
              >
                <p className="text-sm font-bold gradient-text leading-tight">
                  Enterprise RAG
                </p>
                <p className="text-[10px] text-muted-foreground">
                  AI Assistant
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <Separator className="bg-sidebar-border" />

        {/* New Chat */}
        <div className="px-3 py-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                onClick={handleNewChat}
                variant="default"
                className={cn(
                  "w-full gap-2 text-xs",
                  collapsed && "px-0 justify-center",
                )}
                size={collapsed ? "icon" : "default"}
              >
                <Plus className="h-4 w-4 shrink-0" />
                {!collapsed && <span>New Chat</span>}
              </Button>
            </TooltipTrigger>
            {collapsed && (
              <TooltipContent side="right">New Chat</TooltipContent>
            )}
          </Tooltip>
        </div>

        {/* Navigation */}
        <nav className="px-3 space-y-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
            <Tooltip key={to}>
              <TooltipTrigger asChild>
                <NavLink
                  to={to}
                  end={exact}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-150",
                      collapsed && "justify-center px-0",
                      isActive
                        ? "bg-sidebar-accent text-sidebar-primary font-medium"
                        : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{label}</span>}
                </NavLink>
              </TooltipTrigger>
              {collapsed && (
                <TooltipContent side="right">{label}</TooltipContent>
              )}
            </Tooltip>
          ))}
        </nav>

        <Separator className="bg-sidebar-border my-3" />

        {/* Recent Chats */}
        {!collapsed && (
          <div className="flex-1 overflow-hidden flex flex-col px-3">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-3 w-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                Recent Chats
              </span>
            </div>
            <ScrollArea className="flex-1">
              <div className="space-y-0.5 pr-2">
                {sessions.length === 0 ? (
                  <p className="text-xs text-muted-foreground px-2 py-2">
                    No recent chats
                  </p>
                ) : (
                  sessions.slice(0, 8).map((session) => (
                    <button
                      key={session.sessionId}
                      onClick={() => navigate("/")}
                      className={cn(
                        "w-full text-left rounded-lg px-3 py-2 text-xs transition-colors",
                        session.sessionId === sessionId
                          ? "bg-sidebar-accent text-sidebar-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/40 hover:text-foreground",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          {session.lastMessage || "New conversation"}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[9px] shrink-0"
                        >
                          {session.messageCount}
                        </Badge>
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        {formatRelativeTime(session.updatedAt)}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* Bottom controls */}
        <div
          className={cn(
            "p-3 mt-auto flex items-center",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          {!collapsed && (
            <span className="text-xs text-muted-foreground">v1.0.0</span>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" onClick={toggleTheme}>
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </TooltipContent>
          </Tooltip>
        </div>
      </motion.aside>
    </TooltipProvider>
  );
}
