import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';

interface QueuedMessage {
  groupChatId: number;
  message: any;
  sequence: number;
  timestamp: number;
}

export function useSSE(isAuthenticated: boolean) {
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const messageQueueRef = useRef<QueuedMessage[]>([]);
  const sequenceCounterRef = useRef<number>(0);
  const processingRef = useRef<boolean>(false);

  useEffect(() => {
    // Only connect if authenticated
    if (!isAuthenticated) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      messageQueueRef.current = [];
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

    const processMessageQueue = () => {
      if (processingRef.current || messageQueueRef.current.length === 0) {
        return;
      }

      processingRef.current = true;

      const queuedItem = messageQueueRef.current.shift();
      if (!queuedItem) {
        processingRef.current = false;
        return;
      }

      const { groupChatId, message } = queuedItem;
      const messagesQueryKey = [`/api/group-chats/${groupChatId}/messages`];

      console.log(`[📤 QUEUE PROCESSING] 메시지 ${message.id} 처리 중 (큐 남은 개수: ${messageQueueRef.current.length})`);

      flushSync(() => {
        queryClient.setQueryData(messagesQueryKey, (oldMessages: any[]) => {
          if (!oldMessages) return [message];

          const existingByID = oldMessages.find((msg: any) => String(msg.id) === String(message.id));
          const existingByKey = message.messageKey ? 
            oldMessages.find((msg: any) => msg.messageKey === message.messageKey) : null;
          const existingByContent = oldMessages.find((msg: any) => 
            msg.content === message.content && 
            (msg.senderId || msg.agentId) === (message.senderId || message.agentId) && 
            Math.abs(new Date(msg.createdAt || Date.now()).getTime() - new Date(message.createdAt || Date.now()).getTime()) < 5000
          );

          if (existingByID || existingByKey || existingByContent) {
            console.log(`[🚫 QUEUE DUPLICATE] 메시지 ${message.id} 중복 감지 - 스킵`);
            
            if (existingByID && existingByKey && existingByContent) {
              return oldMessages;
            }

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

          console.log(`[✅ QUEUE ADD] 메시지 ${message.id} 캐시 추가`);
          return [...oldMessages, message];
        });
      });

      processingRef.current = false;
    };

    const queueInterval = setInterval(processMessageQueue, 50);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log(`[📨 SSE RECEIVED] Type: ${data.type}, Event ID: ${data.eventId}`);
        
        if (data.type === 'agent_update') {
          queryClient.invalidateQueries({ queryKey: ['/api/agents'] });
          queryClient.invalidateQueries({ queryKey: ['/api/admin/agents'] });
          queryClient.invalidateQueries({ queryKey: ['/api/agents/managed'] });
          queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
          
          console.log(`실시간 에이전트 아이콘 업데이트 수신됨 (에이전트 ID: ${data.agentId})`);
        } else if (data.type === 'group_chat_message') {
          const { groupChatId, message } = data;
          
          if (!message.messageKey && message.agentId && message.userTurnId) {
            const turnIndex = message.replyOrder || 0;
            message.messageKey = `${groupChatId}:${message.userTurnId}:${message.agentId}:${turnIndex}`;
          }
          
          console.log(`[🚀 SSE MESSAGE] 그룹채팅 ${groupChatId} - 메시지 ${message.id} 수신 (key: ${message.messageKey})`);
          
          const sequence = sequenceCounterRef.current++;
          messageQueueRef.current.push({
            groupChatId,
            message,
            sequence,
            timestamp: Date.now()
          });

          messageQueueRef.current.sort((a, b) => a.sequence - b.sequence);

          console.log(`[📥 QUEUE ADD] 메시지 ${message.id} 큐에 추가 (sequence: ${sequence}, 큐 크기: ${messageQueueRef.current.length})`);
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
      clearInterval(queueInterval);
      messageQueueRef.current = [];
      
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
        console.log('SSE 연결 종료됨');
      }
    };
  }, [isAuthenticated, queryClient]);
}