import ChatBubble from "@/ChatBubble";

export default function ChatBubbleTest() {
  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-8 text-gray-900 dark:text-white">
          말풍선 테스트
        </h1>
        
        <div className="space-y-4">
          <ChatBubble text="테스트 메시지" />
          <ChatBubble text="안녕하세요!" />
          <ChatBubble text="말풍선이 잘 보이나요?" />
        </div>
      </div>
    </div>
  );
}
