import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator 
} from "@/components/ui/dropdown-menu";
import { Settings, Search, ChevronDown, LogOut, User, MessageCircle, Plus } from "lucide-react";
import { Agent, Conversation } from "@shared/schema";
import AgentList from "@/components/AgentList";
import AgentManagement from "@/components/AgentManagement";
import { AccountSettingsModal } from "@/components/AccountSettingsModal";
import { useLanguage } from "@/contexts/LanguageContext";
import { ThemeSelector } from "@/components/ThemeSelector";
import { useDebounce } from "@/hooks/useDebounce";
import { eventBus, EVENTS } from "@/utils/eventBus";
import { Link } from "wouter";
import { performLogout } from "@/lib/logout";

interface User {
  id: string;
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  userType?: string;
  role?: string;
}

function Home() {
  const [activeTab, setActiveTab] = useState<"chat" | "management">("chat");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [settingsDropdownOpen, setSettingsDropdownOpen] = useState(false);
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const { data: user } = useQuery<User>({
    queryKey: ["/api/user"],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
    staleTime: 0, // Always consider data stale for immediate updates
    gcTime: 1000 * 60 * 5, // Keep in cache for 5 minutes
    refetchOnMount: "always", // Always refetch when component mounts
    refetchOnWindowFocus: true, // Refetch when window gets focus
    refetchOnReconnect: true, // Refetch when reconnecting
  });

  const { data: conversations = [] } = useQuery<(Conversation & { agent: Agent; lastMessage?: any })[]>({
    queryKey: ["/api/conversations"],
  });

  // 그룹 채팅 목록 조회
  const { data: groupChats = [] } = useQuery<any[]>({
    queryKey: ["/api/group-chats"],
    staleTime: 0, // 항상 최신 데이터 유지
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // 프리로딩 활성화 조건 체크
  const preloadingEnabled = conversations.length > 0 || groupChats.length > 0;
  
  // 최근 채팅방 메시지 프리로딩
  const { data: preloadedChats, isLoading: preloadingLoading, isSuccess: preloadingSuccess, isError: preloadingError } = useQuery<any>({
    queryKey: ["/api/preload-recent-chats"],
    enabled: preloadingEnabled, // 채팅방 목록이 로드된 후에만 실행
    staleTime: 1000 * 60 * 5, // 5분간 캐시 유지
    gcTime: 1000 * 60 * 10, // 10분간 메모리에 보관
    retry: false, // 실패해도 재시도하지 않음 (백그라운드 기능이므로)
  });

  // 프리로딩 조건 확인 로그
  useEffect(() => {
    console.log('[PRELOAD] 조건 확인:', {
      conversationsLength: conversations.length,
      groupChatsLength: groupChats.length,
      preloadingEnabled,
      preloadingLoading,
      preloadingSuccess,
      preloadingError: !!preloadingError,
      hasPreloadedData: !!preloadedChats
    });
  }, [conversations.length, groupChats.length, preloadingEnabled, preloadingLoading, preloadingSuccess, preloadingError, preloadedChats]);

  // 프리로딩된 데이터를 React Query 캐시에 저장
  useEffect(() => {
    if (preloadingSuccess && preloadedChats?.preloadedChats) {
      console.log(`[PRELOAD] 캐시에 저장 중: ${preloadedChats.preloadedChats.length}개 채팅방`);
      
      preloadedChats.preloadedChats.forEach((chat: any) => {
        const queryKey = chat.type === 'group' 
          ? `/api/group-chats/${chat.id}/messages`
          : `/api/conversations/${chat.id}/messages`;
        
        // 기존 캐시가 없는 경우에만 저장 (더 최신 데이터가 있을 수 있음)
        const existingData = queryClient.getQueryData([queryKey]);
        if (!existingData) {
          queryClient.setQueryData([queryKey], chat.messages);
          console.log(`[PRELOAD] ${chat.type}:${chat.id}(${chat.title}) 캐시 저장 완료 - ${chat.messages.length}개 메시지`);
        }
      });
    }
  }, [preloadingSuccess, preloadedChats, queryClient]);

  // 프리로딩 상태 로그
  useEffect(() => {
    console.log('[PRELOAD] 채팅방 상태:', {
      conversations: conversations.length,
      groupChats: groupChats.length,
      preloadingEnabled: conversations.length > 0 || groupChats.length > 0,
      preloadingLoading,
      preloadingSuccess,
      preloadedChats: preloadedChats?.chatCount || 0
    });
  }, [conversations.length, groupChats.length, preloadingLoading, preloadingSuccess, preloadedChats]);

  // SSE 연결 및 실시간 업데이트
  useEffect(() => {
    const eventSource = new EventSource('/events');
    console.log("SSE connection opened for real-time agent updates");
    
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'group_chat_deleted') {
          console.log('그룹 채팅 삭제 이벤트 수신됨 (채팅방 ID: ' + data.groupChatId + ')');
          // 그룹 채팅 목록에서 삭제된 채팅 제거 (부드러운 UI 업데이트)
          queryClient.setQueryData(["/api/group-chats"], (oldData: any) => {
            if (!oldData) return [];
            return oldData.filter((chat: any) => chat.id !== data.groupChatId);
          });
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
  }, [queryClient]);

  // Listen for agent update events from IconChangeModal  
  useEffect(() => {
    console.log("TabletLayout: Setting up eventBus listeners...");
    
    const handleAgentUpdate = () => {
      console.log("TabletLayout: Received agent update event, forcing refresh...");
      // Force remove all cached agent data
      queryClient.removeQueries({ queryKey: ["/api/agents"] });
      queryClient.removeQueries({ queryKey: ["/api/conversations"] });
      
      // Force refetch with immediate execution
      setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ["/api/agents"], type: 'active' });
        queryClient.refetchQueries({ queryKey: ["/api/conversations"], type: 'active' });
      }, 100);
    };

    eventBus.on(EVENTS.FORCE_REFRESH_AGENTS, handleAgentUpdate);
    eventBus.on(EVENTS.AGENT_ICON_CHANGED, handleAgentUpdate);
    
    // Register global window function for direct refresh fallback
    (window as any).forceRefreshAgents = () => {
      console.log("TabletLayout: Global window function called for force refresh");
      handleAgentUpdate();
    };
    
    console.log("TabletLayout: EventBus listeners and window function registered");

    return () => {
      console.log("TabletLayout: Cleaning up eventBus listeners");
      eventBus.off(EVENTS.FORCE_REFRESH_AGENTS, handleAgentUpdate);
      eventBus.off(EVENTS.AGENT_ICON_CHANGED, handleAgentUpdate);
      // Don't delete window function as other components might be using it
    };
  }, [queryClient]);

  const categories = [
    { value: "전체", label: "전체" },
    { value: "학교", label: "학교" },
    { value: "교수", label: "교수" },
    { value: "학생", label: "학생" },
    { value: "그룹", label: "그룹" },
    { value: "기능형", label: "기능형" }
  ];

  const filteredAgents = useMemo(() => {
    let filtered = agents;

    // Filter by category
    if (selectedCategory !== "전체") {
      filtered = filtered.filter(agent => agent.category === selectedCategory);
    }

    // Filter by search query using debounced value
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase();
      filtered = filtered.filter(agent => 
        agent.name.toLowerCase().includes(query) ||
        agent.description.toLowerCase().includes(query)
      );
    }

    // Sort agents by activity
    const agentConversationMap = new Map();
    conversations.forEach(conv => {
      const existing = agentConversationMap.get(conv.agentId);
      if (!existing || (conv.lastMessage && new Date(conv.lastMessage.createdAt) > new Date(existing.lastMessage.createdAt))) {
        agentConversationMap.set(conv.agentId, conv);
      }
    });

    return filtered.sort((a, b) => {
      const aConv = agentConversationMap.get(a.id);
      const bConv = agentConversationMap.get(b.id);
      
      if (aConv && bConv && aConv.lastMessage && bConv.lastMessage) {
        return new Date(bConv.lastMessage.createdAt).getTime() - new Date(aConv.lastMessage.createdAt).getTime();
      } else if (aConv && aConv.lastMessage) {
        return -1;
      } else if (bConv && bConv.lastMessage) {
        return 1;
      } else {
        const categoryOrder: Record<string, number> = { "학교": 0, "교수": 1, "그룹": 2, "학생": 3, "기능형": 4 };
        return (categoryOrder[a.category] ?? 5) - (categoryOrder[b.category] ?? 5);
      }
    });
  }, [agents, conversations, debouncedSearchQuery, selectedCategory]);

  const handleLogout = useCallback(async () => {
    await performLogout();
  }, []);

  return (
    <div className="min-h-screen md:w-full bg-white">
      {/* Minimal Flat UI Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 md:static md:border-none">
        <div className="px-4 py-3 md:px-6 md:py-4">
          {/* Header with search and settings */}
          <div className="flex items-center mb-4 md:mb-6 gap-2 md:gap-3">
            {/* Search Bar */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="채팅방 키워드 또는 에이전트 이름을 검색하세요."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-10 pr-3 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent korean-text"
              />
            </div>

            {/* Category Filter */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="h-10 px-3 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-1 korean-text flex-shrink-0">
                  {selectedCategory === "전체" ? t('home.categories.all') :
                   selectedCategory === "학교" ? t('home.categories.school') :
                   selectedCategory === "교수" ? t('home.categories.professor') :
                   selectedCategory === "학생" ? t('home.categories.student') :
                   selectedCategory === "그룹" ? t('home.categories.group') :
                   selectedCategory === "기능형" ? t('home.categories.function') :
                   selectedCategory} 
                  <ChevronDown className="w-3 h-3" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-32 z-[99999]" sideOffset={5}>
                {categories.map((category) => (
                  <DropdownMenuItem
                    key={category.value}
                    className="korean-text cursor-pointer"
                    onClick={() => setSelectedCategory(category.value)}
                  >
                    {category.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* 그룹 채팅 생성 버튼 - 검은 말풍선 + 흰색 플러스 아이콘 */}
            <div className="relative group flex-shrink-0">
              <Link href="/create-group-chat">
                <button className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center transition-all duration-200 flex-shrink-0 relative shadow-sm hover:shadow-md">
                  {/* 말풍선 모양 */}
                  <div className="relative">
                    {/* 메인 말풍선 타원 영역 */}
                    <div className="w-7 h-5 md:w-8 md:h-6 bg-black hover:bg-gray-800 dark:bg-black dark:hover:bg-gray-800 rounded-full flex items-center justify-center relative transition-colors duration-200">
                      {/* 흰색 + 아이콘 */}
                      <Plus className="w-3 h-3 md:w-4 md:h-4 text-white stroke-[3]" />
                    </div>
                    {/* 말풍선 꼬리 (삼각형) */}
                    <div className="absolute -bottom-1 left-2 md:left-2.5">
                      <div className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[3px] border-t-black group-hover:border-t-gray-800 dark:border-t-black dark:group-hover:border-t-gray-800 transition-colors duration-200"></div>
                    </div>
                  </div>
                </button>
              </Link>
              {/* PC에서 툴팁 */}
              <div className="hidden md:block absolute top-full mt-2 left-1/2 transform -translate-x-1/2 bg-gray-900 dark:bg-gray-700 text-white text-xs px-3 py-2 rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50 shadow-lg">
                그룹 채팅방 만들기
                <div className="absolute -top-1 left-1/2 transform -translate-x-1/2 w-2 h-2 bg-gray-900 dark:bg-gray-700 rotate-45"></div>
              </div>
            </div>
            
            {/* Settings Dropdown */}
            <DropdownMenu open={settingsDropdownOpen} onOpenChange={setSettingsDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <button className="w-10 h-10 flex items-center justify-center bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex-shrink-0">
                  <Settings className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent 
                align="end" 
                className="w-48 z-[99999] fixed-dropdown-position" 
                sideOffset={5}
                avoidCollisions={false}
                side="bottom"
                alignOffset={-10}
              >
                <DropdownMenuItem
                  className="korean-text cursor-pointer"
                  onClick={(e) => {
                    e.preventDefault();
                    setSettingsDropdownOpen(false);
                    setShowAccountModal(true);
                  }}
                >
                  <User className="w-4 h-4 mr-2" />
                  {t('home.accountSettings')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  className="korean-text cursor-pointer"
                  onClick={handleLogout}
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  {t('common.logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Tab Navigation - Show if user has management privileges or is agent_admin/master_admin */}
          {(user?.role === 'agent_admin' || user?.role === 'master_admin' || user?.userType === 'agent_admin' || user?.userType === 'master_admin') && (
            <div className="flex bg-gray-100 dark:bg-gray-800 rounded-lg p-1 mt-4">
              <button 
                className={`flex-1 py-2.5 px-4 text-sm font-medium rounded-md transition-all duration-200 korean-text ${
                  activeTab === "chat" 
                    ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm" 
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                }`}
                onClick={() => setActiveTab("chat")}
              >
                채팅
              </button>
              <button 
                className={`flex-1 py-2.5 px-4 text-sm font-medium rounded-md transition-all duration-200 korean-text ${
                  activeTab === "management" 
                    ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm" 
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                }`}
                onClick={() => setActiveTab("management")}
              >
                에이전트 관리
              </button>
            </div>
          )}
          

        </div>
      </header>

      {/* Content */}
      <main className="flex-1 main-content pt-20 md:pt-6">
        {activeTab === "chat" && (
          <div className="agent-list-container">
            {/* 통합 대화방 목록 제목 */}
            <div className="px-4 mb-1">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 md:text-xl">대화방</h2>
                <Link href="/create-group-chat" className="hidden md:inline-flex text-sm text-blue-500 hover:text-blue-600 font-medium bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 px-3 py-1.5 rounded-lg transition-colors">
                  + 그룹방 만들기
                </Link>
              </div>
              {((Array.isArray(groupChats) && groupChats.length > 0) || (Array.isArray(filteredAgents) && filteredAgents.length > 0)) && (
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 md:text-base">
                  {Array.isArray(groupChats) && groupChats.length > 0 && `그룹 채팅방 ${groupChats.length}개`}
                  {Array.isArray(groupChats) && groupChats.length > 0 && Array.isArray(filteredAgents) && filteredAgents.length > 0 && ' · '}
                  {Array.isArray(filteredAgents) && filteredAgents.length > 0 && `에이전트 ${filteredAgents.length}개`}
                </p>
              )}
            </div>
            <AgentList 
              agents={filteredAgents as any} 
              conversations={conversations as any}
              groupChats={groupChats as any}
              searchQuery={debouncedSearchQuery}
            />
          </div>
        )}
        {activeTab === "management" && (
          <div className="px-6 md:px-0">
            <AgentManagement />
          </div>
        )}
      </main>

      {/* Account Settings Modal */}
      <AccountSettingsModal 
        isOpen={showAccountModal}
        onClose={() => setShowAccountModal(false)}
      />
    </div>
  );
}

export default Home;