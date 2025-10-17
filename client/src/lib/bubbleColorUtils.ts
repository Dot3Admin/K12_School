const bubbleColors = [
  // 💙 차분한 블루 계열
  "hsl(210, 80%, 62%)",
  "hsl(200, 75%, 60%)",
  "hsl(195, 70%, 63%)",
  "hsl(185, 65%, 60%)",

  // 💚 편안한 그린 계열
  "hsl(150, 55%, 60%)",
  "hsl(155, 50%, 63%)",
  "hsl(165, 60%, 65%)",
  "hsl(140, 50%, 58%)",

  // 💜 부드러운 퍼플 계열
  "hsl(275, 45%, 63%)",
  "hsl(285, 50%, 62%)",
  "hsl(300, 55%, 63%)",
  "hsl(315, 55%, 62%)",

  // ❤️ 따뜻한 핑크·레드 계열
  "hsl(345, 70%, 63%)",
  "hsl(355, 75%, 62%)",
  "hsl(10, 75%, 63%)",
  "hsl(20, 70%, 63%)",

  // 🧡 활기찬 오렌지·옐로 계열
  "hsl(30, 80%, 64%)",
  "hsl(40, 80%, 63%)",
  "hsl(45, 85%, 65%)",
  "hsl(55, 75%, 64%)",

  // 🩵 파스텔 민트·아쿠아 계열
  "hsl(170, 60%, 63%)",
  "hsl(180, 60%, 64%)",
  "hsl(190, 65%, 62%)",
  "hsl(160, 55%, 63%)",
];

// 채팅방별 사용자 색상 매핑 테이블
// { [chatRoomId]: { [userId]: color } }
const chatRoomColorMaps: Record<string, Record<string, string>> = {};

export function getBubbleColorForUser(chatRoomId: string, userId: string): string {
  // 채팅방별 색상 맵 초기화
  if (!chatRoomColorMaps[chatRoomId]) {
    chatRoomColorMaps[chatRoomId] = {};
  }

  // 이미 지정된 색이 있다면 그대로 사용
  if (chatRoomColorMaps[chatRoomId][userId]) {
    console.log(`[🎨 색상 재사용] 채팅방: ${chatRoomId}, 사용자: ${userId}, 색상: ${chatRoomColorMaps[chatRoomId][userId]}`);
    return chatRoomColorMaps[chatRoomId][userId];
  }

  // 사용되지 않은 색 중 하나를 랜덤 선택
  const usedColors = Object.values(chatRoomColorMaps[chatRoomId]);
  const availableColors = bubbleColors.filter(c => !usedColors.includes(c));

  const assignedColor =
    availableColors.length > 0
      ? availableColors[Math.floor(Math.random() * availableColors.length)]
      : bubbleColors[Math.floor(Math.random() * bubbleColors.length)];

  chatRoomColorMaps[chatRoomId][userId] = assignedColor;
  console.log(`[🎨 새 색상 할당] 채팅방: ${chatRoomId}, 사용자: ${userId}, 색상: ${assignedColor}`);
  return assignedColor;
}

export function getChatBubbleStyle(chatRoomId: string, userId: string) {
  return {
    backgroundColor: getBubbleColorForUser(chatRoomId, userId),
    color: "#FFFFFF",
  };
}
