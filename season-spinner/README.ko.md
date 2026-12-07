[English](README.md) | **한국어**

# 계절 스피너 (season-spinner)

Claude가 일하는 동안 나오는 스피너 줄(`✻ Enchanting… (14s · ↓ 620 tokens)`)에서, 별표와 단어 위로 계절 색 띠가 물결처럼 왼쪽에서 오른쪽으로 지나가게 하는 mod입니다.

<img src="../docs/season-spinner.svg" alt="작업 중 스피너 줄: 계절 색 띠가 단어 위를 지나가고, 괄호 안 시간·토큰도 계절 색. 봄·여름·가을·겨울 비교" width="100%">

```
✻ Enchanting… (14s · ↓ 620 tokens · thought for 3s)
    ^^^ 계절 색 띠가 한 칸씩 지나감, 나머지 글자는 옅은 계절 색
```

- 원래 스피너 줄 대신 한 줄을 직접 그립니다. 별표·단어·괄호 안 `(5s · ↓ 369 tokens · thought for 3s)`까지 모두 계절 색이고, 숫자는 진하게 나머지는 옅게 칠합니다
- 시간·생각한 시간은 직접 재고, 토큰은 끝난 응답은 실제 값, 받는 중인 응답은 글자 수로 어림잡아서 원래 스피너와 몇 개 차이 날 수 있습니다
- 작업하는 동안만 0.1초마다 움직이고, 쉬는 동안은 아무것도 돌지 않습니다
- 줄 수는 원래 스피너와 같은 1줄입니다
- 터미널에서만 그립니다. 데스크톱 앱에서는 원래 스피너 그대로입니다

## 설치

Claude Code 터미널의 프롬프트에서:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install season-spinner@claude-code-mods
```

첫 번째(마켓플레이스 등록)는 컴퓨터마다 처음 한 번만 하면 됩니다. 이미 등록했다면 두 번째만 하세요.

설치 범위는 `user`에서 Enter. 재시작 없이 바로 동작합니다. Claude Code v2.1.287 이상.

이미 다른 mod를 쓰고 있다면 셸에서 `claude plugin marketplace update claude-code-mods`를 먼저 하세요. 업데이트는 `claude plugin update season-spinner@claude-code-mods` 뒤에 `/reload-plugins` ([자세히](../README.ko.md#업데이트-이미-쓰고-있다면)).

## 계절 색

chat-theme에서 계절 팔레트를 골라 두었으면(`/theme-chat spring` 같은 고정이든 `auto`든) 그 계절을 따라가고, 바꾸면 스피너 색도 바로 바뀝니다. `default` 팔레트면 Claude 주황(입력칸 `/color orange`, 사이드바 강조색과 같은 색)이고, chat-theme이 없으면 날짜로 지금 계절을 고릅니다.

| 계절 | 띠 색 |
|---|---|
| 봄 (3~5월) | 벚꽃 연분홍 `#f7a8c4` |
| 여름 (6~8월) | 바다 파랑 `#3fa7e0` |
| 가을 (9~11월) | 단풍 빨강 `#d9453b` |
| 겨울 (12~2월) | 얼음 하늘색 `#a8d8f0` |
| chat-theme `default` | Claude 주황 `#d97757` |
| chat-theme `mono` | 흰색 `#f2f2f2` |

## 명령

- `/season-spinner on | off`: 켜기/끄기 (다음 세션에도 유지)
- `/season-spinner`: 지금 설정과 계절 확인

## 안 보이면

- 색이 이상하면 터미널이 24비트 색(truecolor)을 지원하는지 확인하세요
- 띠 속도는 `hooks/register.tsx`의 `FRAME_MS`, 띠 폭은 `BAND`, 색은 `SEASONS`에서 바꿀 수 있습니다

