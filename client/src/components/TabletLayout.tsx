import { useState, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { ko } from "date-fns/locale";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import AgentList from "@/components/AgentList";
import ChatInterface from "@/components/ChatInterface";
import AgentManagement from "@/components/AgentManagement";
import GroupChat from "@/pages/GroupChat";
import CreateGroupChat from "@/pages/CreateGroupChat";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";

import { LanguageSelector } from "@/components/LanguageSelector";
import { AccountSettingsModal } from "@/components/AccountSettingsModal";
import { useLanguage } from "@/contexts/LanguageContext";
import IconChangeModal from "@/components/IconChangeModal";
import { Search, ChevronDown, LogOut, Settings, GraduationCap, Code, Bot, User, FlaskRound, Map, Languages, Dumbbell, Database, Lightbulb, Heart, Calendar, Pen, FileText, Files, Edit, Bell, BarChart3, MessageCircle, Plus, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useMutation } from "@tanstack/react-query";
import type { Agent, Conversation } from "@/types/agent";
import { eventBus, EVENTS } from "@/utils/eventBus";

const iconMap: Record<string, any> = {
  "fas fa-graduation-cap": GraduationCap,
  "fas fa-code": Code,
  "fas fa-robot": Bot,
  "fas fa-user": User,
  "fas fa-flask": FlaskRound,
  "fas fa-map": Map,
  "fas fa-language": Languages,
  "fas fa-dumbbell": Dumbbell,
  "fas fa-database": Database,
  "fas fa-lightbulb": Lightbulb,
  "fas fa-heart": Heart,
  "fas fa-calendar": Calendar,
  "fas fa-pen": Pen,
  "fas fa-file-alt": FileText,
};

function TabletLayout() {
  const [location, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<"chat" | "management">("chat");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
  const { t } = useLanguage();
  const { toast } = useToast();

  const { data: user } = useQuery<any>({ queryKey: ["/api/user"] });
  const { data: agents = [], isLoading: agentsLoading } = useQuery<Agent[]>({ queryKey: ["/api/agents"] });
  const { data: conversations = [] } = useQuery<(Conversation & { agent: Agent; lastMessage?: any })[]>({ queryKey: ["/api/conversations"] });
  const { data: groupChats = [] } = useQuery({ queryKey: ["/api/group-chats"] });

  const categories = [
    { value: "전체", label: t('home.categories.all') },
    { value: "학교", label: t('home.categories.school') },
    { value: "교수", label: t('home.categories.professor') },
    { value: "학생", label: t('home.categories.student') },
    { value: "그룹", label: t('home.categories.group') },
    { value: "기능형", label: t('home.categories.function') },
  ];

  const logout = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/auth/logout", {});
      return response.json();
    },
    onSuccess: () => {
      window.location.href = "/auth";
    },
  });

  // URL에서 agentId 추출
  useEffect(() => {
    if (location.startsWith("/chat/") || location.startsWith("/management/")) {
      const parts = location.split("/");
      const agentId = parseInt(parts[2]);
      if (!isNaN(agentId)) {
        setSelectedAgentId(agentId);
        if (location.startsWith("/management/")) {
          setActiveTab("management");
        } else {
          setActiveTab("chat");
        }
      }
    } else {
      setSelectedAgentId(null);
      if (location === "/management") {
        setActiveTab("management");
      } else {
        setActiveTab("chat");
      }
    }
  }, [location]);

  const selectedAgent = selectedAgentId ? agents.find(agent => agent.id === selectedAgentId) : null;

  const handleAgentSelect = (agentId: number) => {
    setSelectedAgentId(agentId);
    const path = activeTab === "management" ? `/management/${agentId}` : `/chat/${agentId}`;
    navigate(path);
  };

  if (agentsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center korean-text">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-background">
      <PanelGroup direction="horizontal">
        {/* Left Panel - Agent List */}
        <Panel defaultSize={40} minSize={25} maxSize={60}>
          <div className="h-full border-r border-border bg-muted/50 flex flex-col">
            <div className="p-4 border-b border-border">
              <div className="flex items-center mb-4">
                <div className="relative flex-1 mr-2">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    type="text"
                    placeholder={t('home.searchPlaceholder')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-muted border-none korean-text h-11 w-full pl-10 pr-3"
                  />
                </div>
                <Button variant="outline" size="sm" className="korean-text h-11 px-4 flex-shrink-0">
                  <Settings className="w-4 h-4" />
                </Button>
              </div>
              
              {(user?.role === 'agent_admin' || user?.role === 'master_admin') && (
                <div className="apple-nav-tabs">
                  <div 
                    className={`apple-nav-tab ${activeTab === "chat" ? "active" : ""}`}
                    onClick={() => {
                      setActiveTab("chat");
                      navigate("/");
                    }}
                  >
                    {t('agent.chat')}
                  </div>
                  <div 
                    className={`apple-nav-tab ${activeTab === "management" ? "active" : ""}`}
                    onClick={() => {
                      setActiveTab("management");
                      navigate("/management");
                    }}
                  >
                    {t('agent.management')}
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto">
              {activeTab === "chat" && (
                <div className="p-3 space-y-3">
                  {agents.map((agent) => {
                    const conversation = conversations.find(conv => conv.agentId === agent.id);
                    const isSelected = selectedAgentId === agent.id;
                    
                    return (
                      <div
                        key={agent.id}
                        onClick={() => handleAgentSelect(agent.id)}
                        className={`relative bg-card rounded-2xl p-5 shadow-sm hover:shadow-md transition-all cursor-pointer border-2 min-h-[80px] ${
                          isSelected ? 'border-primary bg-primary/5' : 'border-transparent'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <div 
                            className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: agent.backgroundColor }}
                          >
                            {iconMap[agent.icon] && (() => {
                              const IconComponent = iconMap[agent.icon];
                              return <IconComponent className="text-white w-6 h-6" />;
                            })()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <h3 className="font-medium text-foreground truncate korean-text">
                                {agent.name}
                              </h3>
                              {conversation?.lastMessageAt && (
                                <span className="text-xs text-muted-foreground korean-text">
                                  {formatDistanceToNow(new Date(conversation.lastMessageAt), { 
                                    addSuffix: true, 
                                    locale: ko 
                                  })}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground truncate korean-text">
                              {conversation?.lastMessage?.content || agent.description}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {activeTab === "management" && (
                <AgentManagement />
              )}
            </div>
          </div>
        </Panel>
        
        <PanelResizeHandle className="w-2 bg-border hover:bg-border/80 transition-colors cursor-col-resize flex items-center justify-center group">
          <div className="w-0.5 h-6 bg-border/60 group-hover:bg-border transition-colors rounded-full"></div>
        </PanelResizeHandle>
        
        {/* Right Panel - Chat Interface */}
        <Panel defaultSize={60} minSize={40} maxSize={75}>
          <div className="h-full bg-white">
            {(() => {
              if (location.startsWith("/group-chat/")) {
                return <GroupChat />;
              }
              if (location === "/create-group-chat") {
                return <CreateGroupChat />;
              }
              if (selectedAgent) {
                return activeTab === "chat" ? (
                  <ChatInterface agent={selectedAgent} isManagementMode={false} />
                ) : (
                  <ChatInterface agent={selectedAgent} isManagementMode={true} />
                );
              }
              return (
                <div className="flex-1 flex items-center justify-center h-full">
                  <div className="text-center korean-text max-w-md mx-auto">
                    <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-6">
                      <Settings className="text-white w-10 h-10" />
                    </div>
                    <h3 className="text-xl font-medium text-foreground mb-3 text-center">
                      {activeTab === "chat" ? t('home.selectAgent') : t('home.manageAgent')}
                    </h3>
                    <p className="text-muted-foreground text-center leading-relaxed">
                      {activeTab === "chat" 
                        ? t('home.selectAgentDesc')
                        : t('home.manageAgentDesc')
                      }
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        </Panel>
      </PanelGroup>

      <AccountSettingsModal 
        isOpen={showAccountModal} 
        onClose={() => setShowAccountModal(false)} 
      />
    </div>
  );
}

export default TabletLayout;