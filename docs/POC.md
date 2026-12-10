# V0.5 기관 시트 연동
기관 계정의 기존 가상 데이터 통합운영관리 시트를 사용한다. 실제 개인정보 금지. 신규 Apps Script 프로젝트에서 gas/Code.gs와 manifest를 설정한다.
Script Properties: MODE=POC_ONLY, SPREADSHEET_ID(기관 개발용 시트 ID), PEPPER(32자 이상 무작위 비밀), DEMO_CODE_A(20자 이상 무작위 접속코드). ID 및 비밀값을 GitHub에 저장하지 않는다.
편집기에서 connectExistingDemo를 수동 실행하면 기존 8개 코어 시트의 헤더를 검증하고 시연 봉사자의 코드 검증값을 저장한다. 시트 덮어쓰기 없음. 일정 시연일이 오늘과 다르면 S-DEMO-01 회기일을 현재 한국 날짜로 변경한다.
웹앱 배포(실행 사용자 본인 / 접근 누구나)는 기관 정책 허용 시에만 수행하고, /exec 주소를 config.js의 endpoint로 지정하여 mode=poc으로 변경한다. 기본은 demo로 유지. CORS·리디렉션 실패 시 no-cors 금지, HTMLService 대안 검토.
DELIVERY_LOG의 recipient_id/service_date/quantity/schedule_id는 배달 저장 당시 스냅샷으로 기록되어 월별실적 수식에서 자동 집계된다. 동일 request_id는 재저장하지 않는다. 실제 통신/동시성/보안 검증은 미실행. 관리자 인증, 감사로그, 모니터링 후속조치, 승인 봉사시간 및 내방 수령 집계, 세션 정리, 백업 등은 후속 개발. 전역 로그인 잠금은 운영 전 교체. 실제 데이터 투입 전 기관 승인 필수.
