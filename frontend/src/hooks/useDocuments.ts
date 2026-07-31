import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { documentsApi } from "../api/client";
import { Document, Statistics } from '../types';

export const DOCUMENTS_KEY = ["documents"] as const;
export const STATISTICS_KEY = ["statistics"] as const;

export function useDocuments(
  namespace?: string,
): ReturnType<typeof useQuery<Document[]>> {
  return useQuery({
    queryKey: [...DOCUMENTS_KEY, namespace],
    queryFn: () => documentsApi.list(namespace),
    staleTime: 30_000,
  });
}

export function useStatistics(): ReturnType<typeof useQuery<Statistics>> {
  return useQuery({
    queryKey: STATISTICS_KEY,
    queryFn: () => documentsApi.getStatistics(),
    staleTime: 60_000,
  });
}

export function useDeleteDocument(): ReturnType<
  typeof useMutation<void, Error, string>
> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => documentsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: STATISTICS_KEY });
    },
  });
}

export function useUploadDocuments(): ReturnType<
  typeof useMutation<
    Awaited<ReturnType<typeof documentsApi.upload>>,
    Error,
    { files: File[]; namespace: string; onProgress?: (p: number) => void }
  >
> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ files, namespace, onProgress }) =>
      documentsApi.upload(files, namespace, onProgress),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: STATISTICS_KEY });
    },
  });
}
