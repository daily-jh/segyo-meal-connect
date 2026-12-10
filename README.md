# 세교 맛-잇다 — V0.6.1 PoC
오산세교종합사회복지관 배달봉사자 전용 웹앱. V1.3 설계 기반. 가상 데이터 전용이며 실제 개인정보 입력 금지.
GitHub Pages + Google Apps Script + Google Sheets. 별도 서버 없음.
시연 코드: DEMO-A. 새로고침 시 초기화. 실제 인증·관리자·GAS 배포 검증 전 운영 금지.
설정: Settings > Pages > Deploy from a branch > main / root. GAS 연결은 docs/POC.md 참조. 기관용 기존 통합관리 시트 스키마 및 월별 집계용 스냅샷을 지원한다.

공개 관리자 시연: admin.html (독립 가상 데이터). 실제 기관 관리자 조회는 GAS Admin.html 및 별도 인증 배포 필요.

기관 시트 10개 탭 및 열 제목·상태 한글화. GAS 한글 데이터 계약 적용. 운영 보안검수는 별도 필요.
