import { useQuery } from "@tanstack/react-query";
import { fetchApiHealth } from "@/services/healthService";

export function useHealthCheck(enabled = false) {
  return useQuery({
    queryKey: ["system", "health"],
    queryFn: fetchApiHealth,
    enabled,
    retry: 1,
    staleTime: 30_000,
  });
}
