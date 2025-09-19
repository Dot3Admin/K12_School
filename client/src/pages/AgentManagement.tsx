import { useState, useMemo } from "react";
import * as React from "react";
import { useParams, useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { ArrowLeft, X, User, GraduationCap, Code, Bot, FlaskRound, Edit, Upload } from "lucide-react";
import type { GroupChatWithDetails } from "@/types/agent";
import { RelationshipType, RELATIONSHIP_TYPES } from "@shared/schema";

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
  const { user } = useAuth();
  
  const [selectedAgentToAdd, setSelectedAgentToAdd] = useState("");
  const [agentRelationships, setAgentRelationships] = useState<Record<number, RelationshipType>>({});
  const [pendingRelationshipUpdates, setPendingRelationshipUpdates] = useState<Record<number, boolean>>({});
  
  // 편집 모달 상태
  const [editingAgent, setEditingAgent] = useState<any>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    persona: "",
    model: "",
    files: [] as File[]
  });

  // 그룹 채팅 정보 조회
  const { data: groupChat } = useQuery<GroupChatWithDetails>({
    queryKey: [`/api/group-chats/${groupChatId}`],
  });

  // 사용 가능한 에이전트 목록 조회
  const { data: availableAgents = [] } = useQuery({
    queryKey: ['/api/agents/public'],
  });

  // 그룹 채팅의 각 에이전트와의 현재 관계 조회
  React.useEffect(() => {
    if (!groupChat?.agents || !user) return;

    const loadRelationships = async () => {
      const relationships: Record<number, RelationshipType> = {};
      
      for (const groupAgent of groupChat.agents) {
        try {
          // 각 에이전트와의 대화를 조회해서 관계 정보 가져오기
          const response = await fetch('/api/conversations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ agentId: groupAgent.agentId }),
          });
          
          if (response.ok) {
            const conversation = await response.json();
            if (conversation.relationshipType) {
              relationships[groupAgent.agentId] = conversation.relationshipType as RelationshipType;
            } else {
              relationships[groupAgent.agentId] = "어시스턴트"; // 기본값
            }
          }
        } catch (error) {
          console.error(`Failed to load relationship for agent ${groupAgent.agentId}:`, error);
          relationships[groupAgent.agentId] = "어시스턴트"; // 기본값
        }
      }
      
      setAgentRelationships(relationships);
    };

    loadRelationships();
  }, [groupChat?.agents, user]);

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
      // 관계 정보도 업데이트된 값으로 설정
      setAgentRelationships(prev => ({
        ...prev,
        [variables.agentId]: variables.relationship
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

  // 에이전트 편집 핸들러들
  const handleEditAgent = (agent: any) => {
    setEditingAgent(agent);
    setEditForm({
      name: agent.name || "",
      persona: "",  // 추가 설정이므로 빈 값으로 시작
      model: agent.llmModel || agent.model || "gpt-4",  // llmModel 우선 사용
      files: []
    });
    setShowEditModal(true);
  };

  const handleEditFormSubmit = async () => {
    if (!editingAgent || !editForm.name.trim()) return;

    try {
      const formData = new FormData();
      
      // 이름은 항상 전송 (필수 필드)
      formData.append('name', editForm.name);
      
      // 페르소나는 비어있지 않을 때만 전송
      if (editForm.persona.trim()) {
        formData.append('persona', editForm.persona);
      }
      
      // 모델은 기존 값과 다를 때만 전송
      const currentModel = editingAgent.llmModel || editingAgent.model || "gpt-4";
      if (editForm.model !== currentModel) {
        formData.append('model', editForm.model);
      }
      
      // 파일들 추가
      editForm.files.forEach((file) => {
        formData.append('files', file);
      });

      const response = await fetch(`/api/agents/${editingAgent.id}`, {
        method: 'PATCH',
        body: formData,
      });

      if (!response.ok) throw new Error('Failed to update agent');

      toast({
        title: "에이전트 수정 완료",
        description: "에이전트 정보가 성공적으로 업데이트되었습니다.",
      });

      setShowEditModal(false);
      setEditingAgent(null);
      queryClient.invalidateQueries({ queryKey: [`/api/group-chats/${groupChatId}`] });
    } catch (error) {
      toast({
        title: "에이전트 수정 실패",
        description: "에이전트 수정 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setEditForm(prev => ({
        ...prev,
        files: Array.from(e.target.files || [])
      }));
    }
  };

  const handleGoBack = () => {
    setLocation(`/group-chat/${groupChatId}`);
  };

  // 사용자가 만든 에이전트인지 확인하는 함수
  const isUserCreatedAgent = (agent: any) => {
    return user && agent.creatorId === user.id;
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
                    <div className="flex items-center gap-2">
                      {/* 사용자가 만든 에이전트인 경우에만 편집 버튼 표시 */}
                      {isUserCreatedAgent(groupAgent.agent) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditAgent(groupAgent.agent)}
                          data-testid={`button-edit-agent-${groupAgent.agentId}`}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                      )}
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

      {/* 편집 모달 */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>에이전트 편집</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {/* 이름 */}
            <div>
              <Label htmlFor="agent-name">이름</Label>
              <Input
                id="agent-name"
                value={editForm.name}
                onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="에이전트 이름을 입력하세요"
                data-testid="input-agent-name"
              />
            </div>

            {/* 페르소나 */}
            <div>
              <Label htmlFor="agent-persona">페르소나 (추가 설정)</Label>
              <Textarea
                id="agent-persona"
                value={editForm.persona}
                onChange={(e) => setEditForm(prev => ({ ...prev, persona: e.target.value }))}
                placeholder="기존 설정에 추가할 성격이나 역할을 입력하세요. 기존 설정은 유지되며 여기에 입력한 내용이 추가됩니다."
                rows={4}
                data-testid="textarea-agent-persona"
              />
              <p className="text-sm text-gray-500 mt-1">
                💡 기존 에이전트 설정은 유지되며, 여기에 입력한 내용이 추가로 적용됩니다.
              </p>
            </div>

            {/* LLM 모델 */}
            <div>
              <Label htmlFor="agent-model">LLM 모델</Label>
              <Select
                value={editForm.model}
                onValueChange={(value) => setEditForm(prev => ({ ...prev, model: value }))}
              >
                <SelectTrigger data-testid="select-agent-model">
                  <SelectValue placeholder="모델을 선택하세요" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gpt-4">GPT-4</SelectItem>
                  <SelectItem value="gpt-4-turbo">GPT-4 Turbo</SelectItem>
                  <SelectItem value="gpt-3.5-turbo">GPT-3.5 Turbo</SelectItem>
                  <SelectItem value="claude-3-opus">Claude 3 Opus</SelectItem>
                  <SelectItem value="claude-3-sonnet">Claude 3 Sonnet</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 파일 업로드 */}
            <div>
              <Label htmlFor="agent-files">파일 업로드</Label>
              <div className="flex items-center gap-3">
                <input
                  id="agent-files"
                  type="file"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                  accept=".txt,.doc,.docx,.pdf,.ppt,.pptx"
                  data-testid="input-agent-files"
                />
                <Button
                  variant="outline"
                  onClick={() => document.getElementById('agent-files')?.click()}
                  data-testid="button-file-upload"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  파일 선택
                </Button>
                {editForm.files.length > 0 && (
                  <span className="text-sm text-gray-600">
                    {editForm.files.length}개 파일 선택됨
                  </span>
                )}
              </div>
              {editForm.files.length > 0 && (
                <div className="mt-2 space-y-1">
                  {editForm.files.map((file, index) => (
                    <div key={index} className="text-sm text-gray-600">
                      {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 버튼들 */}
            <div className="flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => setShowEditModal(false)}
                data-testid="button-cancel-edit"
              >
                취소
              </Button>
              <Button
                onClick={handleEditFormSubmit}
                disabled={!editForm.name.trim()}
                data-testid="button-save-edit"
              >
                저장
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}