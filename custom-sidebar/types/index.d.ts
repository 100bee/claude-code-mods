// 프롬프트 위 ctx 막대 길이
export type CtxSize = 's' | 'm' | 'l'

export type Tab = 'usage' | 'rooms' | 'git' | 'edit' | 'activity' | 'settings'

// 활동 탭: 도구 호출 한 건
export type Activity = {
  id: string
  at: number
  tool: string
  label: string
  // 누르면 복사할 내용 (Bash 명령, 파일 경로)
  copy?: string
  status: 'run' | 'ok' | 'fail' | 'denied'
  ms?: number
}

// 활동 탭 위쪽: 서브에이전트·백그라운드 셸
export type Worker = {
  id: string
  kind: 'agent' | 'shell'
  label: string
  startedAt: number
  status: 'running' | 'done' | 'failed'
  endedAt?: number
}

// 활동 탭: 메인 Claude가 일한 구간 (턴 하나 = 내가 보낸 요청 하나). 타임라인·요청별 기록에 씀
export type Span = { start: number; end?: number; isFailed?: boolean; text?: string }

// 헤더 아래 '지금 상황'
export type Now = {
  ask: string | null
  doing: string | null
  doingSince: number | null
  waiting: string | null
  todo: { done: number; total: number; current: string | null } | null
  isBusy: boolean
  lastReplyAt: number | null
}

export type UsageSnap = {
  percent: number
  tokens: number
  window: number
  categories: { name: string; tokens: number }[]
  costUsd: number | null
  limits: { kind: string; percentUsed: number; resetsAt: string | null }[]
}

// add · del: 그 파일에서 늘고 준 줄 수 (git diff --numstat HEAD). 새 파일 · 바이너리는 없음
export type GitFile = { code: string; path: string; add?: number; del?: number }

// 최근 커밋 한 줄: 짧은 해시, 커밋 시각(ms), 제목
export type GitCommit = { hash: string; at: number; subject: string }

export type GitInfo =
  | { isRepo: false }
  | {
      isRepo: true
      root: string
      branch: string
      ahead: number
      behind: number
      files: GitFile[]
      // 최근 커밋 5개 (커밋이 없으면 빈 목록)
      commits?: GitCommit[]
    }

// 파일 탭: 파일을 누르면 어떤 프로그램으로 열지
export type Opener = 'code' | 'idea' | 'notepad' | 'ask' | 'default'
// 직접 추가한 프로그램: id 는 'custom:<숫자>', cmd 는 실행 파일 경로나 명령 이름
export type CustomOpener = { id: string; label: string; cmd: string }

// 파일 탭: 폴더 목록 한 줄
export type EdEntry = { name: string; kind: 'file' | 'dir' | 'other'; size: number }

export type Room = { name: string; id: string; cwd: string; savedAt: number }
export type Here = { id: string; cwd: string }

declare module 'claude-code' {
  interface PluginState {
    'custom-sidebar': {
      tab: Tab
      isOpen: boolean
      usage: Shaped<UsageSnap | null>
      history: Shaped<number[]>
      git: Shaped<GitInfo | null>
      touched: Shaped<string[]>
      selected: string | null
      // 변경 탭: Claude가 고친 파일만 보기
      gitMine: boolean
      diff: string
      edDir: string | null
      edEntries: Shaped<EdEntry[]>
      edOpener: string
      edCustom: Shaped<CustomOpener[]>
      edAdding: boolean
      edFilter: string | null
      edPrev: string | null
      edScroll: number
      rooms: Shaped<Room[]>
      here: Shaped<Here | null>
      openFolders: Shaped<string[]>
      // 채팅방 탭: 다른 폴더로 옮기는 중인 채팅방 ID
      moving: string | null
      // 채팅방 탭: 새 채팅방 이름을 적는 중인 폴더 ('here' = 지금 폴더, 아니면 폴더 키)
      creating: string | null
      activity: Shaped<Activity[]>
      workers: Shaped<Worker[]>
      turns: Shaped<Span[]>
      now: Shaped<Now>
      cacheTtl: number
      // 프롬프트 위 ctx 막대 길이: s 짧게, m 중간, l 줄 폭만큼
      ctxSize: CtxSize
      tick: number
      openTurns: number[]
      showAllTurns: boolean
      // 설정 탭: 답변 언어 목록에 직접 추가한 언어 (한국어 · English 말고)
      replyLangs: string[]
      // 설정 탭: 답변 언어 추가 칸이 열려 있는지
      langAdding: boolean
    }
  }
}
