import React, { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [apiStatus, setApiStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/health')
      .then(res => res.json())
      .then(data => {
        setApiStatus(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('API 연결 오류:', err);
        setLoading(false);
      });
  }, []);

  return (
    <div className="App">
      <header className="App-header">
        <h1>쉬운 운영 LoBo-01</h1>
        <p>마이그레이션 프로젝트</p>
        
        <div className="status-card">
          <h2>서버 상태</h2>
          {loading ? (
            <p>로딩 중...</p>
          ) : apiStatus ? (
            <div>
              <p className="status-ok">✅ 서버 연결 성공</p>
              <p>환경: {apiStatus.environment}</p>
              <p>시간: {new Date(apiStatus.timestamp).toLocaleString('ko-KR')}</p>
            </div>
          ) : (
            <p className="status-error">❌ 서버 연결 실패</p>
          )}
        </div>

        <div className="info-card">
          <h2>다음 단계</h2>
          <ul>
            <li>원본 소스 코드 통합</li>
            <li>데이터베이스 복원 (npm run restore)</li>
            <li>API 라우트 구현</li>
            <li>UI 컴포넌트 마이그레이션</li>
          </ul>
        </div>
      </header>
    </div>
  );
}

export default App;
