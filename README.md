# 한국 철도 시뮬레이터

서울 1~9호선과 수도권 전철, KTX, SRT, ITX-새마을, 무궁화호를 지도에서 보고 3D 운전실에서 직접 운전하는 웹 게임입니다.

**바로 하기:** https://mystgo.github.io/subwaySimulatorGame/

## 앱으로 설치

- 안드로이드·컴퓨터(크롬, 엣지): 화면 위쪽 **앱 설치** 버튼
- 아이폰·아이패드(사파리): **공유 → 홈 화면에 추가**

한 번 열면 지도는 인터넷 없이도 열립니다. 3D 운전은 한 번 해 본 뒤부터 인터넷 없이도 됩니다.

## 직접 실행

빌드 과정이 없는 정적 웹 게임입니다. 이 폴더에서 `python3 -m http.server` 를 실행하고 http://localhost:8000 을 엽니다.

## 구성

- `sim.js` 노선·운행 계산과 지도, `drive.js` 3D 운전, `cab.js` 차종별 운전실 내부, `dash.js` 계기판, `mission.js` 미션(목표·별·승진), `gfx.js` 재질·후처리·군중, `world.js` 풍경·승강장·날씨, `trains.js` 차량, `noses.js` KTX·ITX 등 간선 열차의 앞머리, `way.js` 승강장의 장애물과 돌아가는 길, `life.js` 승객·승무원의 행동, `event.js` 돌발 상황(소매치기, 취객, 말다툼, 쓰러진 승객, 문에 낀 가방), `fault.js` 비상상황(출입문·동력·브레이크 고장, 단전, 신호 장애, 객실 연기, 선로 이물질)과 직원·소방대원·작업자의 처리 장면, `sound.js` 노선별 주행 소리(표 `RAIL`, `TONE`)와 안내방송 알림음, `dash.js` 노선별 계기판(실제 운전대의 복제가 아니라 분위기를 참고한 디자인), `guide.js` 초보 안내와 연습 운전, `ui.js` 화면과 입력
- `run/b/` 실제 열차 녹음 조각(출발, 주행, 정차). 원본에 섞인 안내 방송과 말소리가 없는 구간만 쓴다. `sound.js`의 표 `REAL`이 노선마다 어떤 녹음을 쓸지 정하고, 게임 속도에 맞는 순간을 이어 튼다. 자기 노선 녹음이 없는 노선은 비슷한 차량의 녹음을 음높이를 바꿔 쓴다. 다시 만들기: `tools/rail_rec.py`
- `voice/b/` 안내 방송 녹음(노선별 묶음). 만든 녹음을 `tools/voice_soft.py`로 한 번 더 다듬어 억양의 폭을 줄인 것이다. 아래 도구들이 만드는 `voice/*.js`는 다듬기 전이므로 작업 폴더에 묶은 뒤 이 도구를 거쳐 `voice/b/`에 넣는다. `voice/`에는 무전 녹음만 있다. 역이나 문구를 바꾸면 `tools/voice_qwen.py`(녹음)와 `tools/voice.py pack`(묶기)으로 다시 만든다. 영어 역 이름은 `tools/roman.py`가 만든다. 녹음이 없는 문장은 기기의 음성 읽기로 대신한다
- `routes.json` 59개 운행 계통(EPSG:5179 기준 이동 좌표, 미터), `map.json` 행정구역과 물길
- `manifest.webmanifest`, `sw.js`, `pwa.js`, `icons/` 앱 설치와 오프라인 실행
- `desk.js` 3D 운전대: 바늘 계기 또는 운전 화면, 표시등, 끌어서 움직이는 제어기와 누르는 단추. 기본은 `dash.js`의 큰 계기판이고, 메뉴의 "실감 운전대"를 켜면 이 화면이 된다. 문 상태와 승객 수는 어느 쪽에서나 오른쪽 태블릿(`tabHud`)에 보인다
- 종착역 방송은 `tools/voice_last.py`로 만들어 `voice/last.js`로 묶는다. 앞마디만 새로 녹음하고 역 이름은 있던 녹음을 잘라 잇는다. 역 이름 녹음을 바꾸면 `cut`과 `pack`을 다시 돌린다
- 출발 전 승강장 방송(곧 출발하니 빨리 타 달라는 말)은 `tools/voice_plat.py`로 만들어 `voice/plat.js`로 묶는다. 행선지나 열차 이름이 늘면 그 파일의 목록도 늘린다. 없는 행선지는 이름 없는 문장으로 대신한다
- 출발한 뒤 나오는 ‘어디에서 어디까지 가는 열차’ 방송은 `tools/voice_dep.py`가 `tools/dep_text.json`의 문장으로 만들어 `voice/dep-*.js`로 묶는다. 문장은 `sound.js`의 `depText`와 같아야 한다
- 편하게 주고받는 무전 말(`radio.js`의 `TALK`, `CALLS`)은 `tools/voice_talk.py`로 만들어 `voice/radio-t*.js`로 묶는다
- 무전 목소리는 `tools/voice_radio.py`(관제, 나)와 `tools/voice_driver.py`(기관사)로 만들어 `voice/radio-*.js`로 묶는다. 비상상황의 방송과 무전은 `tools/voice_emg.py`로 만들어 `voice/emg.js`, `voice/emg2.js`, `voice/emg3.js`(역 사이 비상 제동에 119와 112가 오는 상황)로 묶는다. 문장은 `radio.js`, `fault.js`와 글자까지 같아야 한다
- `radio.js` 무전(관제, 앞·뒤·맞은편 열차, 다른 노선). 상대의 실제 위치와 속도로 답한다. 편성(KTX 20량, 산천 10량과 10+10량 연결 등)은 `sim.js`의 `FORMS`
- `routes.json`의 `w`는 옆 선로까지의 실제 간격이다. 한강철교의 A·B(단선)·C·D(복선) 다리도 이 값으로 떨어져 선다. `tools/yards`에서 unfold, regeom, tunnels, tracks_scan, tracks, fixes, crossings 순으로 돌린 뒤 `tools/pack.py`를 실행한다. `fixes`는 지도 단면과 위키백과를 사람이 맞춰 보고 고친 역이고, `crossings`는 도로 자료(`road_fetch`)로 노선의 철교·굴다리·고가도로·육교 자리(`x`)를 찾는다. 옆 선로는 게임이 줄마다 끝까지 이어 만들며(`drive.js`의 `sideTracks`), 끊어진 줄이 없는지는 `tools/yards/check_tracks.js`의 방법으로 전 노선을 확인한다. `audit_sections`, `audit_station`, `audit_line`은 모든 역과 역 사이 100m마다의 선로를 지도와 견주어 다른 곳을 뽑는다
- 승강장 높이는 서는 열차 종류로 정한다(전동차·ITX-청춘 1.1m, 일반 열차와 KTX 0.5m)
- `tools/` 데이터 가공 스크립트
- `data.js`, `assets/pack*.js`, `assets/crowd.js`는 `python3 tools/pack.py`가 json과 webp로 만든 묶음입니다. 자료를 바꾸면 다시 실행하고 `sw.js`의 `BIG` 번호를 올리세요. fetch가 막힌 뷰어에서도 열리게 하려고 `<script>`로 읽습니다.

## 데이터 출처

- 선로·역: © OpenStreetMap 기여자(ODbL), Overture Maps 2026-12-16 배포본, wantaekchoi/seoul-subway
- 역의 선로·승강장 배치: 위 지도 자료와 영어 위키백과. 만드는 법은 `tools/yards`
- 1~9호선 시간표: 서울 열린데이터광장, wantaekchoi/seoul-subway 가공본 (`timetable.json`, `tools/build_timetable.py`)
- 행정구역: 통계청 SGIS(공공누리 제1유형), southkorea/southkorea-maps
- three.js r128 (MIT)
- 열차 소리: Freesound의 실제 녹음(CC BY, CC0, Sampling+), 목록은 NOTICES.md
- 알림음: 새로 지은 가락. 5~8호선 환승 음악은 비발디 Op.3 No.6 (악보: Mutopia Project, Felix Janda, CC0)을 합성음으로 연주
- 사람: Microsoft Rocketbox Avatar Library (MIT), 축소·재굽기 (`assets/p*.webp`, `people.*`)
- 재질: ambientCG (CC0), 하늘: Poly Haven kloppenheim_06 (CC0)
- 나무: ez-tree, Daniel Greenheck (MIT)로 만든 모형을 그림판으로 구움
- 건물 외벽·자갈: Blender로 직접 제작 (`tools/assets/`)

1~9호선 외 노선의 운행 시각과 모든 제한 속도는 게임용으로 계산한 값입니다.

외부 자료의 라이선스 전문은 [NOTICES.md](NOTICES.md)에 있습니다.

돌발 상황(쓰러진 승객, 소매치기, 취객, 말다툼, 문에 낀 가방)이 생기면 화면 오른쪽 아래 버튼으로 조치를 고릅니다. 대응에 따라 다음 역 점수가 오르내립니다. 출입문·동력·브레이크 고장, 단전, 신호 장애, 객실 연기, 선로 이물질 같은 비상상황도 일어나며, 역 직원과 소방대원, 작업자가 와서 처리합니다. 객실에 연기가 나면 그 자리에 세우고 119를 부르며, 소방대가 선로로 달려와 불을 끈 뒤에 출발합니다. 운전 시작 창의 ‘돌발·비상상황’에서 한 가지를 골라 연습할 수 있습니다. 단선 구간은 단선으로, 복복선 구간은 네 줄로 나오고, 단선에서는 마주 오는 열차가 역에서 기다립니다.
