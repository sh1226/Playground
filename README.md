# 꿀잼 놀이터

목적은 무조건 재미. 빌드 도구 없는 정적 사이트라서 파일 그대로 배포하면 돼.

## 구조

```
index.html        섹션이 위에서 아래로 쌓이는 한 페이지
css/styles.css    색, 폰트, 레이아웃 (맨 위 :root 토큰만 바꿔도 분위기가 바뀜)
js/fx.js          반짝이/색종이 캔버스 (FX.burst, FX.confetti)
js/piano.js       키보드 피아노
js/main.js        띠 복제, 히어로 미니 건반, 색종이 버튼
vercel.json       Vercel 설정
```

## 피아노 키 배치

| 줄 | 키 | 음 |
| --- | --- | --- |
| 아랫줄 | `Z X C V B N M ,` | 도 레 미 파 솔 라 시 도 (Z가 맨 아래 도, C4) |
| 가운뎃줄 | `A S D F G H J K` (`L` `;`) | 한 옥타브 위 도부터. `,` 와 `A` 는 같은 도 |
| 윗줄 | `Q W E R T Y U I O P [ ]` | 전부 검은 건반, 낮은 음부터 순서대로 |
| 스페이스 | | 서스테인 페달 |

`e.code` 로 받아서 한글 입력 상태에서도 똑같이 동작해. 배치를 바꾸려면 `js/piano.js` 위쪽의 `ROW_LOW`, `ROW_MID`, `ROW_BLK` 배열만 고치면 돼.

## 로컬에서 보기

```bash
npx serve .
```

`index.html` 을 더블클릭해서 열어도 돼.

## GitHub + Vercel 배포

```bash
git init
git add .
git commit -m "꿀잼 놀이터"
git branch -M main
git remote add origin https://github.com/<내 아이디>/<저장소 이름>.git
git push -u origin main
```

1. vercel.com 에서 **Add New → Project** 를 누르고 방금 올린 저장소를 Import.
2. Framework Preset 은 **Other**, Build Command 와 Output Directory 는 비워둬.
3. **Deploy**. 이후엔 `git push` 할 때마다 자동으로 다시 배포돼.

## 새 섹션 추가하는 법

1. `index.html` 아래쪽의 "섹션 템플릿" 주석을 복사해서 `</main>` 앞에 붙여넣기.
2. `--band` 색만 바꾸면 물결 가장자리까지 같이 바뀜 (`--pink`, `--blue`, `--lilac`, `--yellow`, `--orange`, `--lime`).
3. 소리·반짝이가 필요하면 `FX.burst(x, y, hue, width)` 와 `FX.confetti()` 를 어디서든 호출.
4. 자바스크립트는 `js/` 에 파일을 하나 만들고 `index.html` 맨 아래 `<script>` 에 추가.
5. "다음 장난감" 카드의 빈 자리를 새 섹션 링크로 바꾸면 끝.
