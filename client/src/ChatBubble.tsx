interface ChatBubbleProps {
  text: string;
  isUser?: boolean;
}

export default function ChatBubble({ text, isUser = true }: ChatBubbleProps) {
  if (isUser) {
    // 사용자 메시지 - 파란색, 오른쪽 정렬
    return (
      <div className="flex justify-end mb-2">
        <div className="relative">
          <div
            className="relative max-w-[80%] px-6 py-3"
            style={{
              backgroundColor: '#1787F9',
              borderRadius: '24px',
              borderBottomRightRadius: '4px',
            }}
          >
            <span
              className="text-white text-[14px] leading-[1.5]"
              style={{
                fontFamily: "Pretendard, Noto Sans KR, sans-serif",
                wordBreak: "break-word",
              }}
            >
              {text}
            </span>
          </div>
          {/* 말풍선 꼬리 */}
          <div
            className="absolute"
            style={{
              bottom: '0',
              right: '-6px',
              width: '12px',
              height: '12px',
              backgroundColor: '#1787F9',
              borderRadius: '0 0 12px 0',
              transform: 'rotate(45deg)',
              transformOrigin: 'bottom right',
            }}
          />
        </div>
      </div>
    );
  }

  // AI 메시지 - 회색, 왼쪽 정렬
  return (
    <div className="flex justify-start mb-2">
      <div className="relative">
        <div
          className="relative max-w-[80%] px-6 py-3"
          style={{
            backgroundColor: '#e6e7e8',
            borderRadius: '24px',
            borderBottomLeftRadius: '4px',
          }}
        >
          <span
            className="text-gray-900 text-[14px] leading-[1.5]"
            style={{
              fontFamily: "Pretendard, Noto Sans KR, sans-serif",
              wordBreak: "break-word",
            }}
          >
            {text}
          </span>
        </div>
        {/* 말풍선 꼬리 */}
        <div
          className="absolute"
          style={{
            bottom: '0',
            left: '-6px',
            width: '12px',
            height: '12px',
            backgroundColor: '#e6e7e8',
            borderRadius: '0 0 0 12px',
            transform: 'rotate(-45deg)',
            transformOrigin: 'bottom left',
          }}
        />
      </div>
    </div>
  );
}
