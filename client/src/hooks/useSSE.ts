import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function useSSE(isAuthenticated: boolean) {
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // Only connect if authenticated
    if (!isAuthenticated) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      return;
    }

    // Prevent multiple connections
    if (eventSourceRef.current) {
      return;
    }

    const eventSource = new EventSource('/events');
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      console.log('[🔗 SSE OPENED] Connection established for real-time updates');
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log(`[📨 SSE RECEIVED] Type: ${data.type}, Event ID: ${data.eventId}`);
        
        if (data.type === 'agent_update') {
          // Invalidate all agent-related queries to trigger refresh across all interfaces
          queryClient.invalidateQueries({ queryKey: ['/api/agents'] });
          queryClient.invalidateQueries({ queryKey: ['/api/admin/agents'] });
          queryClient.invalidateQueries({ queryKey: ['/api/agents/managed'] });
          queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
          
          console.log(`실시간 에이전트 아이콘 업데이트 수신됨 (에이전트 ID: ${data.agentId})`);
        } else if (data.type === 'group_chat_message') {
          // 🚀 즉시 캐시 업데이트 + 실시간 메시지 처리 (쿼리 키 일치화)
          const { groupChatId, message } = data;
          console.log(`[🚀 SSE MESSAGE] 그룹채팅 ${groupChatId} - 메시지 ${message.id} 실시간 수신`);
          
          // ⚡ 즉시 메시지 캐시에 추가하여 실시간 반영 (기존 invalidateQueries 대신)
          const messagesQueryKey = [`/api/group-chats/${groupChatId}/messages`];
          
          queryClient.setQueryData(messagesQueryKey, (oldMessages: any[]) => {
            if (!oldMessages) return [];
            
            // 🚫 중복 방지: 이미 존재하는 메시지인지 확인
            const existingMessage = oldMessages.find((msg: any) => msg.id === message.id);
            if (existingMessage) {
              console.log(`[🚫 DUPLICATE] 메시지 ${message.id} 이미 존재 - 건너뛰기`);
              return oldMessages;
            }
            
            console.log(`[⚡ INSTANT CACHE] 메시지 ${message.id} 즉시 캐시 추가`);
            return [...oldMessages, message];
          });
          
          console.log(`[🔄 INSTANT UPDATE] 그룹채팅 ${groupChatId} 메시지 즉시 업데이트 완료`);
        } else if (data.type === 'group_chat_deleted') {
          // Handle group chat deletion
          console.log(`그룹 채팅 삭제 이벤트 수신됨 (채팅방 ID: ${data.groupChatId})`);
          
          // Invalidate group chat queries to trigger refresh
          queryClient.invalidateQueries({ queryKey: ['/api/group-chats'] });
          
          // Dispatch custom event for components to handle
          const customEvent = new CustomEvent('groupChatDeleted', {
            detail: {
              groupChatId: data.groupChatId,
              memberIds: data.memberIds,
              timestamp: data.timestamp
            }
          });
          window.dispatchEvent(customEvent);
        } else if (data.type === 'chat_list_update') {
          // 📡 채팅 목록 업데이트 이벤트 처리
          console.log(`[📡 SSE CHAT LIST] 채팅방 ${data.groupChatId} 목록 업데이트 수신`);
          
          // 채팅 목록 쿼리들 무효화하여 실시간 업데이트
          queryClient.invalidateQueries({ queryKey: ['/api/group-chats'] });
          queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
          
          console.log(`[🔄 CHAT LIST REFRESH] 채팅 목록 캐시 새로고침 완료`);
        } else if (data.type === 'group_chat_status') {
          // 🎯 타이핑 상태 이벤트를 커스텀 이벤트로 전달하여 GroupChat 컴포넌트에서 처리
          console.log(`[🎯 SSE STATUS] 그룹채팅 ${data.groupChatId} 상태: ${data.status}`);
          
          const customEvent = new CustomEvent('groupChatStatus', {
            detail: data
          });
          window.dispatchEvent(customEvent);
        } else if (data.type === 'group_chat_deleted') {
          // 그룹 채팅 삭제 이벤트를 커스텀 이벤트로 전달
          console.log(`[🗑️ SSE DELETE] 그룹채팅 ${data.groupChatId} 삭제됨`);
          
          const customEvent = new CustomEvent('groupChatDeleted', {
            detail: data
          });
          window.dispatchEvent(customEvent);
        }
      } catch (error) {
        console.error('SSE 메시지 파싱 오류:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE 연결 오류:', error);
    };

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
        console.log('SSE 연결 종료됨');
      }
    };
  }, [isAuthenticated, queryClient]);
}