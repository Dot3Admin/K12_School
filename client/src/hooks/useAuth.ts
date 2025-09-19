import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/queryClient";
import type { User } from "@shared/schema";

export function useAuth() {
  const { data: user, isLoading, error } = useQuery<User | null>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  // 디버깅을 위한 로그
  console.log('[useAuth] isLoading:', isLoading, 'user:', user, 'error:', error);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
  };
}
