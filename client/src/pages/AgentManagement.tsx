import { useState, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, X, User, GraduationCap, Code, Bot, FlaskRound } from "lucide-react";
import type { GroupChatWithDetails } from "@/types/agent";

type RelationshipType = "친구" | "연인" | "가족" | "동료" | "선배" | "후배" | "선생님" | "학생" | "상사" | "부하" | "어시스턴트";

const RELATIONSHIP_TYPES: RelationshipType[] = [
  "친구", "연인", "가족", "동료", "선배", "후배", 
  "선생님", "학생", "상사", "부하", "어시스턴트"
];

// Icon mapping for agent icons
const iconMap: Record<string, any> = {
  "fas fa-graduation-cap": GraduationCap,
  "fas fa-code": Code,
  "fas fa-robot": Bot,
  "fas fa-user": User,
  "fas fa-flask": FlaskRound,
};

export default function AgentManagement() {
  const { groupChatId } = useParams();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [selectedAgentToAdd, setSelectedAgentToAdd] = useState("");
  const [agentRelationships, setAgentRelationships] = useState<Record<number, RelationshipType>>({});
  const [pendingRelationshipUpdates, setPendingRelationshipUpdates] = useState<Record<number, boolean>>({});

  // 그룹 채팅 정보 조회
  const { data: groupChat } = useQuery<GroupChatWithDetails>({
    queryKey: [`/api/group-chats/${groupChatId}`],
  });

  // 사용 가능한 에이전트 목록 조회
  const { data: availableAgents = [] } = useQuery({
    queryKey: ['/api/agents/public'],
  });

  // 에이전트 제거 뮤테이션
  const removeAgentMutation = useMutation({
    mutationFn: async (agentId: number) => {
      const response = await fetch(`/api/group-chats/${groupChatId}/agents/${agentId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to remove agent');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "에이전트 제거 완료",
        description: "그룹 채팅에서 에이전트가 제거되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/group-chats/${groupChatId}`] });
    },
    onError: () => {
      toast({
        title: "에이전트 제거 실패",
        description: "에이전트 제거 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 에이전트 추가 뮤테이션
  const addAgentMutation = useMutation({
    mutationFn: async (agentId: number) => {
      const response = await fetch(`/api/group-chats/${groupChatId}/agents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId }),
      });
      if (!response.ok) throw new Error('Failed to add agent');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "에이전트 추가 완료",
        description: "그룹 채팅에 에이전트가 추가되었습니다.",
      });
      setSelectedAgentToAdd("");
      queryClient.invalidateQueries({ queryKey: [`/api/group-chats/${groupChatId}`] });
    },
    onError: () => {
      toast({
        title: "에이전트 추가 실패",
        description: "에이전트 추가 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 관계 업데이트 뮤테이션
  const updateRelationshipMutation = useMutation({
    mutationFn: async ({ agentId, relationship }: { agentId: number; relationship: RelationshipType }) => {
      const response = await fetch(`/api/group-chats/${groupChatId}/agents/${agentId}/relationship`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relationship }),
      });
      if (!response.ok) throw new Error('Failed to update relationship');
      return response.json();
    },
    onSuccess: (_, variables) => {
      toast({
        title: "관계 설정 완료",
        description: "에이전트와의 관계가 업데이트되었습니다.",
      });
      setPendingRelationshipUpdates(prev => ({
        ...prev,
        [variables.agentId]: false
      }));
      queryClient.invalidateQueries({ queryKey: [`/api/group-chats/${groupChatId}`] });
    },
    onError: () => {
      toast({
        title: "관계 설정 실패",
        description: "관계 설정 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleRelationshipChange = (agentId: number, relationship: RelationshipType) => {
    setAgentRelationships(prev => ({
      ...prev,
      [agentId]: relationship
    }));
    setPendingRelationshipUpdates(prev => ({
      ...prev,
      [agentId]: true
    }));
  };

  const saveRelationshipChange = (agentId: number) => {
    const relationship = agentRelationships[agentId];
    if (relationship) {
      updateRelationshipMutation.mutate({ agentId, relationship });
    }
  };

  const handleGoBack = () => {
    setLocation(`/group-chat/${groupChatId}`);
  };

  if (!groupChat) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* 헤더 */}
      <div className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGoBack}
                className="p-2"
                data-testid="button-back"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                에이전트 관리
              </h1>
            </div>
          </div>
        </div>
      </div>

      {/* 메인 콘텐츠 */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 space-y-6">
          {/* 현재 참여 중인 에이전트들 */}
          <div>
            <h3 className="text-lg font-medium mb-4 text-gray-900 dark:text-gray-100">참여 중인 에이전트</h3>
            <div className="space-y-4">
              {groupChat?.agents?.map((groupAgent: any) => (
                <div key={groupAgent.agentId} className="p-4 border border-gray-200 dark:border-gray-600 rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div 
                        className={`w-10 h-10 rounded-full flex items-center justify-center overflow-hidden text-white ${
                          groupAgent.agent?.backgroundColor || 'bg-blue-500'
                        }`}
                      >
                        {(groupAgent.agent?.isCustomIcon && groupAgent.agent?.icon?.startsWith('/uploads/')) ? (
                          <>
                            <img 
                              src={groupAgent.agent.icon} 
                              alt={`${groupAgent.agent.name} icon`}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                const fallbackIcon = target.parentElement?.querySelector('.fallback-icon') as HTMLElement;
                                target.style.display = 'none';
                                if (fallbackIcon) {
                                  fallbackIcon.style.display = 'block';
                                }
                              }}
                            />
                            {(() => {
                              const IconComponent = iconMap[groupAgent.agent?.icon || ''] || User;
                              return <IconComponent className="fallback-icon text-white w-5 h-5" style={{ display: 'none' }} />;
                            })()}
                          </>
                        ) : (
                          (() => {
                            const IconComponent = iconMap[groupAgent.agent?.icon || ''] || User;
                            return <IconComponent className="text-white w-5 h-5" />;
                          })()
                        )}
                      </div>
                      <span className="font-medium text-gray-900 dark:text-gray-100">{groupAgent.agent?.name}</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeAgentMutation.mutate(groupAgent.agentId)}
                      disabled={removeAgentMutation.isPending}
                      data-testid={`button-remove-agent-${groupAgent.agentId}`}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  {/* 관계 설정 */}
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 dark:text-gray-400 min-w-fit">나와의 관계:</span>
                    <Select 
                      value={agentRelationships[groupAgent.agentId] || "어시스턴트"}
                      onValueChange={(value) => handleRelationshipChange(groupAgent.agentId, value as RelationshipType)}
                    >
                      <SelectTrigger className="flex-1 max-w-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RELATIONSHIP_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {pendingRelationshipUpdates[groupAgent.agentId] && (
                      <Button
                        size="sm"
                        onClick={() => saveRelationshipChange(groupAgent.agentId)}
                        disabled={updateRelationshipMutation.isPending}
                        data-testid={`button-save-relationship-${groupAgent.agentId}`}
                      >
                        저장
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              
              {!groupChat?.agents?.length && (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  참여 중인 에이전트가 없습니다.
                </div>
              )}
            </div>
          </div>

          {/* 에이전트 추가 */}
          <div>
            <h3 className="text-lg font-medium mb-4 text-gray-900 dark:text-gray-100">에이전트 추가</h3>
            <div className="flex gap-3">
              <Select value={selectedAgentToAdd} onValueChange={setSelectedAgentToAdd}>
                <SelectTrigger className="flex-1 max-w-xs">
                  <SelectValue placeholder="추가할 에이전트 선택" />
                </SelectTrigger>
                <SelectContent>
                  {(Array.isArray(availableAgents) ? availableAgents : [])
                    .filter((agent: any) => !groupChat?.agents?.some((ga: any) => ga.agentId === agent.id))
                    .map((agent: any) => (
                      <SelectItem key={agent.id} value={agent.id.toString()}>
                        {agent.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <Button
                onClick={() => selectedAgentToAdd && addAgentMutation.mutate(parseInt(selectedAgentToAdd))}
                disabled={!selectedAgentToAdd || addAgentMutation.isPending}
                data-testid="button-add-agent"
              >
                {addAgentMutation.isPending ? "추가 중..." : "추가"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}