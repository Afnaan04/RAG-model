import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { settingsApi } from "../api/client";
import { Settings } from "../types";

export const SETTINGS_KEY = ["settings"] as const;

export function useSettings(): ReturnType<typeof useQuery<Settings>> {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: settingsApi.get,
    staleTime: 60_000,
  });
}

export function useUpdateSettings(): ReturnType<
  typeof useMutation<Settings, Error, Partial<Settings>>
> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: settingsApi.update,
    onSuccess: (updated) => {
      queryClient.setQueryData(SETTINGS_KEY, updated);
    },
  });
}
