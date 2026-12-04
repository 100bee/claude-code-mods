// Small helpers, colors, the ctx bar above the prompt, and usage / Git data.
// 작은 도우미, 색, 프롬프트 위 ctx 막대, 사용량 · Git 데이터.

import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { CtxSize, GitFile, GitInfo, Now, UsageSnap } from '../types'

import { WARN_AT, DANGER_AT, ORANGE, RED, YELLOW, accentOf, FALLBACK_ACCENT, LIMIT_WARN_AT, LIMIT_DANGER_AT } from './settings'
import type { Accent } from './settings'
import { MAX_DIFF_LINES } from './state'
import { T } from './i18n'

// ── $.state 값 (여러 파일에 같은 줄로 선언: state.ts 설명 참고) ──
const usage = atom({ plugin: 'custom-sidebar', key: 'usage' } as const, null as UsageSnap | null, { shape: 'usage-1' })
const git = atom({ plugin: 'custom-sidebar', key: 'git' } as const, null as GitInfo | null, { shape: 'git-1' })
const diff = atom({ plugin: 'custom-sidebar', key: 'diff' } as const, '')

// ── 작은 도우미들 ──────────────────────────────────────────

export const k = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n))
export const bar = (ratio: number, width: number) => {
  const filled = Math.round(Math.max(0, Math.min(1, ratio)) * width)
  return '█'.repeat(filled) + '░'.repeat(width - filled)
}
// 평소(normal)는 팔레트의 밝은 게이지 색, 위험하면 주황·빨강
export const levelColor = (percent: number, normal: string) =>
  percent >= DANGER_AT ? RED : percent >= WARN_AT ? ORANGE : normal
export const limitColor = (percent: number, normal: string) =>
  percent >= LIMIT_DANGER_AT ? RED : percent >= LIMIT_WARN_AT ? ORANGE : normal
export const SPARK = '▁▂▃▄▅▆▇█'
export const spark = (values: number[]) => {
  const max = Math.max(1, ...values)
  return values.map(v => SPARK[Math.min(7, Math.floor((v / max) * 7.999))] ?? '▁').join('')
}
export const untilText = (iso: string | null, now: number) => {
  if (!iso) return ''
  const ms = Date.parse(iso) - now
  if (!Number.isFinite(ms) || ms <= 0) return T().resetSoon
  const min = Math.round(ms / 60000)
  if (min < 60) return T().resetIn(T().min(min))
  const hours = Math.floor(min / 60)
  if (hours < 48) return T().resetIn(T().hourMin(hours, min % 60))
  return T().resetIn(T().day(Math.floor(hours / 24)))
}
export const normPath = (p: string) => p.replace(/\\/g, '/')

// ── 활동·지금 상황 도우미 ──────────────────────────────────

export const cut = (s: string, n: number) => {
  const one = s.replace(/\s+/g, ' ').trim()
  return one.length > n ? one.slice(0, n - 1) + '…' : one
}
export const baseName = (p: string) => normPath(p).split('/').pop() || p

// 도구 호출 한 건을 한 줄로: 무엇을, 누르면 무엇을 복사할지
export function describeTool(e: Record<string, unknown>): { label: string; copy?: string } {
  const str = (k: string) => (typeof e[k] === 'string' ? (e[k] as string) : '')
  switch (e.tool) {
    case 'Bash':
    case 'PowerShell':
      return { label: cut(str('description') || str('command'), 60), copy: str('command') || undefined }
    case 'Read':
    case 'Edit':
    case 'Write':
    case 'MultiEdit':
      return { label: baseName(str('file_path')), copy: str('file_path') || undefined }
    case 'NotebookEdit':
      return { label: baseName(str('notebook_path')), copy: str('notebook_path') || undefined }
    case 'Grep':
    case 'Glob':
      return { label: cut(str('pattern'), 50) }
    case 'Agent':
    case 'Task':
      return { label: cut(str('description') || str('prompt'), 50) }
    case 'WebFetch':
      return { label: cut(str('url').replace(/^https?:\/\//, ''), 50), copy: str('url') || undefined }
    case 'WebSearch':
      return { label: cut(str('query'), 50) }
    case 'Skill':
      return { label: str('skill') }
    default:
      return { label: '' }
  }
}

// 12초, 3분, 1시간 5분
export const ago = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return T().sec(s)
  const m = Math.floor(s / 60)
  if (m < 60) return T().min(m)
  return T().hourMin(Math.floor(m / 60), m % 60)
}

// 캐시: 마지막 응답 후 남은 시간. null이면 표시 안 함(작업 중이거나 아직 응답 없음)
export const cacheLeft = (n: Now, ttlMin: number, at: number) => {
  if (n.isBusy || n.lastReplyAt === null) return null
  return ttlMin * 60_000 - (at - n.lastReplyAt)
}
// 남은 시간만 (5분, 1분 미만)
export const cacheDur = (leftMs: number) => (leftMs >= 60_000 ? T().min(Math.ceil(leftMs / 60_000)) : T().underMin)
export const cacheText = (leftMs: number) => (leftMs > 0 ? T().cache(cacheDur(leftMs)) : T().cacheExpired)
// 지금도 흘러가는 시간(작업 경과 등): 화면이 1분마다 바뀌어서 분 단위로만
export const agoLive = (ms: number) => (ms < 60_000 ? T().underMin : ago(ms))

// 터미널에서 차지하는 칸 수 (한글·한자·전각·이모지는 2칸)
export const cellWidth = (str: string) => {
  let w = 0
  for (const ch of str) {
    const cp = ch.codePointAt(0) ?? 0
    w +=
      (cp >= 0x1100 && cp <= 0x115f) ||
      (cp >= 0x2e80 && cp <= 0xa4cf) ||
      (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe30 && cp <= 0xfe4f) ||
      (cp >= 0xff00 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6) ||
      (cp >= 0x1f300 && cp <= 0x1faff)
        ? 2
        : 1
  }
  return w
}

// n칸에 맞게 자르고 끝에 … (한글 2칸 계산)
export const fitCells = (s: string, n: number) => {
  if (cellWidth(s) <= n) return s
  let out = ''
  for (const ch of s) {
    if (cellWidth(out + ch) > n - 1) break
    out += ch
  }
  return out + '…'
}

// 타임라인: 시간 구간들을 칸(cell)으로. 0 빈칸, 1 끝남, 2 실행 중, 3 실패
export type LaneSpan = { start: number; end?: number; state: 1 | 2 | 3 }
export function laneCells(spans: LaneSpan[], from: number, to: number, n: number): number[] {
  const cells = new Array<number>(n).fill(0)
  const step = (to - from) / n
  for (const sp of spans) {
    const end = sp.end ?? to
    if (end < from || sp.start > to) continue
    const a = Math.max(0, Math.floor((sp.start - from) / step))
    const b = Math.min(n - 1, Math.max(a, Math.ceil((end - from) / step) - 1))
    for (let i = a; i <= b; i++) cells[i] = Math.max(cells[i]!, sp.state)
  }
  return cells
}
// 같은 칸이 이어진 구간으로 묶음 (색 바꿀 때만 Text를 새로 씀)
export function runsOf(cells: number[]): { state: number; len: number }[] {
  const out: { state: number; len: number }[] = []
  for (const c of cells) {
    const last = out[out.length - 1]
    if (last && last.state === c) last.len++
    else out.push({ state: c, len: 1 })
  }
  return out
}

// chat-theme이 공개한 팔레트 색 읽기. 그리는 중에 읽으면 테마를 바꿀 때 사이드바도 다시 그려짐
export async function readAccent($: EngineInterface): Promise<Accent> {
  try {
    // chat-theme이 없어도 사이드바는 떠야 해서 의존성으로 묶지 않고 직접 읽음
    const { value } = (await $.state.get({ plugin: 'chat-theme', key: 'colors' } as any)) as {
      value?: { claude?: { title?: unknown; border?: unknown } }
    }
    const c = value?.claude
    if (typeof c?.title === 'string' && typeof c?.border === 'string') return accentOf(c.title, c.border)
  } catch {}
  return FALLBACK_ACCENT
}

// 프롬프트 위 ctx 막대: `ctx ▕████░░░░░░░░…░░░░▏ 6%`
// 길이는 줄 폭에 맞춰 늘고 줄어듦 (사이드바를 옆에 붙여 열면 그만큼 짧아짐)
// 평소엔 chat-theme의 Claude 색(찬 칸 title, 빈 칸 border), WARN_AT부터 노랑, DANGER_AT부터 빨강
export const CTX_BAR_MIN = 10
export const CTX_BAR_MAX = 200
// s·m은 고정 칸 수 (줄이 좁으면 그만큼 줄어듦), l은 줄 폭 끝까지
export const CTX_SIZES: Record<CtxSize, number> = { s: 10, m: 30, l: CTX_BAR_MAX }
export const isCtxSize = (v: unknown): v is CtxSize => v === 's' || v === 'm' || v === 'l'
// 막대 말고 한 줄에 같이 있는 것: "ctx ▕" 5 + "▏" 1 + " 100%" 5
export const CTX_BAR_TEXT = 11
// 버튼 테두리·단축키 표시 몫 + 여유 (터미널 폭을 넘으면 줄이 꺾임)
export const CTX_BUTTON_EXTRA = 6
export const CTX_ROW_GAP = 2
export function ctxBarWidth(bodyColumns: number, size: CtxSize) {
  // 버튼 글자가 바뀌어도 막대가 들썩이지 않게 긴 쪽 기준 (지금 언어로 그리는 글자로 잼)
  const button = Math.max(cellWidth(T().sideOpen), cellWidth(T().sideClosed)) + CTX_BUTTON_EXTRA
  const room = bodyColumns - button - CTX_ROW_GAP - CTX_BAR_TEXT
  return Math.max(CTX_BAR_MIN, Math.min(CTX_SIZES[size], room))
}
export function ctxBarColors(percent: number, accent: Accent) {
  if (percent >= DANGER_AT) return { fill: RED, empty: accent.soft }
  if (percent >= WARN_AT) return { fill: YELLOW, empty: accent.soft }
  return { fill: accent.gauge, empty: accent.soft }
}
export function ctxBar(Text: any, percent: number, accent: Accent, width: number) {
  const p = Math.max(0, Math.min(100, percent))
  // 1%라도 쓰면 한 칸은 보이게
  const filled = p > 0 ? Math.max(1, Math.round((p / 100) * width)) : 0
  const c = ctxBarColors(p, accent)
  return (
    <Text>
      <Text dimColor>ctx ▕</Text>
      <Text color={c.fill}>{'█'.repeat(filled)}</Text>
      <Text color={c.empty}>{'░'.repeat(width - filled)}</Text>
      <Text dimColor>▏</Text>
      <Text color={c.fill}> {p}%</Text>
    </Text>
  )
}

// ── 데이터 가져오기 ────────────────────────────────────────

export async function refreshUsage($: EngineInterface) {
  const u = await $.session.usage({ breakdown: 'summary' })
  const snap: UsageSnap = {
    percent: u.context.percent ?? 0,
    tokens: u.context.tokens ?? 0,
    window: u.context.window,
    categories: (u.context.breakdown?.categories ?? [])
      .filter(c => c.kind === 'used' && c.tokens > 0)
      .map(c => ({ name: c.name, tokens: c.tokens })),
    costUsd: u.cost?.usd ?? null,
    limits: u.rateLimits.map(r => ({
      kind: r.kind,
      percentUsed: r.percentUsed,
      resetsAt: r.resetsAt ?? null,
    })),
  }
  await update($, usage, () => snap)
  return snap
}

export async function refreshGit($: EngineInterface) {
  const top = await $.process.run(['git', 'rev-parse', '--show-toplevel']).catch(() => null)
  if (!top || top.exitCode !== 0) {
    await update($, git, () => ({ isRepo: false }) as GitInfo)
    return
  }
  const root = top.stdout.trim()
  const st = await $.process.run(['git', 'status', '--porcelain=v1', '-b'], { cwd: root })
  const lines = st.stdout.split(/\r?\n/).filter(Boolean)
  const head = lines[0]?.startsWith('## ') ? lines.shift()!.slice(3) : ''
  const branch = head.split('...')[0]?.replace(/^No commits yet on /, '') || T().unknownBranch
  const ahead = Number(/ahead (\d+)/.exec(head)?.[1] ?? 0)
  const behind = Number(/behind (\d+)/.exec(head)?.[1] ?? 0)
  // 파일마다 늘고 준 줄 수, 최근 커밋 5개 (커밋이 아직 없으면 HEAD 가 없어서 실패 → 그냥 비움)
  const [num, log] = await Promise.all([
    $.process.run(['git', 'diff', '--numstat', 'HEAD'], { cwd: root }).catch(() => null),
    $.process.run(['git', 'log', '-5', '--format=%h%x09%ct%x09%s'], { cwd: root }).catch(() => null),
  ])
  const counts = new Map<string, { add: number; del: number }>()
  for (const l of num?.exitCode === 0 ? num.stdout.split(/\r?\n/) : []) {
    const m = /^(\d+)\t(\d+)\t(.+)$/.exec(l)
    if (!m) continue
    // 이름 바뀐 파일: "dir/{old => new}/x" · "old => new"
    const path = m[3]!.replace(/\{[^}]* => ([^}]*)\}/, '$1').replace(/\/\//g, '/').split(' => ').pop()!
    counts.set(path, { add: Number(m[1]), del: Number(m[2]) })
  }
  const commits = (log?.exitCode === 0 ? log.stdout.split(/\r?\n/) : []).flatMap(l => {
    const [hash, ct, ...rest] = l.split('\t')
    return hash && ct ? [{ hash, at: Number(ct) * 1000, subject: rest.join('\t') }] : []
  })
  const files: GitFile[] = lines.map(l => {
    const path = l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop()!
    return { code: l.slice(0, 2), path, ...counts.get(path) }
  })
  await update($, git, () => ({ isRepo: true, root, branch, ahead, behind, files, commits }) as GitInfo)
}

export async function loadDiff($: EngineInterface, path: string) {
  const info = await read($, git)
  if (!info || !info.isRepo) return
  const file = info.files.find(f => f.path === path)
  if (file?.code === '??') {
    await update($, diff, () => T().diffNewFile)
    return
  }
  const run = (args: string[]) =>
    $.process.run(['git', 'diff', '--no-color', ...args, '--', path], { cwd: info.root })
  let out = (await run([])).stdout
  if (!out.trim()) out = (await run(['--cached'])).stdout
  const all = out.split(/\r?\n/)
  const text =
    all.length > MAX_DIFF_LINES
      ? all.slice(0, MAX_DIFF_LINES).join('\n') + '\n' + T().diffMore(all.length - MAX_DIFF_LINES)
      : out
  await update($, diff, () => text || T().diffEmpty)
}
