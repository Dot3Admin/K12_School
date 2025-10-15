import userBubbleImg from "@assets/user-bubble.png";

interface ChatBubbleProps {
  text: string;
  isUser?: boolean;
}

export default function ChatBubble({ text, isUser = true }: ChatBubbleProps) {
  if (isUser) {
    // 사용자 메시지 - 파란색 PNG 사용
    return (
      <div className="flex justify-end mb-2">
        <div 
          className="relative inline-block"
          style={{
            backgroundImage: `url(${userBubbleImg})`,
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            padding: '20px 24px',
            minWidth: '100px',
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
      </div>
    );
  }

  // AI 메시지 - 회색, PNG를 좌우 반전 및 회색 필터
  return (
    <div className="flex justify-start mb-2">
      <div 
        className="relative inline-block"
        style={{
          backgroundImage: `url(${userBubbleImg})`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          padding: '20px 24px',
          minWidth: '100px',
          transform: 'scaleX(-1)',
          filter: 'grayscale(100%) brightness(0.95)',
        }}
      >
        <span
          className="text-gray-900 text-[14px] leading-[1.5]"
          style={{
            fontFamily: "Pretendard, Noto Sans KR, sans-serif",
            wordBreak: "break-word",
            transform: 'scaleX(-1)',
            display: 'inline-block',
          }}
        >
          {text}
        </span>
      </div>
    </div>
  );
}
