import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";

type GroupChatWithDetails = {
  id: number;
  title: string;
  visibility: string;
  embedCode: string;
  allowedDomains: string[] | null;
  members: any[];
  agents: any[];
};

type GroupChatMessage = {
  id: number;
  groupChatId: number;
  content: string;
  senderId?: string;
  senderName?: string;
  agentId?: number;
  createdAt: string;
  sender?: any;
  agent?: any;
};

export default function EmbedChat() {
  const { embedCode } = useParams<{ embedCode: string }>();
  const [message, setMessage] = useState("");

  const { data: groupChat, isLoading: isLoadingChat, error: chatError, fetchStatus } = useQuery<GroupChatWithDetails>({
    queryKey: [`/api/embed/${embedCode}`],
    queryFn: async () => {
      const res = await fetch(`/api/embed/${embedCode}`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`${res.status}: ${await res.text() || res.statusText}`);
      }
      return res.json();
    },
    enabled: !!embedCode,
    retry: false,
    staleTime: 0,
  });

  const { data: messages = [], isLoading: isLoadingMessages, error: messagesError, fetchStatus: messagesFetchStatus} = useQuery<GroupChatMessage[]>({
    queryKey: [`/api/embed/${embedCode}/messages`],
    queryFn: async () => {
      const res = await fetch(`/api/embed/${embedCode}/messages`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`${res.status}: ${await res.text() || res.statusText}`);
      }
      return res.json();
    },
    enabled: !!embedCode,
    refetchInterval: 3000,
    retry: false,
    staleTime: 0,
  });

  useEffect(() => {
    console.log('[EMBED] embedCode:', embedCode);
    console.log('[EMBED] isLoadingChat:', isLoadingChat, 'fetchStatus:', fetchStatus, 'chatError:', chatError);
    console.log('[EMBED] isLoadingMessages:', isLoadingMessages, 'messagesFetchStatus:', messagesFetchStatus, 'messagesError:', messagesError);
    console.log('[EMBED] groupChat:', groupChat);
    console.log('[EMBED] messages:', messages);
    
    if (chatError) {
      console.error('[EMBED] Chat Error:', chatError);
    }
    if (messagesError) {
      console.error('[EMBED] Messages Error:', messagesError);
    }
  }, [embedCode, isLoadingChat, isLoadingMessages, groupChat, messages, chatError, messagesError, fetchStatus, messagesFetchStatus]);

  if (chatError || messagesError) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-2">오류 발생</h2>
          <p className="text-gray-600">{(chatError as Error)?.message || (messagesError as Error)?.message}</p>
        </div>
      </div>
    );
  }

  if (isLoadingChat || isLoadingMessages) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!groupChat) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-2">채팅방을 찾을 수 없습니다</h2>
          <p className="text-gray-600">유효한 임베드 코드가 아닙니다.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-white">
      <div className="bg-blue-600 text-white px-4 py-3 flex-shrink-0">
        <h1 className="text-lg font-semibold">{groupChat.title}</h1>
        <p className="text-sm opacity-90">
          {groupChat.agents.length}개 에이전트
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((msg) => {
          const isBot = !!msg.agentId;
          const senderName = isBot 
            ? msg.agent?.name || '챗봇'
            : msg.sender?.firstName || msg.senderName || '사용자';

          return (
            <div
              key={msg.id}
              className={`flex ${isBot ? 'justify-start' : 'justify-end'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                  isBot
                    ? 'bg-gray-100 text-gray-900'
                    : 'bg-blue-600 text-white'
                }`}
              >
                {isBot && (
                  <div className="text-xs font-semibold mb-1 opacity-70">
                    {senderName}
                  </div>
                )}
                <div className="whitespace-pre-wrap break-words">
                  {msg.content}
                </div>
                <div className={`text-xs mt-1 ${isBot ? 'text-gray-500' : 'text-blue-100'}`}>
                  {new Date(msg.createdAt).toLocaleTimeString('ko-KR', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-gray-200 px-4 py-3 flex-shrink-0">
        <div className="flex gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="메시지를 입력하세요 (읽기 전용)"
            className="flex-1 px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-600"
            disabled
          />
          <button
            className="px-6 py-2 bg-gray-400 text-white rounded-full cursor-not-allowed"
            disabled
          >
            전송
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2 text-center">
          현재 읽기 전용 모드입니다
        </p>
      </div>
    </div>
  );
}
