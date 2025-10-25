import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft, Plus, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CardItem, CardFolder } from "@shared/schema";

interface CardHomeProps {
  isEditMode?: boolean;
  isDesktopMode?: boolean;
  onEditClick?: () => void;
}

export default function CardHome({ isEditMode = false, isDesktopMode = false, onEditClick }: CardHomeProps) {
  const [, setLocation] = useLocation();
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [folderHistory, setFolderHistory] = useState<Array<{ id: number | null; title: string }>>([
    { id: null, title: "홈" }
  ]);

  // 현재 보고 있는 카드 조회 (홈 또는 폴더 내부)
  const { data: cards = [], isLoading } = useQuery<CardItem[]>({
    queryKey: currentFolderId 
      ? [`/api/card-layout/cards/folder/${currentFolderId}`]
      : ["/api/card-layout/cards/home"],
  });

  // 폴더 정보 조회 (폴더 내부일 때)
  const { data: currentFolder } = useQuery<CardFolder>({
    queryKey: currentFolderId ? [`/api/card-layout/folders/${currentFolderId}`] : [],
    enabled: currentFolderId !== null,
  });

  const handleCardClick = (card: CardItem) => {
    if (card.type === "folder" && card.folderId) {
      // 폴더 진입
      setFolderHistory([...folderHistory, { id: card.folderId, title: card.title }]);
      setCurrentFolderId(card.folderId);
    } else if (card.type === "chat" && card.chatRoomId) {
      // 채팅방으로 이동
      setLocation(`/group-chat/${card.chatRoomId}`);
    } else if (card.type === "link" && card.targetChatRoomId) {
      // 링크(shortcut) - 채팅방으로 이동
      setLocation(`/group-chat/${card.targetChatRoomId}`);
    }
  };

  const handleBack = () => {
    if (folderHistory.length > 1) {
      const newHistory = folderHistory.slice(0, -1);
      setFolderHistory(newHistory);
      setCurrentFolderId(newHistory[newHistory.length - 1].id);
    }
  };

  const getGridItemStyle = (card: CardItem) => {
    return {
      gridColumn: `span ${card.gridSizeX || 1}`,
      gridRow: `span ${card.gridSizeY || 1}`,
    };
  };

  const getCardTypeLabel = (type: string) => {
    switch (type) {
      case "chat":
        return "채팅방";
      case "folder":
        return "폴더";
      case "link":
        return "바로가기";
      default:
        return "";
    }
  };

  if (isLoading) {
    return (
      <div className={`flex items-center justify-center ${isDesktopMode ? "h-full" : "min-h-screen"}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className={`${isDesktopMode ? "h-full flex flex-col" : "min-h-screen"} bg-gray-50 dark:bg-gray-900`}>
      {/* 데스크탑 모드에서 항상 헤더 표시 */}
      {isDesktopMode && (
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-3 py-2 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {currentFolderId !== null && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleBack}
                  className="flex items-center gap-1"
                >
                  <ArrowLeft className="h-3 w-3" />
                  뒤로
                </Button>
              )}
              <h1 className="text-lg font-bold text-gray-900 dark:text-white">
                {currentFolderId !== null ? currentFolder?.title : "카드"}
              </h1>
            </div>
            {onEditClick && (
              <Button size="sm" variant="outline" onClick={onEditClick}>
                <Settings className="h-4 w-4 mr-1" />
                카드 편집
              </Button>
            )}
          </div>
        </div>
      )}
      
      {/* 모바일 모드에서 폴더 내부일 때만 뒤로 버튼 표시 */}
      {!isDesktopMode && currentFolderId !== null && (
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 sticky top-0 z-10">
          <div className="flex items-center gap-3 max-w-7xl mx-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBack}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              뒤로
            </Button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              {currentFolder?.title}
            </h1>
          </div>
        </div>
      )}

      {/* 카드 그리드 */}
      <div className={`${isDesktopMode ? "p-3 flex-1 overflow-y-auto" : "max-w-7xl mx-auto p-4 pt-6"}`}>
        {cards.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">
              표시할 카드가 없습니다.
            </p>
            {isEditMode && (
              <Button className="mt-4" variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                카드 추가
              </Button>
            )}
          </div>
        ) : (
          <div 
            className="grid gap-4"
            style={{
              gridTemplateColumns: "repeat(4, 1fr)",
              gridAutoRows: "minmax(120px, auto)",
            }}
          >
            {cards.map((card) => (
              <div
                key={card.id}
                style={getGridItemStyle(card)}
                onClick={() => !isEditMode && handleCardClick(card)}
                className={`
                  relative group rounded-lg overflow-hidden shadow-md
                  bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700
                  transition-all duration-200
                  ${!isEditMode ? "hover:shadow-xl hover:scale-105 cursor-pointer" : ""}
                `}
              >
                {/* 카드 이미지 */}
                {card.image && (
                  <div className="h-full w-full overflow-hidden">
                    <img
                      src={card.image}
                      alt={card.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {/* 카드 정보 오버레이 */}
                <div className={`
                  absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent
                  flex flex-col justify-end p-4
                `}>
                  <div className="text-white">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs px-2 py-0.5 bg-white/20 rounded-full backdrop-blur-sm">
                        {getCardTypeLabel(card.type)}
                      </span>
                    </div>
                    <h3 className="font-bold text-lg mb-1">{card.title}</h3>
                    {card.description && (
                      <p className="text-sm text-gray-200 line-clamp-2">
                        {card.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* 편집 모드 표시 */}
                {isEditMode && (
                  <div className="absolute top-2 right-2">
                    <Button size="sm" variant="secondary" className="opacity-80">
                      편집
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
