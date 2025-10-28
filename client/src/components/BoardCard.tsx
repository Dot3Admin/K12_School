import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { useLocation } from "wouter";

interface BoardCardProps {
  width: number;
  height: number;
  title?: string;
  targetRoute?: string; // "/boards/1" 형식
}

interface Board {
  id: number;
  title: string;
  description: string | null;
  icon: string | null;
  color: string | null;
}

interface BoardPost {
  id: number;
  boardId: number;
  title: string;
  content: string;
  createdBy: string;
  createdAt: string;
  viewCount: number;
}

export default function BoardCard({ width, height, title = "게시판", targetRoute }: BoardCardProps) {
  const [, setLocation] = useLocation();

  // targetRoute에서 boardId 추출 (예: "/boards/1" -> 1)
  const boardId = targetRoute ? parseInt(targetRoute.split('/').pop() || '0', 10) : null;

  // 특정 게시판 정보 조회
  const { data: board } = useQuery<Board>({
    queryKey: [`/api/boards/${boardId}`],
    enabled: !!boardId,
  });

  // 특정 게시판의 게시물 목록 조회
  const { data: posts = [], isLoading } = useQuery<BoardPost[]>({
    queryKey: [`/api/boards/${boardId}/posts`],
    enabled: !!boardId,
  });

  const handleCardClick = () => {
    if (targetRoute) {
      setLocation(targetRoute);
    }
  };

  const handlePostClick = (e: React.MouseEvent, postId: number) => {
    e.stopPropagation(); // 카드 클릭 이벤트 전파 방지
    setLocation(`/boards/posts/${postId}`);
  };

  // 2x2 미만 카드는 간단한 아이콘만 표시
  const isTooSmall = width < 2 || height < 2;

  // targetRoute가 없으면 설정 필요 메시지
  if (!targetRoute || !boardId) {
    return (
      <div className="w-full h-full bg-purple-500 rounded-2xl flex items-center justify-center">
        <div className="text-center text-white p-4">
          <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-80" />
          <p className="text-xs opacity-80">게시판 연결 필요</p>
        </div>
      </div>
    );
  }

  if (isTooSmall) {
    return (
      <div 
        onClick={handleCardClick}
        className="w-full h-full bg-purple-500 rounded-2xl flex items-center justify-center cursor-pointer hover:bg-purple-600 active:bg-purple-700 transition-colors"
      >
        <div className="text-center text-white p-4">
          <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-80" />
          <p className="text-xs font-medium truncate">{board?.title || title}</p>
        </div>
      </div>
    );
  }

  return (
    <div 
      onClick={handleCardClick}
      className="w-full h-full bg-white rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:shadow-lg transition-shadow"
    >
      <div className="px-4 py-3 border-b border-gray-200 flex-shrink-0">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-purple-600" />
          {board?.title || title}
        </h3>
      </div>

      <div className="flex-1 overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[1].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-gray-100 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <MessageCircle className="w-12 h-12 mx-auto mb-2 opacity-30" />
            <p className="text-sm">게시물이 없습니다</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {posts.slice(0, 1).map((post) => (
              <button
                key={post.id}
                onClick={(e) => handlePostClick(e, post.id)}
                className="w-full px-4 py-3 text-left hover:bg-gray-50 active:bg-gray-100 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 truncate mb-1">
                      {post.title}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span>{new Date(post.createdAt).toLocaleDateString('ko-KR')}</span>
                      <span>·</span>
                      <span>조회 {post.viewCount}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
