import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

const CATEGORIES = [
  { key: "고민", color: "#ef4444", label: "고민" },
  { key: "질문", color: "#3b82f6", label: "질문" },
  { key: "연애", color: "#ec4899", label: "연애" },
  { key: "지역", color: "#10b981", label: "지역" },
  { key: "상병", color: "#f59e0b", label: "상병" },
  { key: "학업", color: "#8b5cf6", label: "학업" },
  { key: "진로", color: "#06b6d4", label: "진로" },
  { key: "기타", color: "#6b7280", label: "기타" },
];

export default function ConversationAnalytics() {
  const [, setLocation] = useLocation();
  const [periodType, setPeriodType] = useState<"week" | "month">("month");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // 분석 결과 조회
  const { data: analyticsData, refetch } = useQuery<any>({
    queryKey: [`/api/conversation-analytics?periodType=${periodType}`],
    enabled: false,
  });

  // 분석 시작
  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    
    try {
      // 기간 계산
      const now = new Date();
      const periods = periodType === "week" ? 12 : 6; // 주: 12주, 월: 6개월
      
      for (let i = 0; i < periods; i++) {
        const periodEnd = new Date(now);
        const periodStart = new Date(now);
        
        if (periodType === "week") {
          periodEnd.setDate(now.getDate() - (i * 7));
          periodStart.setDate(periodEnd.getDate() - 7);
        } else {
          periodEnd.setMonth(now.getMonth() - i);
          periodStart.setMonth(periodEnd.getMonth() - 1);
        }
        
        // 분석 API 호출
        const response = await fetch("/api/conversation-analytics/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            periodType,
            periodStart: periodStart.toISOString(),
            periodEnd: periodEnd.toISOString(),
          }),
        });
        
        if (!response.ok) {
          throw new Error(`Analysis failed: ${response.statusText}`);
        }
      }
      
      // 분석 완료 후 결과 조회
      await refetch();
    } catch (error) {
      console.error("분석 오류:", error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 차트 데이터 변환
  const chartData = (analyticsData?.analytics ?? []).map((item: any) => {
    const date = new Date(item.periodStart);
    const label = periodType === "week"
      ? `${date.getMonth() + 1}/${date.getDate()}`
      : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    
    return {
      period: label,
      ...item.categoryData,
    };
  }).reverse();

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900">
      <header className="sticky top-0 z-10 flex items-center gap-2 p-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setLocation("/agent-management")}
          className="rounded-full"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          고민 및 질문 분석
        </h1>
      </header>

      <main className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <h2 className="text-lg font-medium mb-4 text-gray-900 dark:text-gray-100">
              분석 설정
            </h2>
            
            <div className="flex items-center gap-4 mb-4">
              <label className="text-sm text-gray-700 dark:text-gray-300">분석 기간:</label>
              <div className="flex gap-2">
                <Button
                  variant={periodType === "week" ? "default" : "outline"}
                  onClick={() => setPeriodType("week")}
                  disabled={isAnalyzing}
                >
                  주간
                </Button>
                <Button
                  variant={periodType === "month" ? "default" : "outline"}
                  onClick={() => setPeriodType("month")}
                  disabled={isAnalyzing}
                >
                  월간
                </Button>
              </div>
            </div>

            <Button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="w-full sm:w-auto"
            >
              {isAnalyzing ? "분석 중..." : "대화 분석 시작"}
            </Button>
          </div>

          {chartData.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-medium mb-4 text-gray-900 dark:text-gray-100">
                카테고리별 대화 분포
              </h2>
              
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="period"
                      tick={{ fill: "#6b7280" }}
                      label={{ value: "기간", position: "insideBottom", offset: -5 }}
                    />
                    <YAxis
                      tick={{ fill: "#6b7280" }}
                      label={{ value: "비율 (%)", angle: -90, position: "insideLeft" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f2937",
                        border: "1px solid #374151",
                        borderRadius: "0.5rem",
                        color: "#f9fafb",
                      }}
                    />
                    <Legend />
                    {CATEGORIES.map((category) => (
                      <Line
                        key={category.key}
                        type="monotone"
                        dataKey={category.key}
                        stroke={category.color}
                        strokeWidth={2}
                        name={category.label}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {chartData.length === 0 && !isAnalyzing && (
            <div className="bg-white dark:bg-gray-800 rounded-lg p-12 text-center shadow-sm border border-gray-200 dark:border-gray-700">
              <p className="text-gray-500 dark:text-gray-400">
                분석 결과가 없습니다. "대화 분석 시작" 버튼을 눌러 분석을 시작하세요.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
