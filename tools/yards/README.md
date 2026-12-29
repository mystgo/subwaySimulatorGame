역마다 선로와 승강장 배치(`routes.json`의 `y`)를 만드는 도구입니다. 저장소 맨 위 폴더에서 차례로 돌립니다.

1. `scan.py`: Overture(오픈스트리트맵)의 선로·승강장 모양을 역마다 가로로 잘라 단면을 뽑습니다. `ov_segment.jsonl`(선로)과 `pf_infrastructure.jsonl`(승강장)이 있어야 합니다.
2. `encode.py`: 단면을 글자로 줄입니다. `o` 우리 노선의 두 선로, `t` 다른 선로, `P` 승강장. 두 `o` 사이에 `P`가 있으면 섬식입니다.
3. `wiki_fetch.py`, `wiki_parse.py`: 지도에 승강장이 없는 지하역은 영어 위키백과의 역 정보(승강장 수, 배치표)로 섬식인지 상대식인지 가립니다.
4. `apply.py`: `routes.json`에 적습니다. 그다음 `tools/pack.py`를 돌립니다.
