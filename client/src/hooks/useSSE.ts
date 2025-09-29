import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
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
          
          // 🔑 정규 키 생성: messageKey가 없으면 표준 형식으로 생성
          if (!message.messageKey && message.agentId && message.userTurnId) {
            const turnIndex = message.replyOrder || 0;
            message.messageKey = `${groupChatId}:${message.userTurnId}:${message.agentId}:${turnIndex}`;
          }
          
          console.log(`[🚀 SSE MESSAGE] 그룹채팅 ${groupChatId} - 메시지 ${message.id} 수신 (key: ${message.messageKey})`);
          
          // ⚡ 즉시 메시지 캐시에 추가하여 실시간 반영 (기존 invalidateQueries 대신)
          const messagesQueryKey = [`/api/group-chats/${groupChatId}/messages`];
          
          // 🔥 flushSync로 각 메시지마다 강제 렌더링 (중간 상태 스킵 방지)
          flushSync(() => {
            queryClient.setQueryData(messagesQueryKey, (oldMessages: any[]) => {
            // 🚀 캐시 초기화 버그 수정: 메시지로 캐시 시드
            if (!oldMessages) return [message];
            
            // 🚫 삼중 중복 방지: ID + messageKey + content 기반 엄격한 체크
            const existingByID = oldMessages.find((msg: any) => String(msg.id) === String(message.id));
            const existingByKey = message.messageKey ? 
              oldMessages.find((msg: any) => msg.messageKey === message.messageKey) : null;
            const existingByContent = oldMessages.find((msg: any) => 
              msg.content === message.content && 
              (msg.senderId || msg.agentId) === (message.senderId || message.agentId) && 
              Math.abs(new Date(msg.createdAt || Date.now()).getTime() - new Date(message.createdAt || Date.now()).getTime()) < 5000
            );
            
            if (existingByID || existingByKey || existingByContent) {
              console.log(`[🚫 STRICT DUPLICATE] 메시지 ${message.id} 엄격한 중복 감지 - 스킵 (ID: ${!!existingByID}, Key: ${!!existingByKey}, Content: ${!!existingByContent})`);
              
              // 🔄 더 엄격한 업서트: 진짜 중복은 완전히 무시
              if (existingByID && existingByKey && existingByContent) {
                console.log(`[🚫 FULL DUPLICATE] 메시지 ${message.id} 완전 중복 - 무시`);
                return oldMessages; // 변경하지 않음
              }
              
              // 부분 중복인 경우만 업데이트
              return oldMessages.map((msg: any) => {
                const sameID = String(msg.id) === String(message.id);
                const sameKey = message.messageKey && msg.messageKey === message.messageKey;
                
                if (sameID || sameKey) {
                  const hasRicherData = message.messageKey || message.userTurnId || message.createdAt;
                  return hasRicherData ? message : msg;
                }
                return msg;
              });
            }
            
            console.log(`[⚡ INSTANT CACHE] 메시지 ${message.id} 즉시 캐시 추가`);
            return [...oldMessages, message];
            });
          });
          
          console.log(`[🔄 INSTANT UPDATE] 그룹채팅 ${groupChatId} 메시지 즉시 업데이트 완료`);
        } else if (data.type === 'group_chat_deleted') {
          // 그룹 채팅 삭제 이벤트 처리
          console.log(`[🗑️ SSE DELETE] 그룹채팅 ${data.groupChatId} 삭제됨`);
          
          // 그룹 채팅 목록에서 삭제된 채팅 제거 (부드러운 UI 업데이트)
          queryClient.setQueryData(["/api/group-chats"], (oldData: any) => {
            if (!oldData) return [];
            return oldData.filter((chat: any) => chat.id !== data.groupChatId);
          });
          
          // 그룹 채팅 목록 쿼리 무효화
          queryClient.invalidateQueries({ queryKey: ['/api/group-chats'] });
          
          // 커스텀 이벤트로 컴포넌트에 전달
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