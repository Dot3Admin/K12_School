import ChatBubble from "@/ChatBubble";

export default function ChatBubbleTest() {
  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-8 text-gray-900 dark:text-white">
          말풍선 테스트
        </h1>
        
        <div className="space-y-4">
          <ChatBubble text="안녕하세요!" isUser={false} />
          <ChatBubble text="테스트 메시지입니다" isUser={true} />
          <ChatBubble text="AI 메시지는 왼쪽에 회색으로 표시됩니다" isUser={false} />
          <ChatBubble text="사용자 메시지는 오른쪽에 파란색으로 표시됩니다" isUser={true} />
          <ChatBubble 
            text="긴 메시지도 잘 표시되는지 테스트해봅시다. 여러 줄에 걸친 긴 메시지가 말풍선 안에서 어떻게 보이는지 확인할 수 있습니다." 
            isUser={true} 
          />
          <ChatBubble 
            text="AI 응답도 긴 메시지를 테스트합니다. 여러 줄에 걸친 내용이 자연스럽게 표시되어야 합니다." 
            isUser={false} 
          />
        </div>
      </div>
    </div>
  );
}
