import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  const [selectedConversationId, setSelectedConversationId] = useState<string>("");
  const [periodType, setPeriodType] = useState<"week" | "month">("month");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // 대화방 목록 조회
  const { data: conversations } = useQuery<any[]>({
    queryKey: ["/api/conversations"],
  });
  
  // 분석 결과 조회
  const { data: analyticsData, refetch } = useQuery<any>({
    queryKey: [`/api/conversation-analytics?periodType=${periodType}`],
    enabled: false,
  });

  // 대화방별 증분 분석 시작
  const handleAnalyze = async () => {
    if (!selectedConversationId) {
      alert("대화방을 선택해주세요.");
      return;
    }
    
    setIsAnalyzing(true);
    
    try {
      // 기간 계산 - 정규화된 날짜 사용 (일관성 보장)
      const now = new Date();
      const periods = periodType === "week" ? 12 : 6; // 주: 12주, 월: 6개월
      
      for (let i = 0; i < periods; i++) {
        let periodStart: Date;
        let periodEnd: Date;
        
        if (periodType === "week") {
          // ISO 주 시작 (월요일 00:00:00 ~ 일요일 23:59:59)
          const targetDate = new Date(now);
          targetDate.setDate(now.getDate() - (i * 7));
          const dayOfWeek = targetDate.getDay();
          const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // 일요일=0이면 6일 전, 아니면 (요일-1)일 전
          
          // 해당 주의 월요일 00:00:00
          periodStart = new Date(targetDate);
          periodStart.setDate(targetDate.getDate() - daysFromMonday);
          periodStart.setHours(0, 0, 0, 0);
          
          // 해당 주의 일요일 23:59:59
          periodEnd = new Date(periodStart);
          periodEnd.setDate(periodStart.getDate() + 6);
          periodEnd.setHours(23, 59, 59, 999);
        } else {
          // 월 시작/끝 (1일 00:00:00 ~ 말일 23:59:59)
          const year = now.getFullYear();
          const month = now.getMonth() - i;
          
          periodStart = new Date(year, month, 1, 0, 0, 0, 0);
          periodEnd = new Date(year, month + 1, 0, 23, 59, 59, 999);
        }
        
        // 대화방별 증분 분석 API 호출
        const response = await fetch("/api/conversation-analytics/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            conversationId: parseInt(selectedConversationId),
            periodType,
            periodStart: periodStart.toISOString(),
            periodEnd: periodEnd.toISOString(),
          }),
        });
        
        if (!response.ok) {
          const error = await response.json();
          console.error("분석 실패:", error);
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

  // 차트 데이터 변환 - 선택한 대화방 데이터만 필터링
  const chartData = (analyticsData?.analytics ?? [])
    .filter((item: any) => item.conversationId === parseInt(selectedConversationId))
    .map((item: any) => {
      const date = new Date(item.periodStart);
      const label = periodType === "week"
        ? `${date.getMonth() + 1}/${date.getDate()}`
        : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      return {
        period: label,
        ...item.categoryData,
      };
    })
    .reverse();

  // 선택한 대화방 정보
  const selectedConversation = conversations?.find(
    (conv: any) => conv.id.toString() === selectedConversationId
  );

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900">
      {/* 모바일 최적화 헤더 */}
      <header className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setLocation("/management")}
          className="rounded-full"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          고민 및 질문 분석
        </h1>
      </header>

      <main className="flex-1 overflow-y-auto p-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {/* 대화방 선택 */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              분석할 대화방 선택
            </label>
            <Select value={selectedConversationId} onValueChange={setSelectedConversationId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="대화방을 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                {conversations?.map((conv: any) => (
                  <SelectItem key={conv.id} value={conv.id.toString()}>
                    {conv.agentName || `대화방 ${conv.id}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 분석 컨트롤 */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-3">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">분석 기간</label>
              <div className="flex gap-2">
                <Button
                  variant={periodType === "week" ? "default" : "outline"}
                  onClick={() => setPeriodType("week")}
                  disabled={isAnalyzing}
                  size="sm"
                >
                  주간
                </Button>
                <Button
                  variant={periodType === "month" ? "default" : "outline"}
                  onClick={() => setPeriodType("month")}
                  disabled={isAnalyzing}
                  size="sm"
                >
                  월간
                </Button>
              </div>
            </div>

            <Button
              onClick={handleAnalyze}
              disabled={isAnalyzing || !selectedConversationId}
              className="w-full"
            >
              {isAnalyzing ? "분석 중..." : "대화 분석 시작"}
            </Button>
            
            {selectedConversation && (
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 text-center">
                💡 이미 분석된 데이터는 건너뛰고 새로운 메시지만 분석합니다
              </p>
            )}
          </div>

          {/* 차트 영역 */}
          {chartData.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700">
              <h2 className="text-base font-medium mb-2 text-gray-900 dark:text-gray-100">
                {selectedConversation?.agentName} - 카테고리별 대화 분포 (%)
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                대화방별 시간대별 카테고리 분석 결과
              </p>
              
              {/* 모바일 최적화된 차트 */}
              <div className="h-[350px] sm:h-[450px] -mx-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart 
                    data={chartData}
                    margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="period"
                      tick={{ fill: "#6b7280", fontSize: 12 }}
                      tickMargin={10}
                    />
                    <YAxis
                      tick={{ fill: "#6b7280", fontSize: 12 }}
                      tickMargin={5}
                      domain={[0, 100]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f2937",
                        border: "1px solid #374151",
                        borderRadius: "0.5rem",
                        color: "#f9fafb",
                        fontSize: "13px",
                      }}
                      formatter={(value: any) => `${value}%`}
                    />
                    <Legend 
                      wrapperStyle={{ fontSize: "13px" }}
                      iconSize={12}
                    />
                    {CATEGORIES.map((category) => (
                      <Line
                        key={category.key}
                        type="monotone"
                        dataKey={category.key}
                        stroke={category.color}
                        strokeWidth={2}
                        name={category.label}
                        dot={{ r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 빈 상태 */}
          {chartData.length === 0 && !isAnalyzing && selectedConversationId && (
            <div className="bg-white dark:bg-gray-800 rounded-lg p-8 text-center shadow-sm border border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                분석 결과가 없습니다.<br />
                위에서 "대화 분석 시작" 버튼을 눌러주세요.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
