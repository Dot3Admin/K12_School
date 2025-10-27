import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useIsTablet } from "@/hooks/use-tablet";
import { useSSE } from "@/hooks/useSSE";
import { useEffect } from "react";
import AuthPage from "@/pages/auth-page";
import Home from "@/pages/Home";
import Chat from "@/pages/Chat";
import Management from "@/pages/Management";
import MasterAdmin from "@/pages/MasterAdmin";
import CreateGroupChat from "@/pages/CreateGroupChat";
import GroupChat from "@/pages/GroupChat";
import AgentManagement from "@/pages/AgentManagement";
import ChatSettings from "@/pages/ChatSettings";
import UserManagement from "@/pages/UserManagement";
import PersonalizationSettings from "@/pages/PersonalizationSettings";
import ConversationAnalytics from "@/pages/ConversationAnalytics";
import TabletLayout from "@/components/TabletLayout";
import NotFound from "@/pages/not-found";
import StyleDemo from "@/components/StyleDemo";
import EmbedChat from "@/pages/EmbedChat";
import CardHome from "@/pages/CardHome";
import CardLayoutEditor from "@/pages/CardLayoutEditor";
import BoardList from "@/pages/BoardList";
import BoardDetail from "@/pages/BoardDetail";
import BoardPostDetail from "@/pages/BoardPostDetail";
import BoardPostForm from "@/pages/BoardPostForm";
import BoardForm from "@/pages/BoardForm";

function Router() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const isTablet = useIsTablet();
  
  // Setup SSE for real-time updates - always call hook but only connect when authenticated
  useSSE(isAuthenticated, user?.id);

  // 글로벌 프리로딩 - 인증된 사용자만
  const { data: preloadedChats, isLoading: preloadingLoading, isSuccess: preloadingSuccess } = useQuery<any>({
    queryKey: ["/api/preload-recent-chats"],
    enabled: isAuthenticated, // 인증된 사용자만 실행
    staleTime: 0, // Don't cache - always fetch fresh data to prevent showing hidden conversations
    gcTime: 0, // Don't keep in memory - prevents resurrection of hidden conversations
    retry: false, // 실패해도 재시도하지 않음 (백그라운드 기능이므로)
  });

  // 프리로딩 상태 로그
  useEffect(() => {
    if (isAuthenticated) {
      console.log('🚀 [APP PRELOAD] 프리로딩 상태:', {
        isAuthenticated,
        preloadingLoading,
        preloadingSuccess,
        preloadedData: !!preloadedChats
      });
    }
  }, [isAuthenticated, preloadingLoading, preloadingSuccess, preloadedChats]);

  // 프리로딩된 데이터를 React Query 캐시에 저장
  useEffect(() => {
    if (preloadingSuccess && preloadedChats?.preloadedChats) {
      console.log(`🚀 [APP PRELOAD] 캐시에 저장 중: ${preloadedChats.preloadedChats.length}개 채팅방`);
      
      preloadedChats.preloadedChats.forEach((chat: any) => {
        const queryKey = chat.type === 'group' 
          ? `/api/group-chats/${chat.id}/messages`
          : `/api/conversations/${chat.id}/messages`;
        
        // 기존 캐시 확인 (더 나은 데이터가 있으면 저장)
        const existingData = queryClient.getQueryData([queryKey]) as any[] | undefined;
        const existingCount = existingData?.length || 0;
        const preloadedCount = chat.messages?.length || 0;
        
        // 프리로딩된 데이터가 더 많거나, 기존 캐시가 없으면 저장
        if (!existingData || preloadedCount > existingCount) {
          queryClient.setQueryData([queryKey], chat.messages);
          console.log(`🚀 [APP PRELOAD] ${chat.type}:${chat.id}(${chat.title}) 캐시 저장 완료 - ${preloadedCount}개 메시지 (기존: ${existingCount}개)`);
        } else {
          console.log(`🚀 [APP PRELOAD] ${chat.type}:${chat.id}(${chat.title}) 캐시 스킵 - 기존 데이터가 더 좋음 (기존: ${existingCount}개, 프리로딩: ${preloadedCount}개)`);
        }
      });
    }
  }, [preloadingSuccess, preloadedChats]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/embed/:embedCode" component={EmbedChat} />
      
      {!isAuthenticated ? (
        <>
          <Route path="/auth" component={AuthPage} />
          <Route path="*">
            {() => {
              window.location.replace("/auth");
              return null;
            }}
          </Route>
        </>
      ) : (
        <>
          <Route path="/master-admin" component={MasterAdmin} />
          <Route path="/style-demo" component={StyleDemo} />
          
          {isTablet ? (
            <>
              <Route path="/" component={TabletLayout} />
              <Route path="/chat/:agentId" component={TabletLayout} />
              <Route path="/management" component={TabletLayout} />
              <Route path="/management/:agentId" component={TabletLayout} />
              <Route path="/create-group-chat" component={TabletLayout} />
              <Route path="/group-chat/:groupChatId" component={TabletLayout} />
              <Route path="/group-chat/:groupChatId/agents" component={TabletLayout} />
              <Route path="/group-chat/:groupChatId/settings" component={TabletLayout} />
              <Route path="/group-chat/:groupChatId/members" component={TabletLayout} />
              <Route path="/personalization" component={TabletLayout} />
              <Route path="/agent-management" component={TabletLayout} />
              <Route path="/conversation-analytics" component={TabletLayout} />
              <Route path="/card-layout-editor" component={CardLayoutEditor} />
              <Route path="/boards" component={BoardList} />
              <Route path="/boards/new" component={BoardForm} />
              <Route path="/boards/:id" component={BoardDetail} />
              <Route path="/boards/:boardId/new-post" component={BoardPostForm} />
              <Route path="/boards/posts/:id" component={BoardPostDetail} />
              <Route path="/boards/posts/:id/edit" component={BoardPostForm} />
            </>
          ) : (
            <>
              <Route path="/" component={CardHome} />
              <Route path="/chat-home" component={Home} />
              <Route path="/card-layout-editor" component={CardLayoutEditor} />
              <Route path="/boards" component={BoardList} />
              <Route path="/boards/new" component={BoardForm} />
              <Route path="/boards/:id" component={BoardDetail} />
              <Route path="/boards/:boardId/new-post" component={BoardPostForm} />
              <Route path="/boards/posts/:id" component={BoardPostDetail} />
              <Route path="/boards/posts/:id/edit" component={BoardPostForm} />
              <Route path="/management" component={Home} />
              <Route path="/management/:agentId" component={Management} />
              <Route path="/chat/:agentId" component={Chat} />
              <Route path="/create-group-chat" component={CreateGroupChat} />
              <Route path="/group-chat/:groupChatId" component={GroupChat} />
              <Route path="/group-chat/:groupChatId/agents" component={AgentManagement} />
              <Route path="/group-chat/:groupChatId/settings" component={ChatSettings} />
              <Route path="/group-chat/:groupChatId/members" component={UserManagement} />
              <Route path="/personalization" component={PersonalizationSettings} />
              <Route path="/agent-management">
                {() => <AgentManagement isOperationsMode={true} />}
              </Route>
              <Route path="/conversation-analytics" component={ConversationAnalytics} />
            </>
          )}
        </>
      )}
      <Route path="/auth" component={AuthPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}

export default App;