# Google 연동 기술검증
개인 개발용 Google 계정의 신규 Apps Script 프로젝트에서 gas/Code.gs와 manifest를 설정한다. Script Properties: MODE=POC_ONLY, PEPPER(32바이트 이상 무작위 비밀), DEMO_CODE_A(20자 이상 무작위 코드). 비밀값은 공개하지 않는다. setupDemo를 실행하여 비공개 테스트 시트를 만든다. 실제 대상자 입력 금지.
테스트용 웹앱은 실행 사용자 본인, 접근 누구나(계정 정책 허용 시)로 배포. /exec 주소만 config.js에 설정하고 mode를 poc로 바꾼다. CORS 또는 리디렉션 실패 시 no-cors 우회 금지; GAS HTMLService 대안 검토.
검수: 미인증 접근, 타조 접근, 세션 만료, 중복 request_id, 버전 충돌, 동시 쓰기, CORS, 모바일. 현재 실제 GAS 배포/검수 미실행. PoC 전역 5회 잠금은 서비스 거부 위험이 있어 운영 전 개인 식별 기반 제한 및 남용 방어로 교체한다. 세션 정리, 감사로그, 관리자 인증, 오프라인 큐, 백업, 티맵, 기관 이관은 후속 개발 대상. MONITORING 및 AUDIT_LOG는 초기화만 수행. 관리자 직접 시트 수정과 API 동시 쓰기는 금지한다. 테스트 종료 후 공개 테스트 배포 중지. 실제 개인정보는 기관 승인 및 보안검수 후에만 사용.
