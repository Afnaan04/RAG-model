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
    const msg =
      error.response?.data?.error?.message ??
      error.message ??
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

export const chatApi = {
  send: async (
    message: string,
    sessionId: string,
    namespace?: string,
  ): Promise<ChatResponse> => {
    const { data } = await api.post<ApiResponse<ChatResponse>>("/api/chat", {
      message,
      sessionId,
      namespace,
    });
    return data.data!;
  },

  getSessions: async (): Promise<ChatSession[]> => {
    const { data } =
      await api.get<ApiResponse<ChatSession[]>>("/api/chat/sessions");
    return data.data ?? [];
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
  check: async (): Promise<{ status: string }> => {
    const { data } = await api.get<ApiResponse<{ status: string }>>("/health");
    return data.data!;
  },
};

export default api;
