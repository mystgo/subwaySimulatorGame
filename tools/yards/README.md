역마다 선로와 승강장 배치(`routes.json`의 `y`)를 만드는 도구입니다. 저장소 맨 위 폴더에서 차례로 돌립니다.

1. `scan.py`: Overture(오픈스트리트맵)의 선로·승강장 모양을 역마다 가로로 잘라 단면을 뽑습니다. `ov_segment.jsonl`(선로)과 `pf_infrastructure.jsonl`(승강장)이 있어야 합니다.
2. `encode.py`: 단면을 글자로 줄입니다. `o` 우리 노선의 두 선로, `t` 다른 선로, `P` 승강장. 두 `o` 사이에 `P`가 있으면 섬식입니다.
3. `wiki_fetch.py`, `wiki_parse.py`: 지도에 승강장이 없는 지하역은 영어 위키백과의 역 정보(승강장 수, 배치표)로 섬식인지 상대식인지 가립니다.
4. `apply.py`: `routes.json`에 적습니다. 그다음 `tools/pack.py`를 돌립니다.

역 사이 선로 수(`routes.json`의 `l`: 시작 m, 코드. 100 단선, 0 복선, 2·20 한쪽에 두 선로가 더 있는 복복선, 22 양쪽)는 `tracks_scan.py`가 100m마다 지도를 잘라 세고 `tracks.py`가 구간으로 묶어 적습니다.

기차가 서지 않고 지나는 전철역(남영, 노량진 …)은 `passing.py <routes.json 경로>`가 지도에서 찾아 넣습니다. `y`의 `-`는 우리 선로 바로 옆에 승강장이 없다는 뜻입니다.

지하 환승역처럼 지도로 가려지지 않는 곳은 한국어 위키백과의 승강장 그림으로 정했습니다: `kowiki_fetch.py`, `kowiki_parse.py`, `kowiki_apply.py`. 이미 확인된 332곳 가운데 330곳이 그림과 같았습니다.
