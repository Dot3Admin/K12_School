import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { useLocation } from "wouter";

interface BoardCardProps {
  width: number;
  height: number;
  title?: string;
  targetRoute?: string;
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

  const boardId = targetRoute ? parseInt(targetRoute.split('/').pop() || '0', 10) : null;

  const { data: board } = useQuery<Board>({
    queryKey: [`/api/boards/${boardId}`],
    enabled: !!boardId,
  });

  const { data: posts = [], isLoading } = useQuery<BoardPost[]>({
    queryKey: [`/api/boards/${boardId}/posts`],
    enabled: !!boardId,
  });

  const handleCardClick = () => {
    if (targetRoute) {
      setLocation(targetRoute);
    }
  };

  const bgColor = board?.color || "#B91C1C";
  
  const stripHtml = (html: string) => {
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  };

  if (!targetRoute || !boardId) {
    return (
      <div 
        className="w-full h-full flex items-center justify-center relative overflow-hidden cursor-pointer"
        style={{ backgroundColor: bgColor, borderRadius: '4px' }}
      >
        <div className="text-center text-white p-4">
          <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-60" />
          <p className="text-xs opacity-80">게시판 연결 필요</p>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="w-full h-full p-4 space-y-3">
          <div className="h-4 bg-white/20 rounded w-3/4 animate-pulse"></div>
          <div className="h-3 bg-white/10 rounded w-1/2 animate-pulse"></div>
        </div>
      );
    }

    if (posts.length === 0) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center text-white/60 p-4">
          <MessageCircle className="w-10 h-10 mb-2 opacity-40" />
          <p className="text-sm">게시물이 없습니다</p>
        </div>
      );
    }

    const post = posts[0];
    const gridArea = width * height;
    
    const cleanContent = stripHtml(post.content);

    if (gridArea <= 1) {
      return (
        <div className="w-full h-full flex flex-col justify-center p-3">
          <p className="text-white live-tile-subtitle line-clamp-3">
            {post.title}
          </p>
        </div>
      );
    }

    if (gridArea <= 2) {
      return (
        <div className="w-full h-full flex flex-col justify-center p-4">
          <h4 className="text-white live-tile-title mb-2 line-clamp-2">
            {post.title}
          </h4>
          {cleanContent && (
            <p className="text-white/90 live-tile-subtitle line-clamp-3">
              {cleanContent}
            </p>
          )}
        </div>
      );
    }

    if (gridArea <= 4) {
      return (
        <div className="w-full h-full flex flex-col justify-center p-4">
          <h4 className="text-white live-tile-title mb-2 line-clamp-2">
            {post.title}
          </h4>
          {cleanContent && (
            <p className="text-white/90 live-tile-subtitle line-clamp-4">
              {cleanContent}
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="w-full h-full flex flex-col justify-center p-5">
        <h4 className="text-white live-tile-title mb-3 line-clamp-2">
          {post.title}
        </h4>
        {cleanContent && (
          <p className="text-white/90 live-tile-subtitle line-clamp-6">
            {cleanContent}
          </p>
        )}
      </div>
    );
  };

  return (
    <div 
      onClick={handleCardClick}
      className="w-full h-full overflow-hidden relative cursor-pointer transition-all hover:brightness-110 active:brightness-95"
      style={{ backgroundColor: bgColor, borderRadius: '4px' }}
    >
      {renderContent()}
      
      <div className="absolute bottom-3 left-3">
        <MessageCircle className="w-5 h-5 text-white/60" />
      </div>
    </div>
  );
}
