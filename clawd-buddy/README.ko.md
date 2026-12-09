[English](README.md) | **한국어**

# clawd-buddy

Claude Code가 작업하는 동안 프롬프트 위에서 Clawd(시작 화면의 주황 캐릭터)가 Claude가 지금 하는 일을 따라 합니다. 옆에는 지금 하는 일, 이번 턴에 쓴 도구, 방금 쓴 도구를 적고, 하위 에이전트가 돌면 에이전트마다 작은 Clawd가 나옵니다. 작업이 끝나면 사라집니다.

Clawd는 Claude Code의 캐릭터입니다. 이 mod는 Anthropic이 만든 것이 아닌 팬 mod입니다.

<img src="../docs/clawd-buddy.svg" alt="프롬프트 위에서 Clawd가 모니터 앞에서 타자를 치고, 옆에 지금 하는 일 · 이번 턴 도구 수 · 방금 쓴 도구, 아래에 하위 에이전트 두 개. 그 아래 동작 8가지" width="100%">

## 설치

Claude Code 터미널의 프롬프트에서:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install clawd-buddy@claude-code-mods
```

첫 번째(마켓플레이스 등록)는 컴퓨터마다 처음 한 번만 하면 됩니다. 이미 등록했다면 두 번째만 하세요.

설치 범위는 `user`에서 Enter. 재시작 없이 바로 동작합니다. Claude Code v2.1.287 이상.

이미 다른 mod를 쓰고 있다면 셸에서 `claude plugin marketplace update claude-code-mods`를 먼저 하세요. 업데이트는 `claude plugin update clawd-buddy@claude-code-mods` 뒤에 `/reload-plugins` ([자세히](../README.ko.md#업데이트-이미-쓰고-있다면)).

## Clawd의 동작

| Claude가 하는 일 | Clawd |
|---|---|
| 생각 중 | 위를 보고, 말풍선에 점이 하나씩 찍힘 |
| Grep · Glob · WebSearch | 돋보기를 내밀어 훑음 |
| Read · WebFetch | 책을 읽으며 가끔 책장을 넘김 |
| Edit · Write | 망치로 판자를 두드림 |
| Bash · PowerShell | 모니터 앞에서 타자 |
| 답 쓰는 중 | 말풍선에 글줄이 차오름 |
| Agent (하위 에이전트) | 손을 흔듦 |
| 그 밖의 도구 | 제자리걸음 |

가끔 눈을 깜빡입니다. 큰 Clawd는 메인 대화의 도구만 따라 하고, 하위 에이전트가 쓰는 도구는 아래 에이전트 줄에 나옵니다.

## 옆에 적는 것

```
명령 실행 중  npm test · 19s · ↓ 917 tokens
이번 턴  읽기 1 · 고치기 1 · 명령 1 · 에이전트 2
방금     Bash npm test · Edit session.ts · Read session.ts · …
```

- **1줄**: 지금 하는 일과 대상(파일, 명령, 검색어), 이번 턴 경과 시간, 받은 토큰
- **2줄**: 이번 턴에 쓴 도구 수 (검색 · 읽기 · 고치기 · 명령 · 에이전트 · 기타)
- **3줄**: 방금 쓴 도구, 가장 최근 것부터

토큰은 끝난 응답은 실제 값, 받는 중인 응답은 글자 수로 어림잡아서 원래 스피너와 조금 다를 수 있습니다.

## 하위 에이전트

메인 대화가 하위 에이전트를 띄우면 에이전트마다 작은 Clawd가 걸으면서 종류와 설명, 지금 하는 일을 보여 줍니다. 끝난 에이전트는 회색 Clawd와 `✓ 완료`로 4초 남았다가 사라집니다. 창에 다 들어가지 않으면 들어가는 만큼만 보여 주고 나머지는 `+2`처럼 숫자로 셉니다.

## 맥과 윈도우

운영체제를 보고 그리는 방식을 저절로 고릅니다.

| 그리는 방식 | 기본으로 쓰는 곳 | 어떻게 |
|---|---|---|
| `blocks` | 윈도우 · 리눅스 | 반칸 블록 문자(▀ ▄)로 한 칸에 픽셀 2개. 작고 세밀함 |
| `spaces` | 맥 | 픽셀마다 배경색 칠한 공백 2칸. 줄 간격 · 모호한 폭 설정과 상관없이 같은 모양 |

그림이 찌그러지거나 줄무늬가 생기면 다른 방식으로 바꿔 보세요. `/clawd auto`로 다시 저절로 고르게 할 수 있습니다.

## 크기

| 크기 | `blocks` | `spaces` |
|---|---|---|
| `s` 작은 Clawd | 17칸 x 3줄 | 34칸 x 6줄 (맥 기본) |
| `m` 중간 Clawd, 더 세밀함 | 30칸 x 5줄 (윈도우 기본) | 60칸 x 10줄 |

- 크기를 고르지 않았으면 그리는 방식에 맞춰 높이가 비슷한 쪽을 씁니다
- 정보판은 Clawd 옆에 붙어서 줄이 늘지 않습니다
- 에이전트 줄은 Clawd 옆에 자리가 있으면 옆에, 모자라면(`s` 크기) 아래에 붙습니다 (`blocks` 2줄, `spaces` 4줄)
- 창이 좁으면 정보판이 Clawd 아래로 내려갑니다

## 명령

고른 값은 다음 세션에도 유지됩니다.

- `/clawd on`, `/clawd off`: 켜기, 끄기
- `/clawd s`, `/clawd m`: 크기
- `/clawd blocks`, `/clawd spaces`, `/clawd auto`: 그리는 방식
- `/clawd`: 지금 설정 확인

## waddle-duck과 같이 쓸 때

둘 다 프롬프트 위 같은 자리에 그립니다. 둘 다 켜져 있으면 Clawd 대신 하나를 꺼 달라는 안내가 한 줄 나오고, 오리는 그대로 걷습니다.

```
Clawd와 오리가 둘 다 켜져 있어요. 하나만 켜 두세요: /clawd off 또는 /duck off
```

`/clawd on`이나 `/duck on`을 했을 때 다른 쪽이 켜져 있어도 같은 안내가 나옵니다.

## 조절

- `hooks/register.tsx`: `FRAME_MS`(그림 한 장이 머무는 시간), `BLINK_EVERY`(깜빡이는 간격), `AGENT_LINGER_MS`(끝난 에이전트가 남는 시간), 도구별 동작 `ACTION_OF`
- `hooks/sprites.ts`: 색 `COLORS`, 크기별 픽셀 그림

## 참고

- 터미널(CLI)에서만 그립니다. 데스크톱 앱, VS Code, 모바일에서는 그리지 않습니다(`/clawd` 명령은 그대로 동작).
- 글자는 Claude Code 설정(`/config` → Language)을 따라 한국어 또는 영어로 나옵니다.
- 토큰을 쓰지 않습니다. 모든 것이 내 컴퓨터 안에서 동작합니다.
