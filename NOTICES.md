# 외부 자료 고지

## MIT License

- three.js r128 — Copyright 2010-2021 Three.js Authors
- Microsoft Rocketbox Avatar Library — Copyright (c) Microsoft Corporation (모형과 질감을 줄이고 다시 구움)
- ez-tree — Copyright (c) 2024 Daniel Greenheck
- wantaekchoi/seoul-subway — Copyright (c) 2026 wantaek

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Apache License 2.0

- Qwen3-TTS 1.7B — Copyright (c) Alibaba Cloud (안내 방송 음성을 만드는 데 사용, voice/). 실제 성우의 목소리가 아니라 글 설명만으로 새로 만든 가상의 목소리입니다.

라이선스 전문: https://www.apache.org/licenses/LICENSE-2.0

## ODbL 1.0

`map.json`, `routes.json`, `data.js`의 선로·역·물길은 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자와 Overture Maps Foundation의 자료를 가공한 것이며, [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)을 따릅니다.
역마다의 승강장 배치(섬식·상대식)는 위 지도 자료와 [영어](https://en.wikipedia.org)·[한국어 위키백과](https://ko.wikipedia.org)의 역 문서(CC BY-SA 4.0)에 적힌 승강장 수와 배치표를 읽어 가렸습니다.

## 공공데이터

- 1~9호선 시간표: 서울 열린데이터광장
- 행정구역 경계: 통계청 SGIS, 공공누리 제1유형(출처 표시), southkorea/southkorea-maps 가공본

## CC0

- ambientCG 재질, Poly Haven `kloppenheim_06`
- 비발디 Op.3 No.6 악보: Mutopia Project (Felix Janda)

## 실제 열차 녹음 (`run/`)

[Freesound](https://freesound.org)의 녹음에서 말소리와 안내 방송이 없는 구간만 잘라 낮은 소리를 줄이고 크기를 맞춘 것입니다(`tools/rail_rec.py`).

- CC BY 4.0, kasparbossers: [1호선 855257](https://freesound.org/people/kasparbossers/sounds/855257/), [2호선 885706](https://freesound.org/people/kasparbossers/sounds/885706/), [5호선 855258](https://freesound.org/people/kasparbossers/sounds/855258/)
- CC BY 4.0, ultradust: [4호선 167737](https://freesound.org/people/ultradust/sounds/167737/)
- CC BY 4.0, caquet: 레일 이음매를 지나는 소리 [Inside Train Wagon 157492](https://freesound.org/people/caquet/sounds/157492/). 이음매를 지나는 순간만 잘라 바탕 소음을 덜어 냈습니다(`tools/joint_rec.py`)
- CC Sampling Plus 1.0, dorimcheon: [7호선 32872](https://freesound.org/people/dorimcheon/sounds/32872/)
- CC0: MPooman [KTX 652702](https://freesound.org/people/MPooman/sounds/652702/), [8호선 663788](https://freesound.org/people/MPooman/sounds/663788/), dikolson [서울 419485](https://freesound.org/people/dikolson/sounds/419485/), [419486](https://freesound.org/people/dikolson/sounds/419486/)

무전 목소리(voice/radio-*.js)도 실제 사람의 목소리가 아니다. 관제와 "나"는 Qwen3-TTS로 글 설명만으로 새로 만든 가상의 목소리이고, 기관사는 Supertonic 3의 기본 목소리로 만들었다.

## 철로 높이

- 둑, 옹벽, 길과 엇갈리는 곳: © OpenStreetMap 기여자, ODbL 1.0 (Geofabrik 한국 추출본)
- 땅 높이: Copernicus DEM GLO-30. © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved

## 선로 둘레의 건물, 도로, 산 (`town/`), 역 출구 (`exits.json`, `names.json`)

- 건물·도로·물·땅 쓰임·출구·계단·승강장 번호: © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자, ODbL 1.0 (Geofabrik 한국 추출본). 이를 가공한 `town/`, `exits.json`도 ODbL 1.0을 따른다
- OpenStreetMap에 없는 건물 윤곽: Overture Maps Foundation 2026-12-16 배포본의 East Asian Buildings (Shi Q. 외, [doi:10.5281/zenodo.8174931](https://doi.org/10.5281/zenodo.8174931)), 모양을 단순하게 고침
- 땅 높이와 산줄기: Copernicus DEM GLO-30 (위와 같은 저작권 표기)
