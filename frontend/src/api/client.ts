import axios, { AxiosInstance, AxiosError } from "axios";
import {
  ChatResponse,
  Document,
  Settings,
  Statistics,
  UploadResult,
  ChatSession,
  ApiResponse,
} from "../types";

// @ts-expect-error Vite environment variables are injected at build time
const BASE_URL = import.meta.env.VITE_API_URL ?? "";

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: { "Content-Type": "application/json" },
});

// Response interceptor — unwrap data or throw
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse>) => {
    const serverMessage = error.response?.data?.error?.message;
    const msg =
      serverMessage ??
      (error.code === "ECONNABORTED"
        ? "Request timed out while processing the document. Please try again."
        : !error.response
          ? "Unable to reach the Knowlix AI backend server. Please verify it is running."
          : error.message) ??
      "An error occurred";
    return Promise.reject(new Error(msg));
  },
);

// ─── Documents ─────────────────────────────────────────────────────────────

export const documentsApi = {
  list: async (namespace?: string): Promise<Document[]> => {
    const params = namespace ? { namespace } : {};
    const { data } = await api.get<ApiResponse<Document[]>>("/api/documents", {
      params,
    });
    return data.data ?? [];
  },

  get: async (id: string): Promise<Document> => {
    const { data } = await api.get<ApiResponse<Document>>(
      `/api/documents/${id}`,
    );
    return data.data!;
  },

  upload: async (
    files: File[],
    namespace: string,
    onProgress?: (progress: number) => void,
  ): Promise<UploadResult> => {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    formData.append("namespace", namespace);

    const { data } = await api.post<ApiResponse<UploadResult>>(
      "/api/documents/upload",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 180000,
        onUploadProgress: (e) => {
          if (e.total) onProgress?.(Math.round((e.loaded / e.total) * 100));
        },
      },
    );
    return data.data!;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/api/documents/${id}`);
  },

  getStatistics: async (): Promise<Statistics> => {
    const { data } = await api.get<ApiResponse<Statistics>>(
      "/api/documents/statistics",
    );
    return data.data!;
  },
};

// ─── Chat ──────────────────────────────────────────────────────────────────

export interface SessionHistoryResponse {
  sessionId: string;
  documentIds?: string[];
  messages: Array<{
    role: "user" | "assistant" | "system";
    content: string;
    timestamp: string;
  }>;
}

export const chatApi = {
  send: async (
    message: string,
    sessionId: string,
    namespace?: string,
    documentIds?: string[],
  ): Promise<ChatResponse> => {
    const { data } = await api.post<ApiResponse<ChatResponse>>("/api/chat", {
      message,
      sessionId,
      namespace,
      ...(documentIds && documentIds.length > 0 ? { documentIds } : {}),
    });
    return data.data!;
  },

  getSessions: async (): Promise<ChatSession[]> => {
    const { data } =
      await api.get<ApiResponse<ChatSession[]>>("/api/chat/sessions");
    return data.data ?? [];
  },

  getSession: async (sessionId: string): Promise<SessionHistoryResponse> => {
    const { data } = await api.get<ApiResponse<SessionHistoryResponse>>(
      `/api/chat/sessions/${sessionId}`,
    );
    return data.data!;
  },

  deleteSession: async (sessionId: string): Promise<void> => {
    await api.delete(`/api/chat/sessions/${sessionId}`);
  },
};

// ─── Settings ──────────────────────────────────────────────────────────────

export const settingsApi = {
  get: async (): Promise<Settings> => {
    const { data } = await api.get<ApiResponse<Settings>>("/api/settings");
    return data.data!;
  },

  update: async (settings: Partial<Settings>): Promise<Settings> => {
    const { data } = await api.put<ApiResponse<Settings>>(
      "/api/settings",
      settings,
    );
    return data.data!;
  },
};

// ─── Health ────────────────────────────────────────────────────────────────

export const healthApi = {
  check: async (): Promise<{
    status: string;
    app?: string;
    version?: string;
    environment?: string;
    uptime?: number;
  }> => {
    const { data } = await api.get<
      ApiResponse<{
        status: string;
        app?: string;
        version?: string;
        environment?: string;
        uptime?: number;
      }>
    >("/health");
    return data.data!;
  },
};

export default api;
