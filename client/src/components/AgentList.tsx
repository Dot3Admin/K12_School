import { Link, useLocation } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { ko, enUS } from "date-fns/locale";
import { GraduationCap, Code, Bot, User, FlaskRound, Map, Languages, Dumbbell, Database, Lightbulb, Heart, Calendar, Pen, FileText } from "lucide-react";
import { useMemo } from "react";
import { debounce } from "@/utils/performance";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Agent, Conversation } from "@/types/agent";

interface AgentListProps {
  agents: Agent[];
  conversations: Conversation[];
  groupChats?: any[];
}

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

const backgroundColorMap: Record<string, string> = {
  "bg-slate-800": "bg-slate-800",
  "bg-primary": "bg-primary",
  "bg-orange-500": "bg-orange-500",
  "bg-gray-600": "bg-gray-600",
  "bg-blue-500": "bg-blue-500",
  "bg-green-500": "bg-green-500",
  "bg-purple-500": "bg-purple-500",
  "bg-yellow-500": "bg-yellow-500",
  "bg-pink-500": "bg-pink-500",
  "bg-indigo-500": "bg-indigo-500",
  "bg-teal-500": "bg-teal-500",
  "bg-red-500": "bg-red-500",
};

function getCategoryBadgeStyle(category: string) {
  switch (category) {
    case "학교":
      return "category-badge school";
    case "교수":
      return "category-badge professor";
    case "학생":
      return "category-badge student";
    case "그룹":
      return "category-badge group";
    case "기능형":
      return "category-badge feature";
    default:
      return "category-badge school";
  }
}

export default function AgentList({ agents, conversations, groupChats = [] }: AgentListProps) {
  const [location] = useLocation();
  const { t, language } = useLanguage();
  const getConversationForAgent = useMemo(() => {
    return (agentId: number) => conversations.find(conv => conv.agentId === agentId);
  }, [conversations]);

  const getTimeAgo = useMemo(() => {
    return (date: string) => {
      try {
        const locale = language === 'ko' ? ko : enUS;
        return formatDistanceToNow(new Date(date), { 
          addSuffix: true, 
          locale 
        });
      } catch {
        return t('time.recent');
      }
    };
  }, [language, t]);

  // Category priority order: 학교, 교수, 그룹, 학생, 기능
  const getCategoryPriority = useMemo(() => {
    return (category: string) => {
      switch (category) {
        case "학교": return 1;
        case "교수": return 2;
        case "그룹": return 3;
        case "학생": return 4;
        case "기능형": return 5;
        default: return 6;
      }
    };
  }, []);

  // Sort agents: prioritize those with recent messages, then by category
  const sortedAgents = useMemo(() => {
    return [...agents].sort((a, b) => {
      const conversationA = getConversationForAgent(a.id);
      const conversationB = getConversationForAgent(b.id);
      
      // Check for recent message activity using lastMessageAt
      const hasRecentA = conversationA?.lastMessageAt;
      const hasRecentB = conversationB?.lastMessageAt;
      
      if (hasRecentA && hasRecentB) {
        // Both have messages - sort by most recent message timestamp (newest first)
        const timeA = new Date(conversationA.lastMessageAt).getTime();
        const timeB = new Date(conversationB.lastMessageAt).getTime();
        return timeB - timeA;
      } else if (hasRecentA && !hasRecentB) {
        // Only A has messages - A comes first
        return -1;
      } else if (!hasRecentA && hasRecentB) {
        // Only B has messages - B comes first
        return 1;
      } else {
        // Neither has messages - sort by category priority (학교, 교수, 그룹, 학생, 기능형)
        return getCategoryPriority(a.category) - getCategoryPriority(b.category);
      }
    });
  }, [agents, conversations, getConversationForAgent, getCategoryPriority]);

  return (
    <div className="space-y-1 px-4">
      {/* 그룹 채팅 목록 - PC와 모바일에서 모두 잘 보이도록 개선 */}
      {groupChats.length > 0 && (
        <div className="mb-4 md:mb-6">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 px-1 md:text-lg md:font-semibold">그룹 채팅</h3>
          <div className="space-y-1">
            {groupChats.map((groupChat) => (
        <Link key={`group-${groupChat.id}`} href={`/group-chat/${groupChat.id}`} className="block w-full">
          <div className={`p-3 md:p-4 rounded-lg transition-all duration-200 cursor-pointer border border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700 mb-2 last:mb-0 shadow-sm hover:shadow-md ${
            location === `/group-chat/${groupChat.id}`
              ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' 
              : 'bg-white dark:bg-gray-900 hover:bg-gray-50/50 dark:hover:bg-gray-800/20'
          }`}>
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0 md:w-12 md:h-12 shadow-sm">
                <User className="w-5 h-5 text-white md:w-6 md:h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate korean-text">
                    {groupChat.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="category-badge group">그룹</span>
                  {groupChat.lastMessageAt && (
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {getTimeAgo(groupChat.lastMessageAt)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
            </Link>
            ))}
          </div>
        </div>
      )}
      
      {/* 개별 에이전트 목록 */}
      {sortedAgents.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 px-1 mt-4 md:text-base md:font-medium">에이전트</h3>
          <div className="space-y-1">
            {sortedAgents.map((agent) => {
        const conversation = getConversationForAgent(agent.id);
        const IconComponent = iconMap[agent.icon] || User;
        const bgColor = backgroundColorMap[agent.backgroundColor] || "bg-gray-600";
        
        const isActive = location === `/chat/${agent.id}`;
        
        return (
          <Link key={agent.id} href={`/chat/${agent.id}`} className="block w-full">
            <div className={`p-3 md:p-4 rounded-lg transition-all duration-200 cursor-pointer border border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700 mb-2 last:mb-0 shadow-sm hover:shadow-md ${
              isActive 
                ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' 
                : 'bg-white dark:bg-gray-900 hover:bg-gray-50/50 dark:hover:bg-gray-800/20'
            }`}>
              <div className="flex items-center space-x-3">
                <div className={`w-10 h-10 ${bgColor} rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden md:w-12 md:h-12 shadow-sm`}>
                  {(agent.isCustomIcon && agent.icon?.startsWith('/uploads/')) ? (
                    <img 
                      src={agent.icon} 
                      alt={`${agent.name} icon`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        console.log(`Failed to load custom icon: ${agent.icon}`);
                        const target = e.target as HTMLImageElement;
                        target.style.display = 'none';
                        target.nextElementSibling?.classList.remove('hidden');
                      }}
                    />
                  ) : (
                    <IconComponent className="text-white w-5 h-5" />
                  )}
                  {(agent.isCustomIcon && agent.icon?.startsWith('/uploads/')) && (
                    <IconComponent className="text-white w-5 h-5 hidden" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center space-x-2">
                      <h3 className={`font-medium truncate korean-text text-sm md:text-base ${
                        isActive ? 'text-blue-900 dark:text-blue-100' : 'text-gray-900 dark:text-gray-100'
                      }`}>
                        {agent.name}
                      </h3>
                      <span className={`${getCategoryBadgeStyle(agent.category)} text-xs px-2 py-0.5 rounded-md`}>
                        {t(`category.${agent.category === '학교' ? 'school' : agent.category === '교수' ? 'professor' : agent.category === '학생' ? 'student' : agent.category === '그룹' ? 'group' : 'function'}`)}
                      </span>
                    </div>
                    {conversation?.lastMessageAt && (
                      <span className={`text-xs korean-text flex-shrink-0 ${
                        isActive ? 'text-blue-700 dark:text-blue-300' : 'text-gray-500 dark:text-gray-400'
                      }`}>
                        {getTimeAgo(conversation.lastMessageAt)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <p className={`text-sm truncate korean-text flex-1 ${
                      isActive ? 'text-blue-700 dark:text-blue-300' : 'text-gray-600 dark:text-gray-400'
                    }`}>
                      {conversation?.lastMessage?.content || agent.description}
                    </p>
                    {conversation && conversation.unreadCount > 0 && (
                      <span className="bg-red-500 text-white text-xs font-bold rounded-full px-2 py-0.5 min-w-[18px] h-[18px] flex items-center justify-center ml-2 flex-shrink-0 shadow-lg border-2 border-white dark:border-gray-800">
                        {conversation.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
            </Link>
          );
        })}
          </div>
        </div>
      )}
    </div>
  );
}
