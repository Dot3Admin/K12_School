import { useLocation } from "wouter";
import { Users, Bot, Activity, Bell, MessageCircle, CreditCard } from "lucide-react";

interface MenuItem {
  IconComponent: typeof Bot;
  title: string;
  description: string;
  path: string;
  color: string;
}

const menuItems: MenuItem[] = [
  {
    IconComponent: Bot,
    title: "에이전트 관리",
    description: "이름, 관리, 언어, 관계 등",
    path: "/master-admin?tab=agents",
    color: "blue"
  },
  {
    IconComponent: Users,
    title: "회원 관리",
    description: "가입 신청 승인 및 차단",
    path: "/master-admin?tab=users",
    color: "green"
  },
  {
    IconComponent: Activity,
    title: "코인 및 질문 분석",
    description: "코인 / 질문 / 컨텍스트 / 성별 데이터 분석",
    path: "/master-admin?tab=analytics",
    color: "purple"
  },
  {
    IconComponent: Bell,
    title: "알람 설정",
    description: "푸시 알람 및 이메일 설정",
    path: "/master-admin?tab=notifications",
    color: "orange"
  },
  {
    IconComponent: MessageCircle,
    title: "의견 코인 상담",
    description: "교직원의 의견 코인 확인 및 답변",
    path: "/master-admin?tab=community",
    color: "teal"
  },
  {
    IconComponent: CreditCard,
    title: "결제 관리",
    description: "한글 내역 및 결제 수단 관리",
    path: "/master-admin?tab=payments",
    color: "red"
  }
];

const colorClasses: Record<string, { bg: string; icon: string; hover: string }> = {
  blue: {
    bg: "bg-blue-100 dark:bg-blue-900/30",
    icon: "text-blue-600 dark:text-blue-400",
    hover: "group-hover:text-blue-600 dark:group-hover:text-blue-400"
  },
  green: {
    bg: "bg-green-100 dark:bg-green-900/30",
    icon: "text-green-600 dark:text-green-400",
    hover: "group-hover:text-green-600 dark:group-hover:text-green-400"
  },
  purple: {
    bg: "bg-purple-100 dark:bg-purple-900/30",
    icon: "text-purple-600 dark:text-purple-400",
    hover: "group-hover:text-purple-600 dark:group-hover:text-purple-400"
  },
  orange: {
    bg: "bg-orange-100 dark:bg-orange-900/30",
    icon: "text-orange-600 dark:text-orange-400",
    hover: "group-hover:text-orange-600 dark:group-hover:text-orange-400"
  },
  teal: {
    bg: "bg-teal-100 dark:bg-teal-900/30",
    icon: "text-teal-600 dark:text-teal-400",
    hover: "group-hover:text-teal-600 dark:group-hover:text-teal-400"
  },
  red: {
    bg: "bg-red-100 dark:bg-red-900/30",
    icon: "text-red-600 dark:text-red-400",
    hover: "group-hover:text-red-600 dark:group-hover:text-red-400"
  }
};

const sectionTitles = [
  "에이전트 관리",
  "회원 관리",
  "코인 및 질문 분석",
  "알람 설정",
  "커뮤니티",
  "결제"
];

export default function ManagementMenuList() {
  const [, setLocation] = useLocation();

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900">
      {/* 헤더 */}
      <div className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="px-6 py-4">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">운영</h1>
        </div>
      </div>

      {/* 메뉴 목록 */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6 space-y-4">
          {menuItems.map((item, index) => {
            const Icon = item.IconComponent;
            const colors = colorClasses[item.color];
            
            return (
              <div key={index} className="mb-2">
                <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 px-2 mb-2">
                  {sectionTitles[index]}
                </h2>
                <button
                  onClick={() => setLocation(item.path)}
                  className="w-full flex items-start p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors group"
                >
                  <div className={`flex-shrink-0 w-10 h-10 ${colors.bg} rounded-lg flex items-center justify-center mr-4`}>
                    <Icon className={`w-5 h-5 ${colors.icon}`} />
                  </div>
                  <div className="flex-1 text-left">
                    <h3 className={`font-semibold text-gray-900 dark:text-gray-100 ${colors.hover} transition-colors`}>
                      {item.title}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex-shrink-0 ml-2">
                    <svg className={`w-5 h-5 text-gray-400 ${colors.hover} transition-colors`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
