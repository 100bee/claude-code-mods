# claude-code-mods — 컨텍스트 · 비용 · 캐시를 한눈에 보는 Claude Code 사이드바

> 대화가 길어져도 컨텍스트가 얼마나 찼는지, 비용 · 한도 · 캐시가 어떤지 터미널 옆에서 바로 확인하세요. 팔레트 하나로 화면 전체의 색도 맞춥니다.

[English](README.md) | **한국어**

<img src="docs/hero.ko.png" alt="오른쪽 사이드바에 컨텍스트 · 구성 · 캐시 · 비용 · 한도가 보이고, 왼쪽 대화는 팔레트 색 상자로 감싸진 Claude Code 터미널" width="100%">

[빠른 설치](#빠른-설치) · [자세한 설명](#자세한-설명) · [자주 묻는 질문](#자주-묻는-질문-faq)

## 빠른 설치

Claude Code CLI v2.1.287 이상이 필요합니다. 셸에서 `claude --version`으로 확인하고, 낮으면 `claude update`를 먼저 하세요.

### 처음 설치하는 사람

쓰는 셸에 맞는 한 줄을 셸(터미널)에 붙여넣으세요. custom-sidebar · chat-theme · season-spinner · hotchi-gauge · clawd-buddy 다섯 개를 설치합니다. 레거시인 오리는 빠져 있습니다.

윈도우 (명령 프롬프트 cmd):

```bat
claude plugin marketplace add 100bee/claude-code-mods & claude plugin marketplace update claude-code-mods & for %p in (custom-sidebar chat-theme season-spinner hotchi-gauge clawd-buddy) do claude plugin install %p@claude-code-mods
```

윈도우 (PowerShell):

```powershell
claude plugin marketplace add 100bee/claude-code-mods; claude plugin marketplace update claude-code-mods; 'custom-sidebar','chat-theme','season-spinner','hotchi-gauge','clawd-buddy' | % { claude plugin install "$_@claude-code-mods" }
```

맥 (터미널):

```sh
claude plugin marketplace add 100bee/claude-code-mods; claude plugin marketplace update claude-code-mods; for p in custom-sidebar chat-theme season-spinner hotchi-gauge clawd-buddy; do claude plugin install "$p@claude-code-mods"; done
```

끝나면 Claude Code를 켜세요.

```
claude
```

한국어로 쓰려면 사이드바 6번 **설정** 탭에서 `한국어`를 누르세요. 다른 방법은 [한국어로 쓰기](#한국어로-쓰기)에 있습니다.

### 업데이트하는 사람

쓰는 셸에 맞는 한 줄을 셸에 붙여넣으세요. 목록을 새로 받고, 설치한 mod만 골라 업데이트합니다.

윈도우 (명령 프롬프트 cmd):

```bat
claude plugin marketplace update claude-code-mods && for /f "tokens=2" %p in ('claude plugin list ^| findstr /c:"@claude-code-mods"') do claude plugin update %p
```

윈도우 (PowerShell):

```powershell
claude plugin marketplace update claude-code-mods; claude plugin list | Select-String -AllMatches '[\w-]+@claude-code-mods' | % { $_.Matches.Value } | Sort-Object -Unique | % { claude plugin update $_ }
```

맥 (터미널):

```sh
claude plugin marketplace update claude-code-mods && for p in $(claude plugin list | grep -o '[a-z0-9-]*@claude-code-mods' | sort -u); do claude plugin update "$p"; done
```

끝나면 Claude Code에서 `/reload-plugins` (또는 다시 시작).

새로 나온 mod는 업데이트로는 설치되지 않습니다. 빠진 mod까지 받으려면 [처음 설치하는 사람](#처음-설치하는-사람)의 한 줄을 붙여넣으세요. 이미 설치한 mod는 그대로 둡니다.

---

## 자세한 설명

- [claude-code-mods가 무엇인가요?](#claude-code-mods가-무엇인가요)
- [구성](#구성)
- [팔레트 구조](#어떻게-동작하나요-팔레트-구조)
- [하나씩 설치하기](#하나씩-설치하기) · [한국어로 쓰기](#한국어로-쓰기)
- [mod 자세히 보기](#mod-자세히-보기)
- [레거시 mod](#레거시-mod)
- [자주 묻는 질문](#자주-묻는-질문-faq)
- [저장소 구조](#저장소-구조) · [직접 만들기](#직접-만들기-개발자용) · [기여하기](#기여하기)

---

## claude-code-mods가 무엇인가요?

Claude Code CLI(터미널)용 mod 모음입니다. 중심은 상태를 보여 주는 **custom-sidebar**와 색을 정하는 **chat-theme 팔레트**이고, 작업 진행을 보여 주는 표시 mod를 원하는 만큼 더할 수 있습니다. 설치하자마자 재시작 없이 동작합니다.

- **상태를 한눈에**: 컨텍스트 사용률과 구성, 세션 비용, 5시간 · 7일 한도, 프롬프트 캐시 남은 시간을 사이드바에서 바로 봅니다. 컨텍스트가 70%를 넘으면 경고와 `/compact` 버튼이 나옵니다
- **작업 흐름도 한 곳에**: 이름 붙인 채팅방 이동, Git 변경과 diff, Claude가 한 일, 폴더의 파일
- **팔레트 하나로 색을 맞춤**: chat-theme에서 팔레트를 고르면 사이드바와 다른 mod가 그 색을 따라갑니다. 새 팔레트도 chat-theme 한 곳만 고치면 됩니다
- **토큰을 쓰지 않음**: 모든 mod가 내 컴퓨터 안에서만 동작합니다
- **한국어 · 영어**: Claude Code 언어 설정을 따라 글자가 바뀝니다

Claude Code는 플러그인으로 화면과 동작을 바꿀 수 있습니다. 이 저장소는 그런 플러그인(여기서는 **mod**라고 부릅니다)을 모아 둔 **마켓플레이스**입니다. 마켓플레이스를 한 번 등록해 두면, 그 안의 mod를 이름만으로 설치하고 업데이트할 수 있습니다.

### 왜 만들었나요?

- 대화가 길어지면 컨텍스트가 얼마나 찼는지, 언제 `/compact` 해야 할지 알기 어렵습니다
- 비용 · 요금제 한도 · 프롬프트 캐시가 언제 끝나는지 보려면 매번 따로 확인해야 합니다
- 여러 프로젝트를 오가면 어느 채팅이 어느 일이었는지 헷갈립니다
- 화면이 글자로 가득 차서 내 질문과 Claude 답변이 잘 구분되지 않습니다

### 핵심 특징

| 특징 | 설명 |
|---|---|
| 상태 대시보드 | 컨텍스트 · 비용 · 한도 · 캐시를 사이드바 한 곳에서. 평소엔 팔레트 색, 위험할 때만 주황 · 빨강 |
| 팔레트 구조 | chat-theme이 고른 색을 공개하고, 다른 mod는 팔레트 이름이 아니라 그 색을 따라갑니다. 팔레트를 추가해도 다른 mod는 고칠 필요가 없습니다 |
| 골라서 설치 | mod마다 따로 설치합니다. 사이드바 하나만 써도 됩니다 |
| 바로 적용 | 설치 · 업데이트 뒤 재시작 없이 `/reload-plugins` 한 번이면 됩니다 |
| 원래 화면 존중 | 메시지 내용, 마크다운, 코드 블록은 Claude Code가 그리는 그대로 둡니다 |
| 터미널 전용 | 데스크톱 앱 · VS Code · 모바일에서는 아무것도 바꾸지 않습니다 |

---

## 구성

**핵심**

| mod | 하는 일 | 명령 |
|---|---|---|
| [**custom-sidebar**](#custom-sidebar) | 오른쪽 사이드바: 컨텍스트 · 한도 · 비용, 프롬프트 캐시, 채팅방, Git 변경, 활동, 파일, 설정 | `/side` `/room` |
| [**chat-theme**](#chat-theme) | 팔레트(색 기준)를 정하고, 내 메시지와 Claude 답변을 색 있는 상자로 감쌉니다 | `/theme-chat` |

**작업 중 표시 (선택)**: Claude가 일하는 동안만 나타나고, 끝나면 사라집니다.

| mod | 하는 일 | 명령 |
|---|---|---|
| [**season-spinner**](#season-spinner) | 작업 중 스피너를 팔레트 색으로. 시간 · 토큰 숫자를 강조 | `/season-spinner` |
| [**hotchi-gauge**](#hotchi-gauge) | 할 일 목록 진행률을 상태줄 게이지로 | `/hotchi` |
| [**clawd-buddy**](#clawd-buddy) | 프롬프트 위에서 Clawd가 Claude의 작업을 따라 하고, 옆에 지금 쓰는 도구 · 이번 턴 도구 수 · 하위 에이전트를 보여 줌. 팔레트에 맞춰 계절 모습으로 (맥 · 윈도우 하나로) | `/clawd` |

처음이라면 **핵심 두 개**부터 써 보세요. 오리(waddle-duck)는 [레거시](#레거시-mod)가 되어 더 이상 고치지 않습니다.

---

## 어떻게 동작하나요? 팔레트 구조

chat-theme이 **색 기준**입니다. `/theme-chat`으로 팔레트를 고르면 chat-theme이 그 색을 공개하고, 같이 설치한 mod들이 그 색을 읽어 바로 다시 그립니다. `/theme-chat auto`면 날짜에 맞춰 계절이 바뀔 때 저절로 바뀝니다.

| 팔레트 | 나 | Claude | 입력칸 줄 (`/color`) |
|---|---|---|---|
| `default` 기본 | 하늘색 | 주황 (Claude 색) | `orange` |
| `spring` 봄 | 새싹 연두 | 벚꽃 연분홍 | `pink` |
| `summer` 여름 | 해바라기 노랑 | 바다 파랑 | `blue` |
| `autumn` 가을 | 단풍 빨강 | 낙엽 갈색 | 기본색 |
| `winter` 겨울 | 눈 흰색 | 얼음 하늘색 | 기본색 |
| `mono` 무채색 | 회색 | 흰색 | 기본색 |

| mod | chat-theme을 따라 바뀌는 것 | chat-theme이 없을 때 |
|---|---|---|
| custom-sidebar | 강조색(탭, 막대, 그래프), 컨텍스트 · 한도 게이지(같은 색을 밝게), 프롬프트 위 ctx 막대 | Claude 주황 |
| season-spinner | 스피너 별표 · 단어 띠 · 괄호 안 숫자 (팔레트 대표색) | 날짜로 지금 계절 색 |
| hotchi-gauge | 게이지 (차오를 때 Claude 색, 끝나면 내 색) | 날짜로 지금 계절 색 |
| clawd-buddy | Clawd 옷 · 몸 색 · 날씨 (봄 벚꽃, 여름 선글라스, 가을 베레모, 겨울 산타. 꾸미기 방식에 따라), 정보판 글자색 | 원래 주황 Clawd |

> 입력칸 위아래 줄은 Claude Code의 `/color`로 바꾸는데, 정해진 이름 색만 받아서 팔레트마다 가장 가까운 색으로 맞췄습니다.

새 팔레트를 만들 때도 chat-theme에만 추가하면 됩니다. 자세한 방법은 [직접 만들기](#직접-만들기-개발자용)에 있습니다.

---

## 하나씩 설치하기

[빠른 설치](#빠른-설치)의 한 줄 명령 대신 Claude Code 안에서 원하는 mod만 골라 설치하는 방법입니다.

**준비물**
- Claude Code CLI v2.1.287 이상. 셸에서 `claude --version`으로 확인하고, 낮으면 `claude update`
- 24비트 색(truecolor) 터미널: Windows Terminal, iTerm2, Ghostty, WezTerm, VS Code 터미널 등. 맥 기본 터미널(Terminal.app)은 색이 다르게 보일 수 있습니다
- Windows · macOS에서 확인했습니다. Linux는 충분히 확인하지 못했으니 안 되는 게 있으면 Issue로 알려 주세요

### 1. 마켓플레이스 등록 (처음 한 번)

Claude Code를 켜고 프롬프트(입력칸)에 붙여넣으세요.

```
/plugin marketplace add 100bee/claude-code-mods
```

### 2. mod 설치

원하는 것만 하나씩 프롬프트에 붙여넣으세요. 설치 범위를 물으면 맨 위 **`user`** 에서 Enter. 재시작 없이 바로 동작합니다.

핵심 (먼저 추천):

```
/plugin install custom-sidebar@claude-code-mods
```

```
/plugin install chat-theme@claude-code-mods
```

작업 중 표시 (원하는 것만):

```
/plugin install season-spinner@claude-code-mods
```

```
/plugin install hotchi-gauge@claude-code-mods
```

```
/plugin install clawd-buddy@claude-code-mods
```

글자는 영어가 기본이라, 한국어로 쓰려면 [한국어로 쓰기](#한국어로-쓰기)를 하세요.

### 3. 써 보기

넓은 터미널(약 144칸 이상)이면 사이드바가 오른쪽에 저절로 열립니다. 아니면 `/side`로 여세요. **사용량** 탭에서 컨텍스트 · 캐시 · 비용 · 한도를 확인할 수 있습니다.

그다음 팔레트를 바꿔 보세요.

```
/theme-chat spring
```

사이드바 강조색과 메시지 상자, 설치한 표시 mod의 색이 봄 팔레트로 같이 바뀝니다. 원래대로 돌리려면 `/theme-chat default`.

### 하나씩 업데이트하기

받아 둔 mod 목록은 저절로 새로 고쳐지지 않습니다. 한 줄 명령 대신 하나씩 하려면 이렇게 합니다.

**1. 목록 새로 받기**

```
claude plugin marketplace update claude-code-mods
```

**2. 쓰는 mod 업데이트** (mod마다 이름만 바꿔서)

```
claude plugin update custom-sidebar@claude-code-mods
```

**3. Claude Code에서 `/reload-plugins`** (또는 다시 시작)

새로 나온 mod를 추가할 때도 목록을 먼저 새로 받고(`claude plugin marketplace update claude-code-mods`) `/plugin install`을 하세요.

### 한국어로 쓰기

mod 글자는 Claude Code 언어 설정을 따라갑니다. 설정이 한국어면 한국어, 비어 있거나 다른 언어면 영어입니다. 업데이트한 뒤 영어로 바뀌었다면 이 설정이 비어 있는 것입니다.

**사이드바를 쓰면**: 사이드바 6번 **설정** 탭에서 누르면 됩니다.

- **사이드바 언어** `한국어`: 사이드바 글자만 한국어로 바뀝니다. Claude 답변 언어는 그대로입니다 (비어 있으면 내가 쓰는 말을 따라 답합니다)
- **답변 언어** `한국어`: 아래 `/config`와 같습니다. 모든 mod 글자가 한국어가 되고, Claude 답변은 새로 시작한 채팅부터 한국어입니다

**사이드바 없이**:

**1. 프롬프트에서 설정 열기**

```
/config
```

**2. Language**를 골라 `한국어`를 적고 Enter (`korean`도 됩니다)

**3. 바로 안 바뀌면** `/reload-plugins` (또는 다시 시작)

mod 글자는 바로 바뀌고, Claude 답변 언어는 새로 시작한 세션부터 바뀝니다. 파일로 하려면 `~/.claude/settings.json`에 `"language": "한국어"`를 넣으세요.

---

## mod 자세히 보기

### custom-sidebar

<img src="docs/custom-sidebar.svg" alt="오른쪽에 붙은 사이드바: 현재 폴더, 지금 하는 일, 컨텍스트·캐시·한도 막대, 프롬프트 위 ctx 막대" width="100%">

넓은 터미널(약 144칸 이상)에서는 세션을 시작하면 오른쪽에 저절로 붙습니다. 탭은 사용량 · 채팅방 · 변경 · 활동 · 파일 · 설정 여섯 개입니다.

탭마다 눌러서 화면과 설명을 볼 수 있습니다.

<details>
<summary><b>1. 사용량</b>: 컨텍스트 · 구성 · 캐시 · 비용 · 한도</summary>

<img src="docs/sidebar-usage.svg" alt="사용량 탭: 컨텍스트 막대, 항목별 구성, 턴별 증가, 프롬프트 캐시, 세션 비용, 5시간·7일 한도" width="440">

- **컨텍스트**: 지금 몇 % 찼는지. 평소엔 팔레트 색, 50%부터 주황, 70%부터 빨강이 되고 `압축하기 (/compact)` 버튼이 나옵니다
- **구성**: 시스템 프롬프트 · 시스템 툴 · 메모리 파일 · 대화 메시지가 각각 얼마나 차지하는지
- **턴별 증가**: 요청 하나마다 컨텍스트가 얼마나 늘었는지
- **프롬프트 캐시**: 다음 요청을 캐시로 싸게 보낼 수 있는 남은 시간. 유지 시간(60분 · 5분)은 쓰다 보면 저절로 맞춰집니다
- **비용 · 한도**: 이번 세션 비용, 5시간 · 7일 한도와 리셋까지 남은 시간 (구독 요금제)

</details>

<details>
<summary><b>2. 채팅방</b>: 이름 붙인 채팅 사이를 이동</summary>

<img src="docs/sidebar-rooms.svg" alt="채팅방 탭: 지금 폴더의 채팅방 목록과 다른 폴더 채팅방" width="440">

- 입력칸에 이름을 적고 Enter: 지금 채팅을 그 이름으로 저장 (`/room + 이름`과 같음)
- `→ 이름`을 누르면 그 채팅으로 이동, `●`가 지금 채팅
- 다른 폴더의 채팅방은 폴더별로 묶이고, 누르면 그 폴더에서 새 터미널 창으로 이어서 엽니다 (윈도우 · 맥 · 리눅스. 창을 열 수 없으면 실행할 명령을 복사)
- `옮기기`로 채팅을 다른 폴더로 옮길 수 있고, `+`로 새 채팅방을 만듭니다

</details>

<details>
<summary><b>3. 변경</b>: Git 변경 파일과 diff</summary>

<img src="docs/sidebar-changes.svg" alt="변경 탭: 브랜치와 바뀐 파일 목록, 파일을 누르면 diff" width="440">

- 브랜치와 원격보다 앞선 · 뒤처진 커밋 수
- 바뀐 파일 목록과 파일마다 늘고 준 줄 수(`+12 −3`). `●`는 이번 세션에 Claude가 고친 파일
- `● Claude가 고친 것만`: Claude가 고친 파일만 걸러 보기 (다시 누르면 전체)
- `커밋 메시지 부탁`: 입력칸에 "바뀐 내용으로 커밋 메시지 써 줘"를 채워 줍니다. 보내기 전에는 토큰을 쓰지 않고, 자동으로 커밋하지 않습니다
- 파일을 누르면 diff가 아래에 (사이드바가 넓으면 옆에) 나오고, 맨 아래에 최근 커밋 5개가 보입니다
- git이 설치돼 있어야 합니다

</details>

<details>
<summary><b>4. 활동</b>: Claude가 무엇을 했는지</summary>

<img src="docs/sidebar-activity.svg" alt="활동 탭: 타임라인과 요청별 기록" width="440">

- **타임라인**: 메인 Claude · 서브에이전트(◆) · 백그라운드 셸($)이 언제 돌았는지 시간 막대로
- **요청별 기록**: 보낸 요청마다 걸린 시간 · 쓴 도구 수 · 고친 파일 수 · 실패 수
- 요청을 누르면 그동안 쓴 도구가 펼쳐지고, 명령이나 파일을 누르면 복사됩니다

</details>

<details>
<summary><b>5. 파일</b>: 지금 폴더의 파일을 열기</summary>

<img src="docs/sidebar-files.svg" alt="파일 탭: 폴더 목록과 $ 명령 칸" width="440">

- 폴더를 누르면 들어가고 `▴ ..`로 위로. 파일을 누르면 고른 프로그램(VS Code, IntelliJ, 메모장 등)으로 엽니다
- 열 프로그램은 맨 위 버튼 줄에서 눌러 고릅니다. `폴더 열기`는 지금 폴더를 탐색기(맥은 Finder)로 엽니다
- 맨 아래 `$` 칸에서 `cd` · `ls` · `open` · `touch` · `mkdir` 같은 짧은 명령 (`help`로 목록)
- `rm`처럼 되돌릴 수 없는 명령은 실행하지 않습니다

</details>

<details>
<summary><b>6. 설정</b>: 언어 · 팔레트 · Clawd 꾸미기 · 함께 쓰는 mod</summary>

<img src="docs/sidebar-settings.svg" alt="설정 탭: 답변 언어, 사이드바 언어, 팔레트, 함께 쓰는 mod 켜기·끄기" width="440">

- **답변 언어**: `한국어` · `English` · `+ 언어 추가`. `/config` → Language를 바꿉니다. Claude 답변은 새로 시작한 채팅부터
- **사이드바 언어**: `한국어` · `English`. 답변 언어와 따로 고릅니다
- **팔레트**: chat-theme이 있으면 버튼으로 고릅니다 (`/theme-chat`과 같음)
- **Clawd 꾸미기**: clawd-buddy가 있으면 `옷 입기` · `물들이기` · `풀코디` · `원래대로` 버튼. 겨울 팔레트에서는 `수염 깎기` · `루돌프` 이스터에그도 켜고 끕니다
- **함께 쓰는 mod**: 설치된 mod만 보이고, 버튼으로 켜고 끕니다

</details>

| 하고 싶은 것 | 방법 |
|---|---|
| 열기 · 닫기 | `/side` 또는 프롬프트 위 `◧ 사이드바` 버튼 |
| 탭 이동 | `/side 번호` 또는 `/side 파일`처럼 탭 이름. 사이드바 안에선 숫자 키, `Esc`는 입력칸으로 |
| 프롬프트 위 ctx 막대 길이 | `/side ctx s`(10칸) · `m`(30칸, 기본) · `l`(줄 끝까지). 50% 노랑, 70% 빨강 |
| 지금 채팅에 이름 붙여 저장 | `/room + 로그인 버그` 또는 채팅방 탭에서 입력 |
| 저장한 채팅으로 이동 | `/room 로그인` (앞 글자만 쳐도 됨) |

token-weather를 쓰고 있었다면 이 mod가 대신하므로 `/plugin` › Installed에서 꺼 두세요. 변경 탭은 git이 설치돼 있어야 합니다.

자세히: [custom-sidebar/README.ko.md](custom-sidebar/README.ko.md)

### chat-theme

<img src="docs/chat-theme.svg" alt="내 메시지는 하늘색 상자, Claude 답변은 주황 상자로 감싼 대화와 팔레트 6개" width="100%">

메시지 내용(마크다운, 코드 블록, 표)은 Claude Code가 그리는 그대로 두고 바깥만 감쌉니다. `/theme`은 Claude Code에 이미 있는 명령이라 `/theme-chat`을 씁니다.

| 명령 | 하는 일 |
|---|---|
| `/theme-chat default` · `spring` · `summer` · `autumn` · `winter` · `mono` | 팔레트 고르기 (기본 `default`) |
| `/theme-chat auto` | 날짜에 맞는 계절 팔레트 |
| `/theme-chat box` · `line` | 둥근 상자(기본) / 위아래 줄만 |
| `/theme-chat on` · `off` | 켜기 · 끄기 |
| `/theme-chat` | 지금 설정 보기 |

자세히: [chat-theme/README.ko.md](chat-theme/README.ko.md)

### season-spinner

<img src="docs/season-spinner.svg" alt="작업 중 스피너 줄: 별표와 단어 위로 계절 색 띠가 지나가고, 괄호 안 시간·토큰도 계절 색. 팔레트별 색 비교" width="100%">

작업 중 스피너 줄(`✻ Enchanting… (14s · ↓ 620 tokens · thought for 3s)`)을 팔레트 색으로 다시 그립니다. 색 띠가 단어 위를 왼쪽에서 오른쪽으로 지나가고, 괄호 안 숫자는 진하게, 나머지는 옅게 칠합니다. 줄 수는 원래 스피너와 같은 1줄입니다.

| 명령 | 하는 일 |
|---|---|
| `/season-spinner on` · `off` | 켜기 · 끄기 (끄면 원래 스피너) |
| `/season-spinner` | 지금 설정과 색 보기 |

자세히: [season-spinner/README.ko.md](season-spinner/README.ko.md)

### hotchi-gauge

<img src="docs/hotchi-gauge.svg" alt="할 일 목록 아래 상태줄에 40% 찬 게이지, 그리고 계절마다 차오를 때와 다 끝났을 때의 게이지 색" width="100%">

Claude가 할 일 목록을 만들고 일하는 동안 상태줄에 몇 % 끝났는지 보여줍니다. 한 칸을 8단계로 나눠 부드럽게 차오르고, 다 끝나면 `✓ 완료`가 남았다가 다음 요청 때 사라집니다. 할 일 목록이 없으면 그리지 않습니다.

| 명령 | 하는 일 |
|---|---|
| `/hotchi on` · `off` | 켜기 · 끄기 |
| `/hotchi` | 지금 설정 보기 |

자세히: [hotchi-gauge/README.ko.md](hotchi-gauge/README.ko.md)

### clawd-buddy

<img src="docs/clawd-buddy.svg" alt="프롬프트 위에서 Clawd가 모니터 앞에서 타자를 치고, 옆에 지금 하는 일 · 이번 턴 도구 수 · 방금 쓴 도구, 아래에 하위 에이전트 두 개. 그 아래 동작 8가지" width="100%">

Claude가 일하는 동안 시작 화면의 주황 캐릭터 Clawd가 프롬프트 위에서 Claude가 하는 일을 따라 합니다. Read면 책을 읽고, Edit면 망치질을 하고, Bash면 모니터 앞에서 타자를 칩니다. 옆에는 지금 쓰는 도구와 대상, 이번 턴에 쓴 도구 수, 방금 쓴 도구를 적고, 하위 에이전트마다 작은 Clawd가 나옵니다. 맥과 윈도우 모두 이 mod 하나로 씁니다(윈도우는 반칸 블록, 맥은 색칠한 공백). Anthropic이 만든 것이 아닌 팬 mod입니다.

<img src="docs/clawd-buddy-seasons.svg" alt="팔레트별 Clawd: 기본 주황, 봄 벚꽃, 여름 선글라스와 튜브, 가을 베레모와 목도리, 겨울 산타 모자와 턱수염과 루돌프 코, 무채색. 아래에 꾸미기 방식 네 가지와 겨울 이스터에그 두 가지" width="100%">

chat-theme 팔레트를 따라 계절 모습으로 바뀝니다. 옷만 입힐지(옷 입기), 몸 색만 바꿀지(물들이기), 둘 다 할지(풀코디), 원래 주황으로 둘지(원래대로) 고를 수 있고, 겨울에는 이스터에그가 두 개 있습니다.

| 명령 | 하는 일 |
|---|---|
| `/clawd s` · `m` | Clawd 크기 (기본: 윈도우 `m`, 맥 `s`) |
| `/clawd blocks` · `spaces` · `auto` | 그리는 방식 (기본 `auto`, 운영체제에 맞춰) |
| `/clawd style outfit` · `tint` · `full` · `plain` | 꾸미기: 옷 입기(기본) · 물들이기 · 풀코디 · 원래대로 |
| `/shave on` · `off` | 겨울 이스터에그: 수염 깎은 산타 |
| `/rudolph on` · `off` | 겨울 이스터에그: 루돌프로 변신 (꾸미기 방식과 상관없이 같은 루돌프) |
| `/clawd on` · `off` | 켜기 · 끄기 |
| `/clawd` | 지금 설정 보기 |

레거시인 오리와 둘 다 켜져 있으면 하나만 켜 달라는 안내가 나옵니다.

자세히: [clawd-buddy/README.ko.md](clawd-buddy/README.ko.md)

---

## 레거시 mod

더 이상 고치지 않는 mod입니다. 이미 쓰고 있다면 그대로 동작하지만, 새로 설치한다면 대신 [clawd-buddy](#clawd-buddy)를 추천합니다. [빠른 설치](#처음-설치하는-사람) 한 줄 명령에도 들어 있지 않습니다.

### waddle-duck (오리)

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

설치는 운영체제에 맞는 것 하나만 하세요.

맥:

```
/plugin install waddle-duck@claude-code-mods
```

윈도우:

```
/plugin install waddle-duck-windows@claude-code-mods
```

윈도우인데 예전에 맥용 `waddle-duck`을 설치했다면, 셸에서 지우고 윈도우용을 설치한 뒤 `/duck` 설정을 다시 고르세요.

```sh
claude plugin uninstall waddle-duck@claude-code-mods
```

```sh
claude plugin install waddle-duck-windows@claude-code-mods
```

---

## 자주 묻는 질문 (FAQ)

**Q. 토큰(사용량)을 쓰나요?**
아니요. 사용량 · 채팅방 · Git · 파일 목록 모두 내 컴퓨터에서 읽습니다. 사이드바의 `압축하기 (/compact)` 버튼을 누를 때만 Claude에게 요청이 갑니다.

**Q. 하나만 설치해도 되나요?**
네. 모든 mod가 따로 동작합니다. chat-theme이 없으면 각 mod가 자기 기본색(사이드바는 Claude 주황, 스피너 · 게이지는 날짜로 고른 계절 색)을 씁니다.

**Q. 데스크톱 앱이나 VS Code에서는 안 보여요.**
모든 mod는 Claude Code **CLI(터미널) 전용**입니다. 다른 곳에서는 원래 화면을 그대로 둡니다.

**Q. 설치했는데 아무것도 안 바뀌어요.**
Claude Code에서 `/reload-plugins`를 하거나 다시 시작하세요. 버전이 v2.1.287 이상인지 `claude --version`으로 확인하세요.

**Q. `Marketplace 'claude-code-mods' not found`가 나와요.**
마켓플레이스가 아직 등록되지 않았습니다. [1단계](#1-마켓플레이스-등록-처음-한-번)의 `/plugin marketplace add 100bee/claude-code-mods`를 먼저 하세요.

**Q. 새 mod를 설치하려는데 `not found`가 나와요.**
예전에 받아 둔 목록이라 새 mod가 없습니다. 셸에서 `claude plugin marketplace update claude-code-mods` 뒤에 다시 설치하세요.

**Q. 색이 이상하게 보여요.**
터미널이 24비트 색(truecolor)을 지원하는지 확인하세요. 맥 기본 터미널(Terminal.app)은 지원하지 않습니다. iTerm2 · Ghostty · WezTerm · VS Code 터미널은 지원합니다.

**Q. 글자가 영어(또는 한국어)로 나와요.**
Claude Code의 `/config` → Language 설정을 따라갑니다. 한국어로 두면 한국어, 비어 있거나 그 밖에는 영어입니다. 바꾸는 방법은 [한국어로 쓰기](#한국어로-쓰기).

**Q. 사이드바 새로고침을 눌렀는데 숫자가 그대로예요.**
컨텍스트 · 비용 · 한도 숫자는 Claude가 응답을 받을 때만 바뀝니다. Claude가 쉬고 있을 때 누르면 같은 값이라 "사용량은 그대로예요" 알림이 뜹니다. 사이드바는 답이 끝날 때마다 저절로 새로 고칩니다.

**Q. 잠깐 끄거나 지우려면?**
`/plugin` → **Installed**에서 끄고 켤 수 있습니다. 셸에서는 아래처럼 합니다. 명령이 있는 mod는 `/theme-chat off`처럼 mod 안에서도 끌 수 있습니다.

잠깐 끄기 (enable로 다시 켜기):

```sh
claude plugin disable chat-theme@claude-code-mods
```

지우기:

```sh
claude plugin uninstall chat-theme@claude-code-mods
```

---

## 저장소 구조

```
claude-code-mods/
├── .claude-plugin/marketplace.json   # 마켓플레이스 목록 (mod 이름과 폴더)
├── .github/ISSUE_TEMPLATE/           # Issue 양식 (버그 · 번역 · 아이디어)
├── chat-theme/                       # mod 하나 = 폴더 하나
│   ├── .claude-plugin/plugin.json    #   이름 · 버전 · 설명
│   ├── hooks/register.tsx            #   mod 코드 (hooks.json이 가리킴)
│   ├── types/index.d.ts              #   다른 mod와 주고받는 값의 모양
│   └── README.md · README.ko.md      #   mod 설명 (영어 · 한국어)
├── custom-sidebar/
│   └── hooks/                        # settings.ts 설정 · i18n.ts 글자 · files.ts · rooms.ts · register.tsx
├── season-spinner/  hotchi-gauge/  clawd-buddy/
├── waddle-duck/  waddle-duck-windows/  # 레거시 (더 이상 고치지 않음)
├── docs/                             # README 그림
└── LICENSE                           # MIT
```

---

## 직접 만들기 (개발자용)

이 저장소는 마켓플레이스라서 폴더 하나와 목록 한 줄이면 새 mod가 생깁니다.

1. `<mod 이름>/` 폴더에 `.claude-plugin/plugin.json`, `hooks/hooks.json`, `hooks/register.tsx`
2. [`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json)의 `plugins`에 `{ "name": "<mod 이름>", "source": "./<mod 이름>" }` 추가
3. 검사: `claude plugin validate .` 와 `claude plugin test <mod 이름>`
4. 커밋하고 push → 누구나 `/plugin install <mod 이름>@claude-code-mods`

기존 mod를 고쳤으면 그 mod의 `plugin.json`에서 `version`을 올려 주세요. 설치한 사람이 `claude plugin update`로 받아 갑니다.

사이드바 화면이 바뀌면 `python docs/tools/sidebar-shots/make.py`로 README의 탭 그림(`docs/sidebar-*.svg`)을 다시 만들 수 있습니다. 테스트로 실제 사이드바를 그려서 그대로 그림으로 바꿉니다.

**새 팔레트 추가:** `chat-theme/hooks/register.tsx`의 `PALETTES`와 `PROMPT_COLOR`에만 넣으면 됩니다. chat-theme이 고른 팔레트의 색(나 · Claude · 대표색)을 공개하고([`chat-theme/types/index.d.ts`](chat-theme/types/index.d.ts)), 사이드바 · 스피너 · 게이지는 팔레트 이름이 아니라 그 색을 따라가서 고칠 필요가 없습니다. Clawd 옷(과 레거시 오리 옷)만 팔레트마다 그림이라, 새 팔레트에서는 옷 없이 나옵니다. Clawd 몸 색(물들이기 · 풀코디)과 글자색은 새 팔레트도 따라갑니다.

**chat-theme 색을 쓰는 새 mod:** `$.state.get({ plugin: 'chat-theme', key: 'colors' })`로 읽고, 팔레트 이름 대신 `claude` · `user` · `signature` 색을 쓰세요. chat-theme이 없어도 동작하도록 읽기 실패나 빈 값이면 자기 기본색을 쓰면 됩니다.

---

## 기여하기

어떤 도움이든 환영합니다. 큰 기여가 아니어도 괜찮습니다. 무엇이든 [Issue](https://github.com/100bee/claude-code-mods/issues/new/choose)에 편하게 적어 주세요. 코드를 몰라도 됩니다. 새 Issue를 누르면 **버그 제보 · 번역 · 아이디어** 양식을 고를 수 있고, 적을 칸이 미리 나옵니다.

| 이런 것 | Issue에 이렇게 적어 주세요 |
|---|---|
| 번역 | 어느 언어인지, 그리고 번역한 글. README 한 부분이든 mod 안 문장 몇 개든 괜찮습니다 |
| 버그 제보 | 무엇을 했더니 어떻게 됐는지, 운영체제 · 터미널 · `claude --version`, 가능하면 화면 캡처 |
| 코드 조언 · 리뷰 | 어느 파일의 어떤 부분을 어떻게 바꾸면 좋을지 |
| 아이디어 | 새 팔레트 색, 새 mod, 있었으면 하는 기능 |
| 오타 · 어색한 설명 | 어느 문서의 어느 문장인지 |

**기여자로 이름이 남습니다.** Issue로 보내 주신 번역 · 코드를 반영할 때는 커밋에 공동 작성자(`Co-authored-by`)로 넣어서, 저장소 기여 기록과 여러분의 GitHub 프로필에 남게 합니다.

**직접 고쳐서 보내기 (git 몰라도 됨):** GitHub에서 고칠 파일을 열고 연필(Edit) 버튼 → 고친 뒤 **Propose changes**를 누르면 Pull Request가 자동으로 만들어집니다. README 번역이라면 `README.md`를 복사해 `README.<언어>.md`(예: `README.ja.md`)로 새 파일을 만들면 됩니다. 코드를 고칠 때는 `claude plugin validate .`와 `claude plugin test <mod 이름>`이 통과하는지 확인해 주세요.

보내 주신 번역 · 코드는 이 저장소와 같은 MIT 라이선스로 공개됩니다.

---

## 라이선스

[MIT](LICENSE). 누구나 자유롭게 쓰고, 고치고, 다시 배포할 수 있습니다(회사 일이나 판매 포함). 저작권 표시와 라이선스 문구만 함께 남겨 주세요. 사용하다 생긴 문제에 대해 만든 사람은 책임지지 않습니다.
