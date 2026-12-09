[English](README.md) | **한국어**

> **레거시**: 이 mod는 더 이상 고치지 않습니다. Claude Code v2.1.233(2026년 8월)부터 최신 모델에서는 할 일 목록 도구가 기본으로 꺼져 있어서, 기본 설정에서는 게이지가 나오지 않습니다. 환경 변수 `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`로 할 일 목록 도구를 켠 경우에만 동작합니다.

# 홋치 게이지 (hotchi-gauge)

Claude가 할 일 목록을 만들고 일하는 동안, 상태줄에 **몇 % 끝났는지**를 게이지로 보여주는 mod입니다. 한 칸을 8단계로 나눠 채워서 작업이 많아도 게이지가 부드럽게 차오릅니다.

<img src="../docs/hotchi-gauge.svg" alt="상태줄에 40% 찬 게이지와 계절마다 차오를 때·끝났을 때의 게이지 색" width="100%">

```
████▊         40%      ← 진행 중 (Claude 쪽 계절 색)
████████████  ✓ 완료   ← 다 끝남 (내 쪽 계절 색)
```

- 할 일 목록(`TodoWrite`, `TaskCreate`/`TaskUpdate`)의 `완료 수 / 전체 수`로 계산합니다. 지운 작업은 전체에서 빠집니다
- 할 일 목록이 없으면 게이지를 그리지 않습니다. 근거 없이 %를 지어내지 않으려고요
- 다 끝나면 `✓ 완료`가 남아 있다가, 다음 요청을 보내면 사라집니다
- 서브에이전트가 만든 할 일 목록은 세지 않습니다
- `statusLine` 설정이 있으면 그 글 오른쪽에 붙고, 없으면 게이지만 나옵니다
- 터미널에서만 그립니다. 데스크톱 앱에서는 그리지 않습니다

## 설치

Claude Code 터미널의 프롬프트에서:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install hotchi-gauge@claude-code-mods
```

첫 번째(마켓플레이스 등록)는 컴퓨터마다 처음 한 번만 하면 됩니다. 이미 등록했다면 두 번째만 하세요.

설치 범위는 `user`에서 Enter. 재시작 없이 바로 동작합니다. Claude Code v2.1.287 이상.

이미 다른 mod를 쓰고 있다면 셸에서 `claude plugin marketplace update claude-code-mods`를 먼저 하세요. 업데이트는 `claude plugin update hotchi-gauge@claude-code-mods` 뒤에 `/reload-plugins` ([자세히](../README.ko.md#업데이트-이미-쓰고-있다면)).

## 계절 색

색은 chat-theme과 같은 사계절 팔레트를 씁니다. Claude 쪽 색으로 차오르다가, 다 끝나면 내 쪽 색으로 바뀝니다.

| 계절 | 차오를 때 | 다 끝나면 |
|---|---|---|
| 봄 (3~5월) | 벚꽃 연분홍 `#f7a8c4` | 새싹 연두 `#9fd67a` |
| 여름 (6~8월) | 바다 파랑 `#3fa7e0` | 해바라기 노랑 `#ffd23f` |
| 가을 (9~11월) | 낙엽 갈색 `#b5835a` | 단풍 빨강 `#d9453b` |
| 겨울 (12~2월) | 얼음 하늘색 `#a8d8f0` | 눈 흰색 `#e8eef2` |
| chat-theme `mono` | 흰색 `#f2f2f2` | 회색 `#9aa0a6` |

남은 칸 바탕은 같은 색을 배경 쪽으로 흐리게 섞은 색(chat-theme의 테두리 색)입니다.

- chat-theme이 있으면 고른 팔레트의 색(차오를 때 Claude 색, 끝나면 내 색)을 따라갑니다. `default`면 Claude 주황으로 차오르다 하늘색으로 끝나고, `mono`면 흰색 → 회색입니다. 바꾸면 게이지도 바로 다시 그려집니다
- chat-theme이 없으면 날짜로 지금 계절을 고릅니다

## 명령

- `/hotchi on | off`: 켜기/끄기
- `/hotchi`: 지금 설정 확인

## 안 보이면

- 상태줄 폭이 30칸보다 좁으면 게이지를 그리지 않습니다
- 이번 요청에서 Claude가 할 일 목록을 만들지 않았으면 게이지가 없습니다. 여러 단계짜리 일을 시키면 보통 목록을 만듭니다
- 게이지 색이 이상하면 터미널이 24비트 색(truecolor)을 지원하는지 확인하세요

게이지 칸 수는 `hooks/register.tsx`의 `WIDTH`, 색은 `SEASONS`에서 바꿀 수 있습니다.
