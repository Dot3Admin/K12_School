interface ChatBubbleProps {
  text: string;
  isUser?: boolean;
}

export default function ChatBubble({ text, isUser = true }: ChatBubbleProps) {
  if (isUser) {
    // 사용자 메시지 - 파란색, 오른쪽 정렬
    return (
      <div className="flex justify-end mb-2">
        <div 
          className="relative px-6 py-3 text-white text-[14px] leading-[1.5] max-w-[80%]"
          style={{
            backgroundColor: '#1787F9',
            borderRadius: '24px 24px 4px 24px',
            fontFamily: "Pretendard, Noto Sans KR, sans-serif",
            wordBreak: "break-word",
          }}
        >
          {text}
          {/* 말풍선 꼬리 - 오른쪽 하단 */}
          <div
            className="absolute"
            style={{
              bottom: '0',
              right: '-8px',
              width: '20px',
              height: '20px',
              backgroundColor: '#1787F9',
              borderBottomLeftRadius: '18px',
            }}
          />
          <div
            className="absolute"
            style={{
              bottom: '0',
              right: '-8px',
              width: '10px',
              height: '20px',
              backgroundColor: '#f3f4f6',
            }}
          />
        </div>
      </div>
    );
  }

  // AI 메시지 - 회색, 왼쪽 정렬
  return (
    <div className="flex justify-start mb-2">
      <div 
        className="relative px-6 py-3 text-gray-900 text-[14px] leading-[1.5] max-w-[80%]"
        style={{
          backgroundColor: '#e6e7e8',
          borderRadius: '24px 24px 24px 4px',
          fontFamily: "Pretendard, Noto Sans KR, sans-serif",
          wordBreak: "break-word",
        }}
      >
        {text}
        {/* 말풍선 꼬리 - 왼쪽 하단 */}
        <div
          className="absolute"
          style={{
            bottom: '0',
            left: '-8px',
            width: '20px',
            height: '20px',
            backgroundColor: '#e6e7e8',
            borderBottomRightRadius: '18px',
          }}
        />
        <div
          className="absolute"
          style={{
            bottom: '0',
            left: '-8px',
            width: '10px',
            height: '20px',
            backgroundColor: '#f3f4f6',
          }}
        />
      </div>
    </div>
  );
}
