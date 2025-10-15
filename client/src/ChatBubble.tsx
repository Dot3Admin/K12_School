interface ChatBubbleProps {
  text: string;
}

export default function ChatBubble({ text }: ChatBubbleProps) {
  return (
    <div style={{ position: "relative", width: "fit-content" }}>
      <svg
        width="338"
        height="91"
        viewBox="0 0 338 91"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        shapeRendering="geometricPrecision"
        textRendering="geometricPrecision"
        imageRendering="optimizeQuality"
      >
        <path
          d="M299 0C312.255 7.79892e-08 323 10.7452 323 24V72C323 80.4953 329.232 87.5339 337.373 88.7969C334.901 90.1986 332.044 91 329 91H323C318.872 91 315.088 89.5278 312.144 87.0811C308.368 89.5575 303.853 91 299 91H24C10.7452 91 1.35675e-06 80.2548 0 67V24C0 10.7452 10.7452 0 24 0H299Z"
          fill="#1787F9"
        />
      </svg>

      <span
        style={{
          position: "absolute",
          top: "50%",
          left: "24px",
          transform: "translateY(-50%)",
          color: "white",
          fontFamily: "Pretendard, Noto Sans KR, sans-serif",
          fontSize: "14px",
          whiteSpace: "pre-wrap",
        }}
      >
        {text}
      </span>
    </div>
  );
}
