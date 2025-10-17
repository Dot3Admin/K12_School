const bubbleColors = [
  // 💙 블루 계열 (시원하고 명확)
  "#1E90FF", // Dodger Blue
  "#3498DB", // Sky Blue
  "#00BFFF", // Deep Sky Blue
  "#0096FF", // Vivid Blue

  // 💚 그린 계열 (편안하고 안정감)
  "#2ECC71", // Emerald
  "#27AE60", // Green Leaf
  "#20C997", // Teal Green
  "#00BFA6", // Mint Teal

  // 💜 퍼플 계열 (신비롭고 차분)
  "#9B59B6", // Amethyst
  "#8E44AD", // Deep Violet
  "#A66DD4", // Soft Purple
  "#BB86FC", // Light Lavender

  // ❤️ 레드/핑크 계열 (따뜻하고 눈에 띔)
  "#FF6B6B", // Coral Red
  "#E84393", // Pink Magenta
  "#FF4C4C", // Bright Red
  "#FF758F", // Rose Pink

  // 🧡 오렌지/옐로 계열 (활기찬 느낌)
  "#FF9F43", // Soft Orange
  "#FF8C00", // Deep Orange
  "#FFC300", // Golden Yellow
  "#FFB347", // Apricot

  // 🩵 민트/청록 계열 (밝고 중성적인 느낌)
  "#40E0D0", // Turquoise
  "#48C9B0", // Light Aqua
  "#1ABC9C", // Aqua Green
  "#00CED1", // Dark Turquoise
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
  return assignedColor;
}

export function getChatBubbleStyle(chatRoomId: string, userId: string) {
  return {
    backgroundColor: getBubbleColorForUser(chatRoomId, userId),
    color: "#FFFFFF",
  };
}
