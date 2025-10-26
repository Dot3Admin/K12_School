import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { useLocation } from "wouter";

interface BoardCardProps {
  width: number;
  height: number;
  title?: string;
}

interface Board {
  id: number;
  title: string;
  description: string | null;
  icon: string | null;
  color: string | null;
}

export default function BoardCard({ width, height, title = "게시판" }: BoardCardProps) {
  const [, setLocation] = useLocation();

  const { data: boards = [], isLoading } = useQuery<Board[]>({
    queryKey: ["/api/boards"],
  });

  const handleBoardClick = (boardId: number) => {
    setLocation(`/boards/${boardId}`);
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
        ) : boards.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <MessageCircle className="w-12 h-12 mx-auto mb-2 opacity-30" />
            <p className="text-sm">게시판이 없습니다</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {boards.map((board) => (
              <button
                key={board.id}
                onClick={() => handleBoardClick(board.id)}
                className="w-full px-4 py-3 text-left hover:bg-gray-50 active:bg-gray-100 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
                      board.color || "bg-purple-500"
                    }`}
                  >
                    <MessageCircle className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 truncate mb-1">
                      {board.title}
                    </h4>
                    {board.description && (
                      <p className="text-xs text-gray-500 line-clamp-2">
                        {board.description}
                      </p>
                    )}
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
