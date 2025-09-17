import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { 
  ChevronLeft, 
  Search, 
  Plus, 
  X, 
  Check, 
  MessageCircle,
  Users
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Agent } from "@/types/agent";

interface SelectedAgent {
  id: number;
  name: string;
  icon: string;
  backgroundColor: string;
}

interface InviteUser {
  id: string;
  username: string;
  name?: string;
}

export default function CreateGroupChat() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [groupTitle, setGroupTitle] = useState("");
  const [selectedAgents, setSelectedAgents] = useState<SelectedAgent[]>([]);
  const [invitedUsers, setInvitedUsers] = useState<InviteUser[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [emailStatus, setEmailStatus] = useState<"idle" | "checking" | "valid" | "invalid">("idle");
  const [agentSearch, setAgentSearch] = useState("");

  // 사용 가능한 에이전트 목록 조회 (공개/조직 에이전트)
  const { data: agents = [], isLoading: agentsLoading } = useQuery<Agent[]>({
    queryKey: ['/api/agents/public'],
  });

  // 사용자가 볼 수 있는 모든 에이전트 필터링 (기존 agents API에서 이미 필터링됨)
  const availableAgents = agents.filter(agent => 
    !selectedAgents.some(selected => selected.id === agent.id) &&
    agent.name.toLowerCase().includes(agentSearch.toLowerCase())
  );


  // 이메일 검증 뮤테이션
  const checkEmailMutation = useMutation({
    mutationFn: async (email: string) => {
      const response = await fetch(`/api/users/check-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        throw new Error('Failed to check email');
      }
      return response.json();
    },
    onSuccess: (data: any) => {
      if (data.exists && data.user) {
        setEmailStatus("valid");
        // 사용자를 초대 목록에 추가
        const newUser: InviteUser = {
          id: data.user.id,
          username: data.user.username,
          name: data.user.name || data.user.username
        };
        
        // 이미 초대된 사용자인지 확인
        const isAlreadyInvited = invitedUsers.some(u => u.id === newUser.id);
        if (!isAlreadyInvited) {
          setInvitedUsers(prev => [...prev, newUser]);
          setEmailInput("");
          setEmailStatus("idle");
          toast({
            title: "사용자 초대 완료",
            description: `${newUser.name}님을 초대 목록에 추가했습니다.`,
          });
        } else {
          toast({
            title: "이미 초대된 사용자",
            description: "해당 사용자는 이미 초대 목록에 있습니다.",
            variant: "destructive",
          });
        }
      } else {
        setEmailStatus("invalid");
        toast({
          title: "사용자를 찾을 수 없습니다",
          description: "입력한 이메일 주소로 등록된 사용자가 없습니다.",
          variant: "destructive",
        });
      }
    },
    onError: () => {
      setEmailStatus("invalid");
      toast({
        title: "오류 발생",
        description: "이메일 확인 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 그룹 채팅 생성 뮤테이션
  const createGroupChatMutation = useMutation({
    mutationFn: async (data: {
      title: string;
      agentIds: number[];
      userIds: string[];
    }) => {
      const response = await fetch(`/api/group-chats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error('Failed to create group chat');
      }
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "그룹 채팅방 생성 완료",
        description: "새로운 그룹 채팅방이 성공적으로 생성되었습니다.",
      });
      // 그룹 채팅 목록 캐시 무효화
      queryClient.invalidateQueries({ queryKey: ['/api/group-chats'] });
      // 새로 생성된 그룹 채팅방으로 바로 이동
      setLocation(`/group-chat/${data.id}`);
    },
    onError: () => {
      toast({
        title: "생성 실패",
        description: "그룹 채팅방 생성 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleAgentSelect = (agent: Agent) => {
    const selectedAgent: SelectedAgent = {
      id: agent.id,
      name: agent.name,
      icon: agent.icon,
      backgroundColor: agent.backgroundColor,
    };
    setSelectedAgents(prev => [...prev, selectedAgent]);
  };

  const handleAgentRemove = (agentId: number) => {
    setSelectedAgents(prev => prev.filter(agent => agent.id !== agentId));
  };

  const handleEmailCheck = () => {
    if (!emailInput.trim()) return;
    setEmailStatus("checking");
    checkEmailMutation.mutate(emailInput.trim());
  };

  const handleInviteUser = () => {
    // 이메일 검증 및 사용자 추가는 checkEmailMutation의 onSuccess에서 처리됨
    handleEmailCheck();
  };

  const handleUserRemove = (userId: string) => {
    setInvitedUsers(prev => prev.filter(user => user.id !== userId));
  };

  const handleCreateGroupChat = () => {
    // 제목은 선택사항이므로 빈 문자열도 허용
    const data = {
      title: groupTitle.trim(), // 빈 문자열이어도 백엔드에서 자동 생성
      agentIds: selectedAgents.map(agent => agent.id), // 빈 배열이어도 백엔드에서 기본 LLM 추가
      userIds: invitedUsers.map(user => user.id),
    };

    createGroupChatMutation.mutate(data);
  };

  const canCreate = true; // 항상 생성 가능 (백엔드에서 처리)

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      {/* 헤더 */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation("/")}
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" />
              <h1 className="text-lg font-semibold">새 채팅방 만들기</h1>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* 그룹 채팅방 제목 */}
        <Card>
          <CardContent className="p-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                그룹 채팅방 제목 <span className="text-gray-500 font-normal">(선택사항)</span>
              </label>
              <Input
                placeholder="채팅방 제목을 입력하세요 (비워두면 자동 생성됩니다)"
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                className="w-full"
              />
              <p className="text-xs text-gray-500">
                제목을 입력하지 않으면 선택한 챗봇 이름으로 자동 생성됩니다.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 에이전트 선택 */}
        <Card>
          <CardContent className="p-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700">
                  초대할 에이전트 선택 <span className="text-gray-500 font-normal">(선택사항)</span>
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder="에이전트 검색..."
                    value={agentSearch}
                    onChange={(e) => setAgentSearch(e.target.value)}
                    className="pl-10 w-48"
                  />
                </div>
              </div>

              {/* 사용 가능한 에이전트 목록 */}
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {availableAgents.map((agent, index) => (
                  <div
                    key={agent.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => handleAgentSelect(agent)}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-medium"
                        style={{ backgroundColor: agent.backgroundColor }}
                      >
                        {agent.icon === 'fas fa-user' ? '👤' : '🤖'}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">{agent.name}</div>
                        <div className="text-sm text-gray-500 truncate max-w-48">
                          {agent.description}
                        </div>
                      </div>
                    </div>
                    <Button size="sm" variant="outline">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>

              {/* 에이전트 선택이 없을 때 안내 메시지 */}
              {selectedAgents.length === 0 && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-700">
                    💡 에이전트를 선택하지 않으면 <strong>범용 LLM</strong>이 자동으로 추가됩니다.
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 선택된 에이전트 목록 */}
        {selectedAgents.length > 0 && (
          <Card>
            <CardContent className="p-4">
              <div className="space-y-3">
                <label className="text-sm font-medium text-gray-700">
                  선택된 에이전트 ({selectedAgents.length}개)
                </label>
                <div className="flex flex-wrap gap-2">
                  {selectedAgents.map((agent) => (
                    <Badge
                      key={agent.id}
                      variant="secondary"
                      className="flex items-center gap-2 p-2"
                    >
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs"
                        style={{ backgroundColor: agent.backgroundColor }}
                      >
                        {agent.icon === 'fas fa-user' ? '👤' : '🤖'}
                      </div>
                      <span>{agent.name}</span>
                      <X 
                        className="w-4 h-4 cursor-pointer hover:text-red-500" 
                        onClick={() => handleAgentRemove(agent.id)}
                      />
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 참가자 초대 */}
        <Card>
          <CardContent className="p-4">
            <div className="space-y-4">
              <label className="text-sm font-medium text-gray-700">
                참가자 초대
              </label>
              
              <div className="flex gap-2">
                <Input
                  placeholder="학교 이메일을 입력하세요"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    setEmailStatus("idle");
                  }}
                  className="flex-1"
                />
                {emailStatus === "idle" && (
                  <Button 
                    onClick={handleEmailCheck}
                    disabled={!emailInput.trim() || checkEmailMutation.isPending}
                  >
                    {checkEmailMutation.isPending ? "확인 중..." : "확인"}
                  </Button>
                )}
                {emailStatus === "valid" && (
                  <Button onClick={handleInviteUser} className="bg-green-600 hover:bg-green-700">
                    <Check className="w-4 h-4 mr-1" />
                    초대
                  </Button>
                )}
                {emailStatus === "invalid" && (
                  <Button 
                    variant="destructive"
                    onClick={() => {
                      setEmailInput("");
                      setEmailStatus("idle");
                    }}
                  >
                    <X className="w-4 h-4 mr-1" />
                    다시 입력
                  </Button>
                )}
              </div>

              {/* 초대된 사용자 목록 */}
              {invitedUsers.length > 0 && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    초대된 사용자 ({invitedUsers.length}명)
                  </label>
                  <div className="space-y-2">
                    {invitedUsers.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center justify-between p-2 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-gray-500" />
                          <span className="text-sm">{user.name || user.username}</span>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleUserRemove(user.id)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

      </div>

      {/* 하단 고정 버튼 */}
      <div className="flex-shrink-0 bg-white border-t border-gray-200 p-4">
        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => setLocation("/")}
            data-testid="button-cancel-create-group-chat"
          >
            취소
          </Button>
          <Button
            className="flex-1"
            disabled={!canCreate || createGroupChatMutation.isPending}
            onClick={handleCreateGroupChat}
            data-testid="button-create-group-chat"
          >
            {createGroupChatMutation.isPending ? "생성 중..." : "그룹채팅방 만들기"}
          </Button>
        </div>
      </div>
    </div>
  );
}