import { queryClient } from './queryClient';

// 공통 로그아웃 함수
export const performLogout = async (): Promise<void> => {
  try {
    console.log('로그아웃 시작...');
    
    const response = await fetch('/api/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // 세션 쿠키 포함
    });
    
    if (response.ok) {
      console.log('서버 로그아웃 성공');
    } else {
      console.error('서버 로그아웃 실패, 상태 코드:', response.status);
    }
  } catch (error) {
    console.error('로그아웃 요청 실패:', error);
  } finally {
    // 서버 응답 성공 여부와 관계없이 클라이언트 정리 수행
    console.log('클라이언트 데이터 정리 중...');
    
    // 모든 캐시 데이터 클리어
    queryClient.clear();
    
    // 로컬 스토리지 정리 (있다면)
    localStorage.clear();
    sessionStorage.clear();
    
    // 로그인 페이지로 강제 리다이렉트
    console.log('로그인 페이지로 이동...');
    window.location.replace('/auth');
  }
};