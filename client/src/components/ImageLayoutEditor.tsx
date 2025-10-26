import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { CardItem } from '@shared/schema';

const GRID_SIZE = 70; // CardLayoutEditor와 동일
const GRID_COLS = 7; // 전체 그리드 열 수
const GRID_ROWS = 12; // 전체 그리드 행 수

interface ImageLayoutEditorProps {
  imageUrl: string;
  cardWidth: number; // 그리드 단위
  cardHeight: number; // 그리드 단위
  cardX: number; // 그리드 단위
  cardY: number; // 그리드 단위
  allCards?: CardItem[]; // 전체 카드 레이아웃
  editingCardId?: number; // 현재 편집 중인 카드 ID
  onSave: (croppedBlob: Blob) => void;
  onCancel: () => void;
}

export function ImageLayoutEditor({
  imageUrl,
  cardWidth,
  cardHeight,
  cardX,
  cardY,
  allCards = [],
  editingCardId,
  onSave,
  onCancel,
}: ImageLayoutEditorProps) {
  // 이미지 변환 상태 (translate + scale)
  const [transform, setTransform] = useState({
    x: 0,
    y: 0,
    scale: 1,
  });

  // 터치/드래그 상태
  const [isDragging, setIsDragging] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [lastDistance, setLastDistance] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // 카드 픽셀 크기
  const cardPixelWidth = cardWidth * GRID_SIZE;
  const cardPixelHeight = cardHeight * GRID_SIZE;

  // 전체 그리드 크기
  const gridPixelWidth = GRID_COLS * GRID_SIZE;
  const gridPixelHeight = GRID_ROWS * GRID_SIZE;

  // 이미지 로드 시 초기 위치 설정 (편집 중인 카드 위치에 맞춤)
  useEffect(() => {
    if (!imageRef.current || !containerRef.current) return;
    
    const img = imageRef.current;
    const handleLoad = () => {
      // 이미지를 카드 크기에 맞게 초기 스케일 설정
      const scaleX = cardPixelWidth / img.naturalWidth;
      const scaleY = cardPixelHeight / img.naturalHeight;
      const initialScale = Math.max(scaleX, scaleY); // 카드를 완전히 채우도록

      // 이미지를 편집 중인 카드 위치로 이동
      // 그리드 중앙이 컨테이너 중앙이므로, 카드 위치를 그리드 중앙 기준으로 계산
      const cardCenterX = (cardX + cardWidth / 2) * GRID_SIZE - gridPixelWidth / 2;
      const cardCenterY = (cardY + cardHeight / 2) * GRID_SIZE - gridPixelHeight / 2;

      setTransform({
        x: cardCenterX,
        y: cardCenterY,
        scale: initialScale,
      });
    };

    if (img.complete) {
      handleLoad();
    } else {
      img.addEventListener('load', handleLoad);
      return () => img.removeEventListener('load', handleLoad);
    }
  }, [imageUrl, cardPixelWidth, cardPixelHeight, cardX, cardY, cardWidth, cardHeight, gridPixelWidth, gridPixelHeight]);

  // 두 터치 포인트 사이 거리 계산
  const getDistance = (touches: React.TouchList) => {
    if (touches.length < 2) return null;
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  // 터치 시작
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      // 단일 터치: 드래그 시작
      setIsDragging(true);
      setStartPos({ x: e.touches[0].clientX, y: e.touches[0].clientY });
    } else if (e.touches.length === 2) {
      // 두 손가락: 핀치 줌 시작
      setLastDistance(getDistance(e.touches));
    }
  };

  // 터치 이동
  const handleTouchMove = (e: React.TouchEvent) => {
    e.preventDefault();

    if (e.touches.length === 1 && isDragging) {
      // 드래그
      const dx = e.touches[0].clientX - startPos.x;
      const dy = e.touches[0].clientY - startPos.y;
      setTransform(prev => ({
        ...prev,
        x: prev.x + dx,
        y: prev.y + dy,
      }));
      setStartPos({ x: e.touches[0].clientX, y: e.touches[0].clientY });
    } else if (e.touches.length === 2 && lastDistance) {
      // 핀치 줌
      const newDistance = getDistance(e.touches);
      if (newDistance) {
        const delta = newDistance / lastDistance;
        setTransform(prev => ({
          ...prev,
          scale: Math.max(0.5, Math.min(prev.scale * delta, 5)),
        }));
        setLastDistance(newDistance);
      }
    }
  };

  // 터치 종료
  const handleTouchEnd = () => {
    setIsDragging(false);
    setLastDistance(null);
  };

  // 마우스 드래그
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setStartPos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      const dx = e.clientX - startPos.x;
      const dy = e.clientY - startPos.y;
      setTransform(prev => ({
        ...prev,
        x: prev.x + dx,
        y: prev.y + dy,
      }));
      setStartPos({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // 마우스 휠로 줌
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setTransform(prev => ({
      ...prev,
      scale: Math.max(0.5, Math.min(prev.scale * delta, 5)),
    }));
  };

  // 저장: 현재 보이는 부분을 크롭하여 Blob 생성
  const handleSave = async () => {
    if (!imageRef.current || !containerRef.current) return;

    const img = imageRef.current;
    
    // 이미지가 제대로 로드되었는지 확인
    if (!img.complete || img.naturalWidth === 0) {
      console.error('Image not loaded yet');
      alert('이미지가 아직 로드되지 않았습니다. 잠시 후 다시 시도해주세요.');
      return;
    }
    
    // 실제 DOM 요소들의 위치를 기준으로 계산
    const containerRect = containerRef.current.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();

    // Canvas 생성
    const canvas = document.createElement('canvas');
    canvas.width = cardPixelWidth;
    canvas.height = cardPixelHeight;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      console.error('Failed to get canvas context');
      return;
    }

    // 편집 중인 카드 영역 (전체 그리드 내 위치)
    const cardLeft = containerRect.left + (containerRect.width - gridPixelWidth) / 2 + cardX * GRID_SIZE;
    const cardTop = containerRect.top + (containerRect.height - gridPixelHeight) / 2 + cardY * GRID_SIZE;

    // 이미지 좌표계에서 크롭 영역 계산
    const offsetX = cardLeft - imgRect.left;
    const offsetY = cardTop - imgRect.top;

    // 스케일을 고려하여 원본 이미지 좌표로 변환
    const cropX = offsetX / transform.scale;
    const cropY = offsetY / transform.scale;
    const cropWidth = cardPixelWidth / transform.scale;
    const cropHeight = cardPixelHeight / transform.scale;

    // Canvas에 크롭된 이미지 그리기
    ctx.drawImage(
      img,
      cropX,
      cropY,
      cropWidth,
      cropHeight,
      0,
      0,
      cardPixelWidth,
      cardPixelHeight
    );

    // Blob으로 변환
    canvas.toBlob((blob) => {
      if (blob) {
        onSave(blob);
      } else {
        console.error('Failed to create blob');
      }
    }, 'image/png');
  };

  return (
    <Dialog open={true} onOpenChange={(open) => !open && onCancel?.()}>
      <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 gap-0 flex flex-col">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle>이미지 레이아웃 편집</DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            이미지를 드래그하고 확대/축소하여 카드에 맞게 배치하세요. 카드 크기: {cardWidth}×{cardHeight} ({cardPixelWidth}×{cardPixelHeight}px)
          </p>
        </DialogHeader>

        {/* 편집 영역 */}
        <div className="flex-1 overflow-hidden relative bg-gray-100 dark:bg-gray-900" style={{ minHeight: '500px' }}>
          <div
            ref={containerRef}
            className="absolute inset-0 flex items-center justify-center overflow-hidden touch-none"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
          >
            {/* 전체 그리드 배경 */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className="relative bg-white dark:bg-gray-800"
                style={{
                  width: `${gridPixelWidth}px`,
                  height: `${gridPixelHeight}px`,
                }}
              >
                {/* 다른 카드들 표시 (반투명) */}
                {allCards.map((card) => {
                  const isEditing = card.id === editingCardId;
                  return (
                    <div
                      key={card.id}
                      className="absolute border"
                      style={{
                        left: `${card.positionX * GRID_SIZE}px`,
                        top: `${card.positionY * GRID_SIZE}px`,
                        width: `${card.gridSizeX * GRID_SIZE}px`,
                        height: `${card.gridSizeY * GRID_SIZE}px`,
                        backgroundColor: isEditing ? 'transparent' : card.color || '#3b82f6',
                        opacity: isEditing ? 1 : 0.2,
                        borderColor: isEditing ? '#3b82f6' : '#9ca3af',
                        borderWidth: isEditing ? '3px' : '1px',
                        pointerEvents: 'none',
                      }}
                    >
                      {!isEditing && (
                        <div className="flex items-center justify-center h-full text-white text-xs font-medium opacity-70">
                          {card.title}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* 그리드 선 */}
                <svg
                  className="absolute inset-0 pointer-events-none"
                  style={{ width: '100%', height: '100%' }}
                >
                  {/* 세로 선 */}
                  {Array.from({ length: GRID_COLS + 1 }).map((_, i) => (
                    <line
                      key={`v-${i}`}
                      x1={i * GRID_SIZE}
                      y1={0}
                      x2={i * GRID_SIZE}
                      y2={gridPixelHeight}
                      stroke="rgba(156,163,175,0.2)"
                      strokeWidth="1"
                    />
                  ))}
                  {/* 가로 선 */}
                  {Array.from({ length: GRID_ROWS + 1 }).map((_, i) => (
                    <line
                      key={`h-${i}`}
                      x1={0}
                      y1={i * GRID_SIZE}
                      x2={gridPixelWidth}
                      y2={i * GRID_SIZE}
                      stroke="rgba(156,163,175,0.2)"
                      strokeWidth="1"
                    />
                  ))}
                </svg>
              </div>
            </div>

            {/* 이미지 */}
            <img
              ref={imageRef}
              src={imageUrl}
              alt="편집 중인 이미지"
              crossOrigin="anonymous"
              className="absolute select-none"
              draggable={false}
              style={{
                left: '50%',
                top: '50%',
                transform: `translate(calc(-50% + ${transform.x}px), calc(-50% + ${transform.y}px)) scale(${transform.scale})`,
                transformOrigin: 'center',
                cursor: isDragging ? 'grabbing' : 'grab',
                zIndex: 10,
              }}
            />
          </div>
        </div>

        {/* 하단 버튼 */}
        <div className="flex justify-between items-center px-6 py-4 border-t bg-white dark:bg-gray-950">
          <div className="text-sm text-muted-foreground">
            줌: {(transform.scale * 100).toFixed(0)}%
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onCancel}>
              취소
            </Button>
            <Button onClick={handleSave}>저장</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
