import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MessageSquare,
  Upload,
  FileText,
  Settings,
  BarChart2,
  Plus,
  Moon,
  Sun,
  ChevronLeft,
  ChevronRight,
  Clock,
  Trash2,
  X,
  ShieldCheck,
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
import { BrandLogo } from "@/components/BrandLogo";
import { useChatContext } from "@/contexts/ChatContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useSettings } from "@/hooks/useSettings";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { chatApi } from "@/api/client";
import { formatRelativeTime, cn } from "@/lib/utils";
import { v4 as uuidv4 } from "uuid";

const NAV_ITEMS = [
  { to: "/", label: "Chat", icon: MessageSquare, exact: true },
  { to: "/upload", label: "Upload", icon: Upload },
  { to: "/documents", label: "Documents", icon: FileText },
  { to: "/statistics", label: "Statistics", icon: BarChart2 },
  { to: "/settings", label: "Settings", icon: Settings },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps): React.JSX.Element {
  const [collapsed, setCollapsed] = useState(false);
  const { newSession, loadSession, sessionId, currentNamespace } =
    useChatContext();
  const { data: settings } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: sessions = [] } = useQuery({
    queryKey: ["sessions"],
    queryFn: chatApi.getSessions,
    refetchInterval: 10_000,
  });

  const activeNamespace = settings?.namespace ?? currentNamespace;

  const handleNewChat = (): void => {
    newSession();
    navigate("/");
    onCloseMobile?.();
  };

  const handleSelectSession = async (targetId: string): Promise<void> => {
    try {
      const detail = await chatApi.getSession(targetId);
      const restored = detail.messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({
          id: uuidv4(),
          role: m.role as "user" | "assistant",
          content: m.content,
          timestamp: new Date(m.timestamp),
        }));
      loadSession(targetId, restored, detail.documentIds ?? []);
      navigate("/");
      onCloseMobile?.();
    } catch {
      navigate("/");
      onCloseMobile?.();
    }
  };

  const handleDeleteSession = async (
    e: React.MouseEvent,
    targetId: string,
  ): Promise<void> => {
    e.stopPropagation();
    try {
      await chatApi.deleteSession(targetId);
      if (targetId === sessionId) {
        newSession();
      }
      void queryClient.invalidateQueries({ queryKey: ["sessions"] });
    } catch {
      // ignore
    }
  };

  const renderSidebarBody = (isMobileDrawer: boolean): React.JSX.Element => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
        {/* Brand Header */}
        <div
          className={cn(
            "flex items-center justify-between px-4 py-5",
            isCompact && "justify-center px-2",
          )}
        >
          <BrandLogo compact={isCompact} showTagline={!isCompact} />
          {isMobileDrawer && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="text-muted-foreground hover:text-foreground shrink-0"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <Separator className="bg-sidebar-border" />

        {/* Primary CTA: New Chat */}
        <div className="px-3 py-3.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                onClick={handleNewChat}
                variant="default"
                className={cn(
                  "w-full gap-2 text-xs tracking-wide rounded-xl",
                  isCompact && "px-0 justify-center",
                )}
                size={isCompact ? "icon" : "default"}
              >
                <Plus className="h-4 w-4 shrink-0" />
                {!isCompact && <span>New Chat</span>}
              </Button>
            </TooltipTrigger>
            {isCompact && (
              <TooltipContent side="right">New Chat</TooltipContent>
            )}
          </Tooltip>
        </div>

        {/* Navigation Links */}
        <nav className="px-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
            <Tooltip key={to}>
              <TooltipTrigger asChild>
                <NavLink
                  to={to}
                  end={exact}
                  onClick={() => onCloseMobile?.()}
                  className={({ isActive }) =>
                    cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150 border",
                      isCompact && "justify-center px-0",
                      isActive
                        ? "bg-sidebar-accent border-rosegold/35 text-foreground font-medium shadow-sm"
                        : "border-transparent text-muted-foreground hover:bg-sidebar-accent/55 hover:text-foreground",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          isActive
                            ? "text-rosegold-light"
                            : "text-rosegold/80 group-hover:text-rosegold-light",
                        )}
                      />
                      {!isCompact && <span className="truncate">{label}</span>}
                      {!isCompact && isActive && (
                        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-rosegold" />
                      )}
                    </>
                  )}
                </NavLink>
              </TooltipTrigger>
              {isCompact && (
                <TooltipContent side="right">{label}</TooltipContent>
              )}
            </Tooltip>
          ))}
        </nav>

        <Separator className="bg-sidebar-border my-3.5" />

        {/* Recent Conversation History */}
        {!isCompact ? (
          <div className="flex-1 overflow-hidden flex flex-col px-3 min-h-0">
            <div className="flex items-center justify-between gap-2 mb-2 px-1">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-rosegold/80" />
                <span className="text-[11px] text-muted-foreground font-semibold uppercase tracking-wider">
                  Recent Chats
                </span>
              </div>
              {sessions.length > 0 && (
                <span className="text-[10px] text-muted-foreground">
                  {sessions.length}
                </span>
              )}
            </div>

            <ScrollArea className="flex-1">
              <div className="space-y-1 pr-2 pb-2">
                {sessions.length === 0 ? (
                  <p className="text-xs text-muted-foreground/80 px-2 py-2.5 rounded-lg border border-dashed border-border/70">
                    No recent conversations yet
                  </p>
                ) : (
                  sessions.slice(0, 10).map((session) => {
                    const active = session.sessionId === sessionId;
                    return (
                      <div
                        key={session.sessionId}
                        role="button"
                        tabIndex={0}
                        onClick={() => void handleSelectSession(session.sessionId)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void handleSelectSession(session.sessionId);
                          }
                        }}
                        className={cn(
                          "group w-full text-left rounded-xl px-3 py-2 text-xs transition-all border cursor-pointer",
                          active
                            ? "bg-sidebar-accent border-rosegold/30 text-foreground"
                            : "border-transparent text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">
                            {session.lastMessage || "New conversation"}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <Badge
                              variant="secondary"
                              className="text-[10px] px-1.5 py-0 h-4"
                            >
                              {session.messageCount}
                            </Badge>
                            <button
                              type="button"
                              onClick={(e) =>
                                void handleDeleteSession(e, session.sessionId)
                              }
                              aria-label="Delete conversation"
                              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity p-0.5"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-1">
                          <span>{formatRelativeTime(session.updatedAt)}</span>
                          <span className="font-mono text-[9px] text-rosegold/80">
                            {session.namespace}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Workspace Profile & Theme Footer */}
        <div className="mt-auto border-t border-sidebar-border p-3">
          {!isCompact ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-secondary/75 border border-border px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/20 border border-rosegold/30">
                  <ShieldCheck className="h-3.5 w-3.5 text-rosegold-light" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">
                    Enterprise Workspace
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    ns: <span className="text-rosegold">{activeNamespace}</span>
                  </p>
                </div>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={toggleTheme}
                    aria-label="Toggle color theme"
                    className="shrink-0 text-rosegold hover:text-rosegold-light"
                  >
                    {theme === "dark" ? (
                      <Sun className="h-4 w-4" />
                    ) : (
                      <Moon className="h-4 w-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {theme === "dark" ? "Switch to Light Mode" : "Switch to Burgundy Dark"}
                </TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <div className="flex justify-center">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={toggleTheme}
                    aria-label="Toggle color theme"
                    className="text-rosegold hover:text-rosegold-light"
                  >
                    {theme === "dark" ? (
                      <Sun className="h-4 w-4" />
                    ) : (
                      <Moon className="h-4 w-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {theme === "dark" ? "Switch to Light Mode" : "Switch to Burgundy Dark"}
                </TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <TooltipProvider delayDuration={200}>
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 272 }}
        transition={{ duration: 0.25, ease: "easeInOut" }}
        className="relative hidden md:flex flex-col h-full border-r border-sidebar-border shrink-0 overflow-visible bg-sidebar z-20"
      >
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-7 z-30 flex h-6 w-6 items-center justify-center rounded-full border border-rosegold/40 bg-card text-rosegold hover:text-rosegold-light hover:border-rosegold shadow-md transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
        <div className="h-full w-full overflow-hidden">
          {renderSidebarBody(false)}
        </div>
      </motion.aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="relative z-10 w-[276px] max-w-[85vw] h-full border-r border-sidebar-border shadow-2xl"
          >
            {renderSidebarBody(true)}
          </motion.aside>
        </div>
      )}
    </TooltipProvider>
  );
}
