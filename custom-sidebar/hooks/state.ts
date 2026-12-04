// Shared constants and the default "now" status.
// 여러 파일이 같이 쓰는 상수와 "지금 상황" 기본값.

import type { Now } from '../types'

export const PLUGIN = 'custom-sidebar'
export const PANE = 'custom-sidebar'
export const MAX_DIFF_LINES = 150
// 활동 탭에 남길 도구 호출·백그라운드 작업 수
export const ACTIVITY_MAX = 300
export const WORKER_MAX = 20
export const TURN_MAX = 30

export const EMPTY_NOW: Now = {
  ask: null,
  doing: null,
  doingSince: null,
  waiting: null,
  todo: null,
  isBusy: false,
  lastReplyAt: null,
}

// $.state 값(atom)은 엔진 규칙상 읽고 쓰는 파일마다 선언함 (plugin·key가 같으면 같은 값).
// 기본값·shape를 바꿀 땐 모든 파일에서 같이 바꿀 것: grep "key: 'tab'" 처럼 찾기
