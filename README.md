# Playground!

목적은 무조건 재미. 빌드 도구 없는 정적 사이트라서 파일 그대로 배포하면 돼.

## 구조

```
index.html        섹션이 위에서 아래로 쌓이는 한 페이지
css/styles.css    색, 폰트, 레이아웃 (맨 위 :root 토큰만 바꿔도 분위기가 바뀜)

폰트: Fraunces(제목), Pretendard(본문), Noto Serif KR(한글 제목 대체)
js/fx.js          반짝이/색종이 캔버스 (FX.burst, FX.confetti)
js/piano.js       키보드 피아노
js/main.js        띠 복제, 히어로 미니 건반, 색종이 버튼
vercel.json       Vercel 설정
```

## 피아노 키 배치

실제 피아노처럼 **흰 건반 줄 바로 윗줄이 검은 건반**이야. 자판 윗줄은 아랫줄보다 반 칸 어긋나 있어서 `S` 는 `Z`·`X` 사이, `2` 는 `Q`·`W` 사이에 놓이니까, 눈에 보이는 위치 그대로 짚으면 돼.

| 단 | 흰 건반 | 검은 건반 | 음 |
| --- | --- | --- | --- |
| 아랫단 | `Z X C V B N M , . /` | `S D` `G H J` `L ;` | C4 ~ E5 (Z가 맨 아래 도) |
| 윗단 | `Q W E R T Y U I O P [ ]` | `2 3` `5 6 7` `9 0` `=` | C5 ~ G6 |
| 스페이스 | | | 누르는 동안 서스테인 |
| 왼쪽 Shift | | | 서스테인 고정/해제 (Pedal 칩으로도 가능) |

두 단은 C5~E5 에서 겹쳐(양손용). `e.code` 로 받아서 한글 입력 상태에서도 똑같이 동작해. 배치를 바꾸려면 `js/piano.js` 위쪽의 `LOWER_*`, `UPPER_*` 만 고치면 돼.

## 소리와 녹음

- 음색 12종(Piano, E-Piano, Organ, Music box, Marimba, Harp, Strings, Brass, Flute, Synth, 8-bit, Bell) + 리버브 슬라이더. 음색은 `js/piano.js` 의 `noteOn()` 안에 하나씩 들어 있어서 `else if (v === '이름')` 블록과 `VOICES` 배열 한 줄만 추가하면 늘어나.
- **Rec** 을 누르면 표시 칸이 피아노 롤로 바뀌고, 끝나면 목록에 테이크가 쌓여. **Save** 를 눌러야 저장돼. 저장 위치는 이 브라우저의 `localStorage` (키 `playground.takes.v1`)라서 기기와 브라우저마다 따로야.
- **Rec over**: 저장한 테이크를 3-2-1 카운트 뒤에 틀면서 그 위에 겹쳐 녹음해. 결과는 새 테이크가 되고 층(layer)마다 롤 색이 달라. 이름은 눌러서 바꿀 수 있어.

## 장난감 03개

- **01 Keyboard Piano** `js/piano.js`
- **02 Cherry Slot** `js/slot.js` : 스페이스 / Pull / 레버. 가운데 줄 결과를 먼저 정하고 그 칸에 멈추게 해서, 대략 5번에 1번은 맞아. 확률은 `pickResult()` 의 `0.2` 만 고치면 돼.
- **03 Palette Gacha** `js/gacha.js` : Roll 한 번에 5색. 등급(Common / Rare / Super rare / Legend)마다 색 만드는 방식이 달라. Lock 한 색은 유지하고 그 색의 색상(hue)을 기준으로 나머지를 뽑아. 색을 누르면 HEX, Copy all, Copy CSS. Save 한 팔레트는 `localStorage` 키 `playground.palettes.v1` 에 저장돼.
- `js/sfx.js` : 슬롯과 가챠가 같이 쓰는 효과음(`Sfx`). `data-sfx` 가 달린 버튼은 전부 같이 켜지고 꺼져.
- 스페이스 주인: 화면 가운데 줄에 걸친 섹션이 정해(`Toy.active`, `js/main.js`). 피아노 / 슬롯 / 가챠가 스페이스를 나눠 써도 안 겹쳐.

## 코인 게임 (슬롯 · 가챠 · 피아노 · 상점이 하나로 이어져 있어)

- 코인은 상단바 오른쪽에 보여. 저장 위치는 이 브라우저의 `localStorage` 키 `playground.game.v1` 이야. 기기와 브라우저마다 따로야.
- **버는 법**: 슬롯 잭팟(체리 150, 세븐 60, 스타 30, 하트 18, 라임 10) · 가챠 Super rare +15 / Legend +60 (8초에 한 번만) · 피아노 따라치기를 한 번도 안 틀리고 끝내기(처음은 2배, 이후 25%) · 미션 · 데일리 선물.
- **쓰는 법**: 슬롯 한 번에 4코인. 코인이 모자라면 공짜 스핀이 나와서 막히지 않아.
- **상점**: 잭팟 확률, 체리 비중, 싼 심볼 비중 줄이기(Lime / Heart / Star Repellent), 배당, 스핀 값, 체리 2개 위로금, Auto Pull, 가챠 보너스, 연주 코인.
- 숫자와 아이템은 전부 `js/game.js` 맨 위에서 고쳐(`PAY`, `BASE`, `ITEMS`, `MISSIONS`). 새 장난감에서 코인을 주고 싶으면 `Game.add(n)` 한 줄이면 돼.
- `js/layout.js` 는 Layout Shuffle. 캔버스에 그려서 `Save PNG` 로 내려받을 수 있고, `Colors: Gacha` 로 가챠 팔레트를 가져와.

## 로컬에서 보기

```bash
npx serve .
```

`index.html` 을 더블클릭해서 열어도 돼.

## GitHub + Vercel 배포

```bash
git init
git add .
git commit -m "Playground!"
git branch -M main
git remote add origin https://github.com/<내 아이디>/<저장소 이름>.git
git push -u origin main
```

1. vercel.com 에서 **Add New → Project** 를 누르고 방금 올린 저장소를 Import.
2. Framework Preset 은 **Other**, Build Command 와 Output Directory 는 비워둬.
3. **Deploy**. 이후엔 `git push` 할 때마다 자동으로 다시 배포돼.

## 새 섹션 추가하는 법

1. `index.html` 아래쪽의 "섹션 템플릿" 주석을 복사해서 `</main>` 앞에 붙여넣기.
2. `--band` 색만 바꾸면 물결 가장자리까지 같이 바뀜 (`--lime`, `--blush`, `--pink`, `--cream`).
3. 소리·반짝이가 필요하면 `FX.burst(x, y, width)` 와 `FX.confetti()` 를 어디서든 호출.
4. 자바스크립트는 `js/` 에 파일을 하나 만들고 `index.html` 맨 아래 `<script>` 에 추가.
5. 토이 박스의 "Slot open" 알약을 새 섹션 링크(`<a class="bigpill ...">`)로 바꾸면 끝.


## Cherry Bank (마감 · ATM)
- 슬롯은 한 번 돌릴 때마다 코인이 들고, 코인이 모자라면 못 돌려. 피아노 · 가챠 · 미션으로 벌어와.
- Due 5번, 마감 하나는 3라운드(슬롯 12번씩). ATM 에 목표 코인을 입금해야 넘어가고, 입금한 코인은 라운드마다 7% 이자가 붙어.
- 목표를 일찍 채우면 Pay now 로 보너스, 못 채우고 마감이 끝나면 계정이 닫히고(New run) 결과가 나와.
- 클리어하면 전화 보너스 3개 중 1개 선택(다음 마감을 넘기면 사라져). 전부 넘기면 Next loop 로 목표가 커져.
- 규칙 숫자는 `js/game.js` 맨 위(TARGETS, ROUNDS, ROUND_SPINS, INTEREST, 배당 등)에서 고쳐. 저장 키는 `playground.game.v2`.
- 대각선 3개(같은 심볼)는 그 심볼 잭팟의 15%. Due 3부터 Bandit 이 나오고, Bandit 잭팟이면 지갑의 25%(최소 10)를 뺏겨. 상점의 Padlock 으로 줄일 수 있어.
- 미션을 8개 다 받으면 새 세트로 바뀌어.
