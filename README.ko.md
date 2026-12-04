<div align="center">

# claude-code-mods

**Claude Code를 내 손에 맞게 바꾸는 mod 모음**

사이드바 · 채팅 테마 · 계절 스피너 · 진행률 게이지 · 작업 중 오리

[English](README.md) | **한국어**

[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-D97757?style=flat-square&logo=anthropic&logoColor=white)](#설치)
[![mods](https://img.shields.io/badge/mods-6-2563EB?style=flat-square)](#한눈에-보기)
[![GitHub stars](https://img.shields.io/github/stars/100bee/claude-code-mods?style=flat-square&color=111827)](https://github.com/100bee/claude-code-mods/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/100bee/claude-code-mods?style=flat-square&color=111827)](https://github.com/100bee/claude-code-mods/commits/main)

</div>

## 한눈에 보기

| mod | 하는 일 | 명령 | chat-theme 색 |
|---|---|---|:---:|
| [**chat-theme**](#chat-theme) | 내 메시지와 Claude 답변을 색 있는 상자로 감싸 채팅처럼 | `/theme-chat` | 기준 |
| [**custom-sidebar**](#custom-sidebar) | 오른쪽 사이드바: 컨텍스트·한도·비용, 캐시, 채팅방, Git 변경, 활동, 파일 | `/side` `/room` | ✓ |
| [**season-spinner**](#season-spinner) | 작업 중 스피너에 계절 색 띠가 물결처럼 지나감 | `/season-spinner` | ✓ |
| [**hotchi-gauge**](#hotchi-gauge) | 상태줄에 할 일 진행률을 계절 색 게이지로 | `/hotchi` | ✓ |
| [**waddle-duck**](#waddle-duck) | 작업 중 프롬프트 위로 픽셀 오리 가족이 걸어감 (맥 · 윈도우 따로) | `/duck` | ✓ |

모두 **Claude Code CLI(터미널) 전용**입니다. 데스크톱 앱 · VS Code · 모바일에서는 그리지 않고 원래 화면 그대로 둡니다.

**언어:** mod 안의 글자(명령 답변, 버튼, 안내)는 Claude Code 언어 설정(`/config` → Language)을 따라갑니다. 한국어면 한국어, 그 밖에는 영어로 나옵니다.

## 설치

Claude Code **CLI v2.1.287 이상**이 필요합니다. 내 경우를 골라 보세요.

| 나는 | 보러 가기 |
|---|---|
| 처음 설치해요 | [처음 설치하는 사람](#처음-설치하는-사람) |
| 이미 쓰고 있어요 (업데이트 · 새 mod 추가) | [이미 쓰고 있는 사람](#이미-쓰고-있는-사람) |

### 처음 설치하는 사람

**Claude Code 프롬프트**에 원하는 것만 골라 붙여넣으세요.

```
/plugin install chat-theme --marketplace 100bee/claude-code-mods
/plugin install custom-sidebar --marketplace 100bee/claude-code-mods
/plugin install season-spinner --marketplace 100bee/claude-code-mods
/plugin install hotchi-gauge --marketplace 100bee/claude-code-mods
```

오리는 운영체제에 맞는 것 **하나만** 설치하세요.

```
/plugin install waddle-duck --marketplace 100bee/claude-code-mods          # 맥
/plugin install waddle-duck-windows --marketplace 100bee/claude-code-mods  # 윈도우
```

1. 처음 한 번 `Add marketplace?`가 뜨면 `y`
2. 설치 범위는 맨 위 `user`(모든 프로젝트에서 켜짐)에서 Enter
3. `Installed … Plugin is now active.`가 나오면 끝. 재시작 없이 바로 동작합니다

<details>
<summary>셸에서 설치하기</summary>

Claude Code를 켜지 않고 셸에서 바로 설치할 수도 있습니다.

```sh
claude plugin install chat-theme --marketplace 100bee/claude-code-mods
```

</details>

### 이미 쓰고 있는 사람

이미 받아 둔 mod 목록은 저절로 새로 고쳐지지 않습니다. 무엇을 하든 **1번부터** 하세요.

**1. mod 목록 새로 받기** (셸에서)

```sh
claude plugin marketplace update claude-code-mods
```

**2-A. 쓰던 mod 업데이트하기** (셸에서, 설치한 mod만)

```sh
claude plugin update chat-theme@claude-code-mods
claude plugin update custom-sidebar@claude-code-mods
```

**2-B. 새로 나온 mod 추가하기** (Claude Code 프롬프트에서)

```
/plugin install season-spinner --marketplace 100bee/claude-code-mods
```

**3. 적용하기:** Claude Code에서 `/reload-plugins`를 하거나 다시 시작합니다.

<details>
<summary>설치한 mod 한 번에 업데이트하기</summary>

맥 (터미널):

```sh
claude plugin marketplace update claude-code-mods
for m in chat-theme custom-sidebar season-spinner hotchi-gauge waddle-duck; do claude plugin update "$m@claude-code-mods"; done
```

윈도우 (PowerShell):

```powershell
claude plugin marketplace update claude-code-mods
"chat-theme","custom-sidebar","season-spinner","hotchi-gauge","waddle-duck-windows" | % { claude plugin update "$_@claude-code-mods" }
```

설치하지 않은 mod는 목록에서 빼세요.

</details>

## chat-theme 하나로 색이 다 바뀌어요

chat-theme은 다른 mod들의 **색 기준**입니다. `/theme-chat spring`처럼 팔레트를 고르면 같이 설치한 mod들이 그 색을 따라 바로 바뀝니다. `/theme-chat auto`면 계절이 바뀔 때 저절로 바뀝니다.

| mod | chat-theme을 따라 바뀌는 것 | chat-theme이 없거나 `default`일 때 |
|---|---|---|
| custom-sidebar | 강조색(탭, 막대, 그래프), 컨텍스트·한도 게이지(같은 색을 밝게), 프롬프트 위 ctx 막대 | Claude 주황 |
| season-spinner | 스피너 별표 · 단어 띠 · 괄호 안 숫자 색 | `default`면 Claude 주황, 없으면 날짜로 지금 계절 색 |
| hotchi-gauge | 게이지 색 (차오를 때 Claude 색, 끝나면 내 색) | 날짜로 지금 계절 색 |
| waddle-duck | 오리 옷과 바닥 · 날씨 (봄 벚꽃, 여름 튜브, 가을 목도리, 겨울 털모자) | 맨몸 + 잔디 |

| 팔레트 | 나 | Claude | 입력칸 줄 (`/color`) |
|---|---|---|---|
| `default` | 하늘색 | 주황 (Claude 색) | `orange` |
| `spring` 봄 | 새싹 연두 | 벚꽃 연분홍 | `pink` |
| `summer` 여름 | 해바라기 노랑 | 바다 파랑 | `blue` |
| `autumn` 가을 | 단풍 빨강 | 낙엽 갈색 | 기본색 |
| `winter` 겨울 | 눈 흰색 | 얼음 하늘색 | 기본색 |
| `mono` 무채색 | 회색 | 흰색 | 기본색 |

입력칸 위아래 줄 색은 Claude Code의 `/color`로 바꾸는 거라 정해진 이름 색만 쓸 수 있어서, 팔레트마다 가장 가까운 색으로 맞췄습니다.

chat-theme 없이 하나씩 써도 모두 동작합니다. 색만 위 표의 오른쪽 칸처럼 나옵니다.

---

## mod 소개

### chat-theme

<img src="docs/chat-theme.svg" alt="내 메시지는 하늘색 상자, Claude 답변은 주황 상자로 감싼 대화와 팔레트 5개" width="100%">

메시지 내용(마크다운, 코드 블록, 표)은 Claude Code가 그리는 그대로 두고 바깥만 감쌉니다. `/theme`은 Claude Code에 이미 있는 명령이라 `/theme-chat`을 씁니다.

| 명령 | 하는 일 |
|---|---|
| `/theme-chat default` · `spring` · `summer` · `autumn` · `winter` · `mono` | 팔레트 고르기 (기본 `default`) |
| `/theme-chat auto` | 날짜에 맞는 계절 팔레트 |
| `/theme-chat box` · `line` | 둥근 상자(기본) / 위아래 줄만 |
| `/theme-chat on` · `off` | 켜기 · 끄기 |
| `/theme-chat` | 지금 설정 보기 |

자세히: [chat-theme/README.ko.md](chat-theme/README.ko.md)

### custom-sidebar

<img src="docs/custom-sidebar.svg" alt="오른쪽에 붙은 사이드바: 현재 폴더, 지금 하는 일, 컨텍스트·캐시·한도 막대, 프롬프트 위 ctx 막대" width="100%">

넓은 터미널(약 144칸 이상)에서는 세션을 시작하면 오른쪽에 저절로 붙습니다. 탭은 사용량 · 채팅방 · 변경 · 활동 · 파일 다섯 개입니다.

| 하고 싶은 것 | 방법 |
|---|---|
| 열기 · 닫기 | `/side` 또는 프롬프트 위 `◧ 사이드바` 버튼 |
| 탭 이동 | `/side 번호` 또는 `/side 파일`처럼 탭 이름. 사이드바 안에선 숫자 키, `Esc`는 입력창으로 |
| 프롬프트 위 ctx 막대 길이 | `/side ctx s`(10칸) · `m`(30칸, 기본) · `l`(줄 끝까지). 50% 노랑, 70% 빨강 |
| 지금 채팅에 이름 붙여 저장 | `/room + 로그인 버그` 또는 채팅방 탭에서 입력 |
| 저장한 채팅으로 이동 | `/room 로그인` (앞 글자만 쳐도 됨) |

토큰 웨더를 대신하는 mod라, token-weather를 쓰고 있었다면 `/plugin` › Installed에서 꺼두세요. Git 탭은 git이 설치돼 있어야 합니다.

자세히: [custom-sidebar/README.ko.md](custom-sidebar/README.ko.md)

### season-spinner

<img src="docs/season-spinner.svg" alt="작업 중 스피너 줄: 별표와 단어 위로 계절 색 띠가 지나가고, 괄호 안 시간·토큰도 계절 색. 봄·여름·가을·겨울 색 비교" width="100%">

작업 중 스피너 줄(`✻ Enchanting… (14s · ↓ 620 tokens · thought for 3s)`)을 계절 색으로 다시 그립니다. 계절 색 띠가 단어 위를 왼쪽에서 오른쪽으로 지나가고, 괄호 안 숫자는 진하게, 나머지는 옅게 칠합니다. 줄 수는 원래 스피너와 같은 1줄입니다.

| 명령 | 하는 일 |
|---|---|
| `/season-spinner on` · `off` | 켜기 · 끄기 (끄면 원래 스피너) |
| `/season-spinner` | 지금 설정과 계절 보기 |

자세히: [season-spinner/README.ko.md](season-spinner/README.ko.md)

### hotchi-gauge

<img src="docs/hotchi-gauge.svg" alt="할 일 목록 아래 상태줄에 40% 찬 가을 색 게이지, 그리고 봄·여름·가을·겨울마다 차오를 때와 다 끝났을 때의 게이지 색" width="100%">

Claude가 할 일 목록을 만들고 일하는 동안 상태줄에 몇 % 끝났는지 보여줍니다. 한 칸을 8단계로 나눠 채워서 부드럽게 차오르고, 다 끝나면 `✓ 완료`가 남았다가 다음 요청 때 사라집니다. 할 일 목록이 없으면 그리지 않습니다.

| 명령 | 하는 일 |
|---|---|
| `/hotchi on` · `off` | 켜기 · 끄기 |
| `/hotchi` | 지금 설정 보기 |

자세히: [hotchi-gauge/README.ko.md](hotchi-gauge/README.ko.md)

### waddle-duck

<img src="docs/waddle-duck.svg" alt="계절별 오리 가족: 봄은 벚꽃과 날리는 꽃잎, 여름은 선글라스와 줄무늬 튜브에 물결, 가을은 베레모와 목도리에 낙엽 길, 겨울은 털모자와 목도리에 내리는 눈" width="100%">

프롬프트를 보낸 뒤 답이 끝날 때까지 엄마 오리와 새끼 오리들이 프롬프트 위를 걸어가고, 아래에 경과 시간이 보입니다. 끝나면 사라집니다.

| | 맥: `waddle-duck` | 윈도우: `waddle-duck-windows` |
|---|---|---|
| 그리는 방식 | 픽셀마다 색칠한 공백 2칸 | 반칸 블록(▀ ▄), 한 줄에 2픽셀 |
| 크기 `m` · `l` (+ 바닥) | 12 · 16줄 (+2) | 6 · 8줄 (+1) |

| 명령 | 하는 일 |
|---|---|
| `/duck m` · `l` | 오리 크기 (기본 `m`) |
| `/duck 0` ~ `/duck 3` | 새끼 오리 수 (기본 3마리) |
| `/duck on` · `off` | 켜기 · 끄기 |
| `/duck` | 지금 설정 보기 |

자세히: [waddle-duck/README.ko.md](waddle-duck/README.ko.md) · [waddle-duck-windows/README.ko.md](waddle-duck-windows/README.ko.md)

---

## 끄기 · 지우기

```sh
claude plugin disable chat-theme@claude-code-mods    # 잠깐 끄기 (enable로 다시 켜기)
claude plugin uninstall chat-theme@claude-code-mods  # 지우기
```

Claude Code 안에서는 `/plugin` → **Installed**에서도 켜고 끌 수 있습니다. 명령이 있는 mod는 `/theme-chat off`처럼 mod 안에서도 끌 수 있습니다.

## 문제 해결

| 증상 | 해결 |
|---|---|
| `Marketplace 'claude-code-mods' not found` | 마켓플레이스가 아직 등록되지 않았어요. `claude plugin marketplace add 100bee/claude-code-mods` 뒤에 다시 하세요 |
| 새 mod를 설치하려는데 `not found` | 예전에 받아 둔 목록이라 새 mod가 없어요. 셸에서 `claude plugin marketplace update claude-code-mods` 뒤에 다시 하세요 |
| 데스크톱 앱 · VS Code에서 안 보임 | 모든 mod는 CLI(터미널) 전용입니다 |
| 설치했는데 안 보임 | Claude Code에서 `/reload-plugins` 또는 다시 시작. 버전이 v2.1.287 이상인지 확인 |
| 색이 이상함 | 터미널이 24비트 색(truecolor)을 지원하는지 확인하세요. 맥 기본 터미널(Terminal.app)은 지원하지 않고, iTerm2 · Ghostty · WezTerm · VS Code 터미널은 지원합니다 |
| 글자가 영어(또는 한국어)로 나옴 | Claude Code의 `/config` → Language 설정을 따라갑니다 |
| 윈도우에서 예전에 `waddle-duck`을 설치함 | `waddle-duck`은 맥용입니다. 아래처럼 바꾸고 `/duck` 설정은 다시 고르세요 |

```sh
claude plugin uninstall waddle-duck@claude-code-mods
claude plugin install waddle-duck-windows --marketplace 100bee/claude-code-mods
```

## 새 mod 추가하기 (개발자용)

이 레포는 marketplace라서 폴더 하나와 목록 한 줄이면 새 mod가 생깁니다.

1. `<mod 이름>/` 폴더에 `.claude-plugin/plugin.json`, `hooks/hooks.json`, `hooks/register.tsx`
2. [`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json)의 `plugins`에 `{ "name": "<mod 이름>", "source": "./<mod 이름>" }` 추가
3. 검사: `claude plugin validate .` 와 `claude plugin test <mod 이름>`
4. 커밋하고 push → 누구나 `/plugin install <mod 이름> --marketplace 100bee/claude-code-mods`

기존 mod를 고쳤으면 그 mod의 `plugin.json`에서 `version`을 올려 주세요. 설치한 사람이 `claude plugin update`로 받아 갑니다.
