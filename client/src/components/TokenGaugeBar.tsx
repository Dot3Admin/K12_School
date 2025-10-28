import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Zap, TrendingUp, DollarSign, Activity } from "lucide-react";

interface TokenStats {
  totalTokens: number;
  totalCost: number;
  promptTokens: number;
  completionTokens: number;
  requestCount: number;
}

interface TokenGaugeBarProps {
  limit?: number;
  period?: number;
}

export function TokenGaugeBar({ limit = 1000000, period = 24 }: TokenGaugeBarProps) {
  const [showCriticalHit, setShowCriticalHit] = useState(false);
  const [lastTokenCount, setLastTokenCount] = useState(0);

  const { data: stats, isLoading } = useQuery<TokenStats>({
    queryKey: ["/api/admin/token-stats", period],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (period) params.append("period", period.toString());
      const res = await fetch(`/api/admin/token-stats?${params}`);
      if (!res.ok) throw new Error("Failed to fetch token stats");
      return res.json();
    },
    refetchInterval: 5000,
  });

  const totalTokens = stats?.totalTokens || 0;
  const percentage = Math.min((totalTokens / limit) * 100, 100);
  const totalCost = Number(stats?.totalCost) || 0;

  useEffect(() => {
    if (totalTokens > lastTokenCount) {
      const tokenDiff = totalTokens - lastTokenCount;
      if (tokenDiff > 1000) {
        setShowCriticalHit(true);
        setTimeout(() => setShowCriticalHit(false), 2000);
      }
    }
    setLastTokenCount(totalTokens);
  }, [totalTokens]);

  const getBarColor = () => {
    if (percentage >= 90) return "bg-red-500";
    if (percentage >= 75) return "bg-orange-500";
    if (percentage >= 50) return "bg-yellow-500";
    return "bg-green-500";
  };

  const getGlowColor = () => {
    if (percentage >= 90) return "shadow-red-500/50";
    if (percentage >= 75) return "shadow-orange-500/50";
    if (percentage >= 50) return "shadow-yellow-500/50";
    return "shadow-green-500/50";
  };

  const shouldBlink = percentage >= 75;

  if (isLoading) {
    return (
      <div className="w-full bg-gray-100 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 animate-pulse">
        <div className="h-12 md:h-10" />
      </div>
    );
  }

  return (
    <div className="relative w-full bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 border-b border-gray-700 shadow-lg">
      {showCriticalHit && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div className="text-yellow-400 font-bold text-xl animate-bounce">
            🔥 Critical Token!
          </div>
        </div>
      )}

      <div className="max-w-full mx-auto px-3 py-2 md:py-1.5">
        <div className="flex items-center gap-3 md:gap-4">
          <div className="flex items-center gap-1.5 min-w-fit">
            <Zap className="w-4 h-4 text-yellow-400" />
            <span className="text-xs font-semibold text-white hidden md:inline">
              LoBo 토큰
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="relative h-6 bg-gray-700 rounded-full overflow-hidden shadow-inner">
              <div
                className={`absolute inset-y-0 left-0 ${getBarColor()} ${
                  shouldBlink ? "animate-pulse" : ""
                } transition-all duration-500 ease-out shadow-lg ${getGlowColor()}`}
                style={{ width: `${percentage}%` }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xs font-bold text-white drop-shadow-md z-10">
                  {percentage.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-3 text-xs text-gray-300 min-w-fit">
            <div className="hidden md:flex items-center gap-1">
              <Activity className="w-3 h-3 text-blue-400" />
              <span className="font-mono">{totalTokens.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1">
              <DollarSign className="w-3 h-3 text-green-400" />
              <span className="font-mono">${totalCost.toFixed(4)}</span>
            </div>
            <div className="hidden lg:flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-purple-400" />
              <span>{stats?.requestCount || 0} 요청</span>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
        .animate-shimmer {
          animation: shimmer 2s infinite;
        }
      `}</style>
    </div>
  );
}
