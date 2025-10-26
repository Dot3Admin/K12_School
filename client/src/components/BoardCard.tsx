import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Users, Clock } from "lucide-react";
import { useLocation } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { ko } from "date-fns/locale";

interface BoardCardProps {
  width: number;
  height: number;
  title?: string;
}

interface GroupChat {
  id: number;
  title: string;
  description?: string;
  createdAt: string;
  participantCount?: number;
  lastMessageAt?: string;
  unreadCount?: number;
}

export default function BoardCard({ width, height, title = "게시판" }: BoardCardProps) {
  const [, setLocation] = useLocation();

  const { data: groupChats = [], isLoading } = useQuery<GroupChat[]>({
    queryKey: ["/api/group-chats"],
  });

  const handleChatClick = (chatId: number) => {
    setLocation(`/group-chat/${chatId}`);
  };

  // 2x2 미만 카드는 게시판 목록을 표시하지 않음
  const isTooSmall = width < 2 || height < 2;

  if (isTooSmall) {
    return (
      <div className="w-full h-full bg-purple-500 rounded-2xl flex items-center justify-center">
        <div className="text-center text-white p-4">
          <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-80" />
          <p className="text-xs opacity-80">2×2 이상 크기 필요</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-white rounded-2xl overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-gray-200 flex-shrink-0">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <MessageCircle className="w-5 h-5" />
          {title}
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-gray-100 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : groupChats.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <MessageCircle className="w-12 h-12 mx-auto mb-2 opacity-30" />
            <p className="text-sm">게시판이 없습니다</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {groupChats.map((chat) => (
              <button
                key={chat.id}
                onClick={() => handleChatClick(chat.id)}
                className="w-full px-4 py-3 text-left hover:bg-gray-50 active:bg-gray-100 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 truncate mb-1">
                      {chat.title}
                    </h4>
                    {chat.description && (
                      <p className="text-xs text-gray-500 truncate mb-1">
                        {chat.description}
                      </p>
                    )}
                    <div className="flex items-center gap-3 text-xs text-gray-400">
                      {chat.participantCount !== undefined && (
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {chat.participantCount}
                        </span>
                      )}
                      {chat.lastMessageAt && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDistanceToNow(new Date(chat.lastMessageAt), {
                            addSuffix: true,
                            locale: ko,
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                  {chat.unreadCount !== undefined && chat.unreadCount > 0 && (
                    <div className="flex-shrink-0">
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 bg-red-500 text-white text-xs font-medium rounded-full">
                        {chat.unreadCount > 99 ? "99+" : chat.unreadCount}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
