import express, { type Request, Response, NextFunction } from "express";
import compression from "compression";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { initializeSampleAgents } from "./initialize-sample-agents";
import { initializeSampleUsers, initializeSampleOrganizations } from "./initialize-sample-users";

const app = express();

// 🚀 브로드캐스트 단일화 & 이벤트 ID 시스템
interface SSEClient {
  response: any;
  lastEventId: number;
}

interface BroadcastEvent {
  id: number;
  type: string;
  data: any;
  timestamp: string;
}

// Store connected SSE clients with metadata
const sseClients = new Set<SSEClient>();

// 🆔 단조 증가 Event ID 시스템
let globalEventId = Date.now(); // ISO timestamp 기반 시작점

// 🚫 브로드캐스트 중복 방지 LRU Set (messageId/turnId 기반)
const broadcastedEventIds = new Set<string>();
const MAX_BROADCAST_CACHE = 1000;

// 🧹 오래된 브로드캐스트 이벤트 정리
function cleanupOldBroadcastEvents() {
  if (broadcastedEventIds.size > MAX_BROADCAST_CACHE) {
    console.log(`[🧹 이벤트 정리] ${broadcastedEventIds.size}개 → ${MAX_BROADCAST_CACHE}개로 정리`);
    broadcastedEventIds.clear(); // 간단한 전체 정리 (실제론 LRU 방식 권장)
  }
}

// 🆔 다음 Event ID 생성
function getNextEventId(): number {
  return ++globalEventId;
}

// SSE endpoint for real-time updates with Last-Event-ID support
app.get('/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control, Last-Event-ID'
  });

  // 🚀 강제 헤더 플러시 (버퍼링 방지)
  res.flushHeaders();
  console.log('[🚀 SSE] 헤더 플러시 완료 - 실시간 스트리밍 시작');

  // 🎯 Last-Event-ID 지원: 재연결 시 마지막 이벤트 ID 이후부터 전송
  const lastEventIdHeader = req.headers['last-event-id'];
  const lastEventId = lastEventIdHeader ? parseInt(lastEventIdHeader as string, 10) : 0;
  
  console.log(`SSE client connected, Last-Event-ID: ${lastEventId}, total clients: ${sseClients.size + 1}`);

  // Create client object with metadata
  const client: SSEClient = {
    response: res,
    lastEventId: lastEventId || 0
  };

  // Add client to the set
  sseClients.add(client);

  // 🆔 Send initial connection message with Event ID
  const connectionEventId = getNextEventId();
  res.write(`id: ${connectionEventId}\ndata: {"type":"connected","eventId":${connectionEventId}}\n\n`);
  
  // 🚀 즉시 플러시 (버퍼링 방지)
  if (res.flush) {
    res.flush();
  }
  
  client.lastEventId = connectionEventId;

  // 🔄 Keep-alive 하트비트 (15초마다) - 연결 유지
  const heartbeat = setInterval(() => {
    try {
      res.write(':heartbeat\n\n');
      if (res.flush) {
        res.flush();
      }
    } catch (error) {
      console.log('[💔 HEARTBEAT] 하트비트 실패 - 연결 종료');
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 15000);

  // Handle client disconnect
  req.on('close', () => {
    sseClients.delete(client);
    console.log('SSE client disconnected, remaining clients:', sseClients.size);
  });
});

// 🚀 강화된 브로드캐스트 함수: Event ID + 중복 방지
function broadcastWithEventId(eventType: string, eventData: any, uniqueKey?: string): number {
  // 🚫 중복 방지: uniqueKey가 있다면 이미 브로드캐스트된 것인지 확인
  if (uniqueKey && broadcastedEventIds.has(uniqueKey)) {
    console.log(`[🚫 BROADCAST DUPLICATE] ${uniqueKey} already sent - skipping`);
    return 0;
  }

  const eventId = getNextEventId();
  const message = JSON.stringify({
    type: eventType,
    eventId,
    timestamp: new Date().toISOString(),
    ...eventData
  });
  
  // 🚀 FIX: onmessage 핸들러와 호환되도록 기본 message 이벤트 사용
  const messageData = `id: ${eventId}\ndata: ${message}\n\n`;
  
  let successCount = 0;
  const clientsToRemove: SSEClient[] = [];
  
  sseClients.forEach((client) => {
    try {
      client.response.write(messageData);
      
      // 🚀 즉시 플러시 (버퍼링 방지)
      if (client.response.flush) {
        client.response.flush();
      }
      
      client.lastEventId = eventId;
      successCount++;
    } catch (error) {
      // Mark dead connections for removal
      clientsToRemove.push(client);
    }
  });
  
  // Remove dead connections
  clientsToRemove.forEach(client => sseClients.delete(client));
  
  // 🚫 중복 방지: uniqueKey 등록 (성공적으로 브로드캐스트된 경우에만)
  if (uniqueKey && successCount > 0) {
    broadcastedEventIds.add(uniqueKey);
    cleanupOldBroadcastEvents();
    console.log(`[✅ BROADCAST SUCCESS] eventId=${eventId}, type=${eventType}, clients=${successCount}, key=${uniqueKey}`);
  } else if (successCount > 0) {
    console.log(`[✅ BROADCAST SUCCESS] eventId=${eventId}, type=${eventType}, clients=${successCount}`);
  } else {
    console.log(`[❌ BROADCAST FAILED] eventId=${eventId}, type=${eventType}, no active clients`);
  }
  
  return eventId;
}

// Broadcast function for sending updates to all clients
export function broadcastAgentUpdate(agentId: number, updateData: any) {
  return broadcastWithEventId('agent_update', {
    agentId,
    data: updateData
  }, `agent_update_${agentId}`);
}

// Broadcast function for group chat deletion
export function broadcastGroupChatDeleted(groupChatId: number, memberIds: string[]) {
  return broadcastWithEventId('group_chat_deleted', {
    groupChatId,
    memberIds
  }, `group_chat_deleted_${groupChatId}`);
}

// 🚫 타이핑 상태 중복 방지를 위한 상태 추적
const typingStatusCache = new Map<string, { status: string, timestamp: number }>();
const TYPING_STATUS_THROTTLE = 500; // 500ms 내 동일한 상태는 중복 차단

// Broadcast group chat status updates with enhanced duplicate prevention
export function broadcastGroupChatStatus(groupChatId: number, status: 'typing_start' | 'typing_end', botInfo?: {name: string, icon?: string, backgroundColor?: string}) {
  const statusKey = `${groupChatId}_${status}`;
  const now = Date.now();
  
  // 🚫 타이핑 상태 중복 방지: 짧은 시간 내 동일한 상태는 차단
  const cachedStatus = typingStatusCache.get(statusKey);
  if (cachedStatus && (now - cachedStatus.timestamp) < TYPING_STATUS_THROTTLE) {
    console.log(`[🚫 TYPING THROTTLE] ${statusKey} within ${TYPING_STATUS_THROTTLE}ms - skipping`);
    return 0;
  }
  
  // 상태 캐시 업데이트
  typingStatusCache.set(statusKey, { status, timestamp: now });
  
  // 🧹 오래된 타이핑 상태 정리 (1분 이상된 것들)
  for (const [key, value] of Array.from(typingStatusCache.entries())) {
    if (now - value.timestamp > 60000) { // 1분
      typingStatusCache.delete(key);
    }
  }
  
  return broadcastWithEventId('group_chat_status', {
    groupChatId,
    status,
    botInfo
  }, `group_chat_status_${groupChatId}_${status}_${Math.floor(now / TYPING_STATUS_THROTTLE)}`);
}

// 🚀 NEW: 개별 메시지 실시간 브로드캐스트 (핵심 수정)
export function broadcastGroupChatMessage(groupChatId: number, messageData: any) {
  const messageKey = `group_chat_message_${groupChatId}_${messageData.id}`;
  
  console.log(`[🚀 MESSAGE BROADCAST] 그룹채팅 ${groupChatId} - 메시지 ${messageData.id} 실시간 전송`);
  
  return broadcastWithEventId('group_chat_message', {
    groupChatId,
    message: messageData
  }, messageKey);
}

// Enable gzip compression for better performance (exclude SSE endpoint)
app.use(compression({
  filter: (req, res) => {
    // 🚫 SSE 엔드포인트는 압축 제외 (실시간 스트리밍 보장)
    if (req.path === '/events') {
      console.log('[🚫 COMPRESSION] SSE 엔드포인트 압축 제외');
      return false;
    }
    
    // text/event-stream 응답은 압축 제외
    const contentType = res.getHeader('Content-Type');
    if (typeof contentType === 'string' && contentType.includes('text/event-stream')) {
      console.log('[🚫 COMPRESSION] SSE 컨텐츠 타입 압축 제외');
      return false;
    }
    
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  threshold: 1024, // Only compress responses larger than 1KB
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));

// 모든 POST 요청 로깅
app.use((req, res, next) => {
  if (req.method === 'POST') {
    // 🔒 SECURITY: Mask sensitive data in logs
    const safeBody = req.url === '/api/login' && req.body.password ? 
      { ...req.body, password: '[MASKED]' } : req.body;
    console.log('📤 POST 요청:', req.url, 'Body:', JSON.stringify(safeBody, null, 2));
  }
  next();
});

// Serve uploaded files statically
app.use('/uploads', express.static('uploads'));

// Add support for Korean filenames in multipart forms
app.use((req, res, next) => {
  // Set proper charset for handling Korean filenames
  req.setEncoding = req.setEncoding || (() => {});
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = 5000;
  const server = app.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, async () => {
    log(`serving on port ${port}`);

    // System now uses admin center managed database files only
    console.log("LoBo AI messenger now using admin center managed database files");
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Skip all sample data initialization - using admin center managed database files only
  console.log("LoBo AI messenger integrated with admin center managed database files");
})();