import userBubbleImg from "@assets/user-bubble.png";

interface ChatBubbleProps {
  text: string;
  isUser?: boolean;
}

export default function ChatBubble({ text, isUser = true }: ChatBubbleProps) {
  if (isUser) {
    // 사용자 메시지 - 파란색 PNG 9-slice 그리드 사용
    return (
      <div className="flex justify-end mb-2">
        <div className="inline-block max-w-[80%]">
          {/* 9-slice 그리드 구조 */}
          <div className="grid grid-cols-[30px_1fr_30px] grid-rows-[30px_1fr_30px]">
            {/* Top Left */}
            <div style={{
              backgroundImage: `url(${userBubbleImg})`,
              backgroundPosition: '0 0',
              backgroundSize: '1024px 256px',
              backgroundRepeat: 'no-repeat',
            }} />
            
            {/* Top */}
            <div style={{
              backgroundImage: `url(${userBubbleImg})`,
              backgroundPosition: '-30px 0',
              backgroundSize: '1024px 256px',
              backgroundRepeat: 'repeat-x',
            }} />
            
            {/* Top Right */}
            <div style={{
              backgroundImage: `url(${userBubbleImg})`,
              backgroundPosition: 'right 0',
              backgroundSize: '1024px 256px',
              backgroundRepeat: 'no-repeat',
            }} />
            
            {/* Left */}
            <div style={{
              backgroundImage: `url(${userBubbleImg})`,
              backgroundPosition: '0 -30px',
              backgroundSize: '1024px 256px',
              backgroundRepeat: 'repeat-y',
            }} />
            
            {/* Center - 텍스트 영역 */}
            <div className="px-6 py-3" style={{
              backgroundColor: '#1787F9',
            }}>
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
            
            {/* Right */}
            <div style={{
              backgroundImage: `url(${userBubbleImg})`,
              backgroundPosition: 'right -30px',
              backgroundSize: '1024px 256px',
              backgroundRepeat: 'repeat-y',
            }} />
            
            {/* Bottom Left */}
            <div style={{
              backgroundImage: `url(${userBubbleImg})`,
              backgroundPosition: '0 bottom',
              backgroundSize: '1024px 256px',
              backgroundRepeat: 'no-repeat',
            }} />
            
            {/* Bottom */}
            <div style={{
              backgroundImage: `url(${userBubbleImg})`,
              backgroundPosition: '-30px bottom',
              backgroundSize: '1024px 256px',
              backgroundRepeat: 'repeat-x',
            }} />
            
            {/* Bottom Right + Tail */}
            <div style={{
              backgroundImage: `url(${userBubbleImg})`,
              backgroundPosition: 'right bottom',
              backgroundSize: '1024px 256px',
              backgroundRepeat: 'no-repeat',
            }} />
          </div>
        </div>
      </div>
    );
  }

  // AI 메시지 - 회색 (임시로 CSS로 구현)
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
