import { useState, useRef, useEffect } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { 
  ChevronLeft, 
  Send, 
  Menu,
  Users,
  Settings,
  AtSign
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import type { 
  GroupChatWithDetails, 
  GroupChatMessage, 
  GroupChatAgent 
} from "@/types/agent";

interface MentionSuggestion {
  id: number;
  name: string;
  icon: string;
  backgroundColor: string;
  selected?: boolean;
  order?: number;
}

export default function GroupChat() {
  const { groupChatId } = useParams<{ groupChatId: string }>();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [message, setMessage] = useState("");
  const [showMentionList, setShowMentionList] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [selectedAgents, setSelectedAgents] = useState<MentionSuggestion[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isSendingDisabled, setIsSendingDisabled] = useState(false);
  const [isGroupChatBusy, setIsGroupChatBusy] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 그룹 채팅 정보 조회
  const { data: groupChat, isLoading } = useQuery<GroupChatWithDetails>({
    queryKey: [`/api/group-chats/${groupChatId}`],
    enabled: !!groupChatId,
  });

  // 그룹 채팅 메시지 조회
  const { data: messages = [] } = useQuery<GroupChatMessage[]>({
    queryKey: [`/api/group-chats/${groupChatId}/messages`],
    enabled: !!groupChatId,
    refetchInterval: 2000, // 2초마다 새 메시지 확인
  });

  // 메시지 전송 뮤테이션
  const sendMessageMutation = useMutation({
    mutationFn: async (data: {
      content: string;
      targetAgentIds?: number[];
      replyOrder?: number;
    }) => {
      setIsSendingDisabled(true);
      const response = await fetch(`/api/group-chats/${groupChatId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error('Failed to send message');
      }
      return response.json();
    },
    onSuccess: () => {
      setMessage("");
      setSelectedAgents([]);
      setShowMentionList(false);
      queryClient.invalidateQueries({ queryKey: [`/api/group-chats/${groupChatId}/messages`] });
      // 커서를 입력창으로 돌리기
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    },
    onError: () => {
      toast({
        title: "메시지 전송 실패",
        description: "메시지 전송 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      setIsSendingDisabled(false);
    },
  });

  // SSE 연결 및 그룹 채팅 상태 감지
  useEffect(() => {
    if (!groupChatId) return;

    const eventSource = new EventSource('/events');
    
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'group_chat_status' && data.groupChatId === parseInt(groupChatId)) {
          if (data.status === 'typing_start') {
            setIsGroupChatBusy(true);
            console.log('그룹 채팅에서 챗봇이 응답 중입니다. 전송 버튼을 비활성화합니다.');
          } else if (data.status === 'typing_end') {
            setIsGroupChatBusy(false);
            console.log('챗봇 응답이 완료되었습니다. 전송 버튼을 활성화합니다.');
          }
        }
      } catch (error) {
        console.error('SSE 메시지 파싱 오류:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE 연결 오류:', error);
    };

    return () => {
      eventSource.close();
    };
  }, [groupChatId]);

  // 스크롤을 맨 아래로 (처음 로드 시에는 즉시, 이후에는 부드럽게)
  useEffect(() => {
    if (messages.length > 0) {
      const isFirstLoad = messages.length <= 5; // 처음 로드인지 판단
      messagesEndRef.current?.scrollIntoView({ 
        behavior: isFirstLoad ? "auto" : "smooth" 
      });
    }
  }, [messages]);

  // 페이지 진입 시 즉시 최근 메시지로 스크롤
  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [groupChatId]); // groupChatId가 변경될 때마다 실행

  // @ 멘션 처리
  useEffect(() => {
    const lastAtIndex = message.lastIndexOf('@');
    if (lastAtIndex !== -1 && lastAtIndex === message.length - 1) {
      setShowMentionList(true);
      setMentionQuery("");
    } else if (lastAtIndex !== -1) {
      const query = message.slice(lastAtIndex + 1);
      if (!query.includes(' ')) {
        setShowMentionList(true);
        setMentionQuery(query);
      } else {
        setShowMentionList(false);
      }
    } else {
      setShowMentionList(false);
    }
  }, [message]);

  // 챗봇이 응답 중인지 확인 (메시지 전송 중일 때만 표시)
  useEffect(() => {
    setIsTyping(sendMessageMutation.isPending);
  }, [sendMessageMutation.isPending]);

  if (isLoading || !groupChat) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">로딩 중...</p>
        </div>
      </div>
    );
  }

  const handleMentionSelect = (agent: GroupChatAgent) => {
    const suggestion: MentionSuggestion = {
      id: agent.agentId,
      name: agent.agent?.name || '',
      icon: agent.agent?.icon || '',
      backgroundColor: agent.agent?.backgroundColor || '#666',
    };

    if (groupChat.agents.length === 1) {
      // 챗봇이 1개일 때: 자동으로 이름 붙이고 멘션 목록 숨김
      const newMessage = message.replace(/@[^@]*$/, `@${suggestion.name} `);
      setMessage(newMessage);
      setSelectedAgents([suggestion]);
      setShowMentionList(false);
    } else {
      // 챗봇이 여러 개일 때: 선택 UI 표시
      const existingIndex = selectedAgents.findIndex(s => s.id === suggestion.id);
      if (existingIndex === -1) {
        const newSuggestion = { 
          ...suggestion, 
          selected: true, 
          order: selectedAgents.length + 1 
        };
        setSelectedAgents(prev => [...prev, newSuggestion]);
      } else {
        setSelectedAgents(prev => prev.filter((_, index) => index !== existingIndex));
      }
    }
  };

  const handleSendMessage = () => {
    if (!message.trim() || isSendingDisabled) return;

    let targetAgentIds: number[] = [];
    let replyOrder: number | undefined;

    // @ 멘션 처리
    if (selectedAgents.length > 0) {
      targetAgentIds = selectedAgents.map(agent => agent.id);
      if (selectedAgents.some(agent => agent.order)) {
        replyOrder = Math.min(...selectedAgents.map(agent => agent.order || 999));
      }
    }

    sendMessageMutation.mutate({
      content: message,
      targetAgentIds: targetAgentIds.length > 0 ? targetAgentIds : undefined,
      replyOrder,
    });
  };

  const filteredAgents = groupChat.agents.filter(agent => 
    agent.agent?.name.toLowerCase().includes(mentionQuery.toLowerCase())
  );

  const formatMessageTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('ko-KR', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const isMyMessage = (msg: GroupChatMessage) => {
    return msg.senderId === user?.id;
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* 헤더 */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex-shrink-0 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon">
                <ChevronLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex flex-col">
              <h1 className="text-lg font-semibold">{groupChat.title}</h1>
              <div className="flex items-center gap-1 text-sm text-gray-500">
                <Users className="w-4 h-4" />
                <span>{groupChat.members.length + 1}명</span>
                <span>•</span>
                <span>챗봇 {groupChat.agents.length}개</span>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="icon">
            <Menu className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* 메시지 영역 - 입력 영역 위까지만 스크롤 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-32">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${isMyMessage(msg) ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-[80%] ${isMyMessage(msg) ? 'order-2' : 'order-1'}`}>
              {/* 발신자 이름 (내 메시지가 아닌 경우) */}
              {!isMyMessage(msg) && (
                <div className="text-xs text-gray-500 mb-1 px-2">
                  {msg.agent?.name || msg.sender?.name || msg.sender?.username}
                </div>
              )}
              
              {/* 메시지 내용 */}
              <div
                className={`rounded-2xl px-4 py-2 ${
                  isMyMessage(msg)
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-gray-100 text-gray-900'
                }`}
              >
                <p className="whitespace-pre-wrap">
                  {typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content)}
                </p>
                <div
                  className={`text-xs mt-1 ${
                    isMyMessage(msg) ? 'text-primary-foreground/70' : 'text-gray-500'
                  }`}
                >
                  {formatMessageTime(msg.createdAt)}
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* 타이핑 인디케이터 */}
        {(isTyping || isGroupChatBusy) && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-2xl px-4 py-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                </div>
                {isGroupChatBusy && (
                  <span className="text-xs text-gray-500">챗봇이 답변 중입니다...</span>
                )}
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* 고정된 입력 프레임 컨테이너 */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-20">
        {/* 멘션 제안 목록 */}
        {showMentionList && (
          <div className="border-b border-gray-200 bg-white max-h-40 overflow-y-auto">
            {filteredAgents.map((agent) => (
              <div
                key={agent.id}
                className="flex items-center justify-between p-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100"
                onClick={() => handleMentionSelect(agent)}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm"
                    style={{ backgroundColor: agent.agent?.backgroundColor }}
                  >
                    🤖
                  </div>
                  <span className="font-medium">{agent.agent?.name}</span>
                </div>
                
                {groupChat.agents.length > 1 && (
                  <div className="flex items-center gap-2">
                    {selectedAgents.find(s => s.id === agent.agentId)?.order && (
                      <Badge variant="secondary" className="w-6 h-6 rounded-full p-0 flex items-center justify-center">
                        {selectedAgents.find(s => s.id === agent.agentId)?.order}
                      </Badge>
                    )}
                    <div className={`w-5 h-5 rounded border-2 ${
                      selectedAgents.some(s => s.id === agent.agentId)
                        ? 'bg-primary border-primary'
                        : 'border-gray-300'
                    }`}>
                      {selectedAgents.some(s => s.id === agent.agentId) && (
                        <div className="w-full h-full flex items-center justify-center text-white text-xs">✓</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 선택된 에이전트 표시 */}
        {selectedAgents.length > 0 && (
          <div className="border-b border-gray-200 bg-gray-50 p-2">
            <div className="flex flex-wrap gap-2">
              {selectedAgents
                .sort((a, b) => (a.order || 0) - (b.order || 0))
                .map((agent) => (
                  <Badge key={agent.id} variant="secondary" className="flex items-center gap-1">
                    {agent.order && <span className="text-xs">{agent.order}.</span>}
                    <span>{agent.name}</span>
                  </Badge>
                ))}
            </div>
          </div>
        )}

        {/* 입력 영역 */}
        <div className="p-4">
          <div className="flex items-center gap-2">
            <div className="flex-1 relative">
              <Input
                ref={inputRef}
                placeholder="메시지를 입력하세요... (@로 챗봇 멘션)"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                disabled={isSendingDisabled || isGroupChatBusy}
                className="pr-10"
              />
              {message.includes('@') && (
                <AtSign className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              )}
            </div>
            <Button
              onClick={handleSendMessage}
              disabled={!message.trim() || isSendingDisabled || sendMessageMutation.isPending || isGroupChatBusy}
              size="sm"
              className={isGroupChatBusy ? "opacity-50" : ""}
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}