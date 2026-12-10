# V0.9.2 Apps Script 없는 실데이터 검수

기존 AWS 등 기관 승인된 HTTPS 서버에서 Node 22 이상으로 server/pilot-server.mjs를 실행한다. 공개 Pages는 pilot.html에서 43자리(256bit) 서버 난수 코드만 입력한다. 실제 정보는 기관 비공개 Google Sheets API의 읽기 전용 응답이며 저장소에 넣지 않는다. 정식 실적을 기록하거나 잠정 배정을 확정하지 않는다. 실제 도로/지도 API 호출도 하지 않는다.

## 서버 배포 전제
- 기관 승인된 Google Cloud 서비스 계정과 Sheets API 사용 권한. 해당 통합운영관리 시트에 읽기 권한만 부여한다. 키 파일은 공개 저장소/채팅에 넣지 않고 서버의 제한된 파일에 저장한다. 서비스 계정 사용 승인과 개인 정보 처리 근거 확인 전 공유하지 않는다.
- 서버에서 node server/issue-pilot-codes.mjs /기관전용/비공개경로 실행. 43자리 코드 5개와 SHA-256 검증값을 각각 권한 0600 파일로 생성한다. 기존 예비 코드는 재사용하지 않는다. 발급 파일은 기관 담당자만 접근. 안전하게 코드 전달 후 발급 파일 보존 여부를 결정한다.
- 환경변수 GOOGLE_APPLICATION_CREDENTIALS, SHEET_ID, TEAM_CODE_HASH_FILE, PORT(기본 8792), PILOT_ENABLED=YES(검수 승인 후). systemd에서 최소 권한 계정으로 실행. Caddy 등 HTTPS 프록시로 /meal-pilot/api 경로를 127.0.0.1:8792로 전달. 프록시의 X-Forwarded-For 헤더는 신뢰 가능한 값으로 덮어쓰고 요청 본문·토큰 로깅 금지. 배달팀 코드 회수는 서버 검증값 파일을 제거/교체하여 수행한다. 기관 운영팀만 서버에 접근.
- config.js의 pilotApi에 검증된 HTTPS 서버 주소(/meal-pilot/api)만 설정. 실제 주소/코드/시트 ID는 저장소 금지. 공개 URL 검증과 비로그인 차단, A/B 교차 접근, 만료/회수, 중복/누락 및 시트 실값 대조 후 사용. 서비스 비활성은 PILOT_ENABLED 제거 후 재시작.
- 테스트에서는 실제 배달기록 및 월별실적을 수정하지 않는다. 실시간 저장을 원하는 경우 별도 승인 및 검수 뒤 쓰기 전용 API 설계.
