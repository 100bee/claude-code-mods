import type { EngineInterface, Register, Timer } from 'claude-code'

import type { ClawdIsOn, ClawdStyle } from '../types'
import { COLORS, miniAt, sceneAt } from './sprites'
import { BODY_ROLE, OUTFIT_COLORS, RUDOLPH_BODY, dress, dressMini, isStyle, isTheme, type Style, type Theme, type WinterLook } from './outfits'
import type { Action, Size } from './sprites'

// ── Settings · 설정 ──────────────────────────────────────
// Time per animation frame (ms) · 그림 한 장이 머무는 시간
const FRAME_MS = 200
// Clawd blinks once every this many frames · 이만큼 프레임마다 한 번 눈을 깜빡임
const BLINK_EVERY = 17
// The terminal's default color (used like transparent) · 터미널 기본색 (투명처럼 쓰임)
const DEFAULT = 0x01000000
// How long a finished subagent stays (grey) before it leaves the board (ms)
// 일을 끝낸 하위 에이전트가 회색으로 남아 있는 시간
const AGENT_LINGER_MS = 4000
// Width of one subagent slot (columns) · 에이전트 한 칸의 폭
const AGENT_SLOT = 34
// The board beside Clawd needs at least this many columns; narrower, it goes under Clawd
// Clawd 옆 정보판에 필요한 최소 폭. 이보다 좁으면 Clawd 아래로
const MIN_BOARD = 24
const ORANGE = '#d97757'
const GREEN = '#7fbf7f'

// How to draw: blocks = half blocks (▀ ▄), two pixels per cell, small and detailed.
// spaces = each pixel is two background-colored spaces, looks the same in every terminal (macOS default).
// 그리는 방식: blocks = 반칸 블록(▀ ▄), 한 칸에 픽셀 2개라 작고 세밀함.
// spaces = 픽셀마다 배경색 칠한 공백 2칸, 어떤 터미널 설정에서도 같은 모양 (맥 기본값).
type Draw = 'blocks' | 'spaces'
type DrawChoice = Draw | 'auto'
const isSize = (v: unknown): v is Size => v === 's' || v === 'm'
const isDrawChoice = (v: unknown): v is DrawChoice => v === 'blocks' || v === 'spaces' || v === 'auto'

// ── 도구 → 동작 ──────────────────────────────────────────
const ACTION_OF: Record<string, Action> = {
  Read: 'read',
  WebFetch: 'read',
  Edit: 'edit',
  MultiEdit: 'edit',
  Write: 'edit',
  NotebookEdit: 'edit',
  Bash: 'bash',
  PowerShell: 'bash',
  Monitor: 'bash',
  Grep: 'search',
  Glob: 'search',
  WebSearch: 'search',
  ToolSearch: 'search',
  LSP: 'search',
  Agent: 'agent',
  Task: 'agent',
}
const actionOf = (tool: string): Action => ACTION_OF[tool] ?? 'walk'

// 캡션에 적을 대상: 파일은 마지막 두 단계, 명령은 첫 줄, 검색은 패턴, 웹은 주소의 호스트
const shortPath = (p: string) => p.split(/[\\/]+/).filter(Boolean).slice(-2).join('/')
const hostOf = (url: string) => url.replace(/^[a-z]+:\/\//i, '').split('/')[0] ?? url
function targetOf(tool: string, args: Record<string, unknown>): string {
  const s = (k: string) => (typeof args[k] === 'string' ? (args[k] as string) : '')
  const action = actionOf(tool)
  if (action === 'search') return s('pattern') || s('query') || s('select') || ''
  if (action === 'agent') return [s('subagent_type'), s('description')].filter(Boolean).join(': ')
  const path = s('file_path') || s('notebook_path') || s('path')
  if (path) return shortPath(path)
  if (s('command')) return s('command').split('\n')[0]!.trim()
  if (s('url')) return hostOf(s('url'))
  if (action === 'walk') return tool.split('__').pop() ?? tool
  return ''
}
// 스트리밍 중인 도구 인자(JSON 조각)에서 대상만 먼저 뽑음
const TARGET_KEYS = /"(file_path|notebook_path|command|pattern|query|url|description)"\s*:\s*"((?:[^"\\]|\\.)*)"/

const elapsedText = (ms: number) => {
  const sec = Math.max(0, Math.floor(ms / 1000))
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ${sec % 60}s`
  return `${Math.floor(min / 60)}h ${min % 60}m`
}

// ── 언어 ──────────────────────────────────────────────────
// Claude Code 설정(/config → Language)을 따라감: 한국어면 ko, 그 밖(비어 있음 포함)은 en
type Lang = 'ko' | 'en'
const langOf = (v: unknown): Lang => (typeof v === 'string' && /^\s*(ko|kor|korean|한국)/i.test(v) ? 'ko' : 'en')
async function readLang($: EngineInterface): Promise<Lang> {
  const rows = await $.config.list().catch(() => [])
  return langOf(rows.find(r => r.key === 'language')?.value)
}
const TEXT = {
  ko: {
    description: 'Clawd 설정: /clawd on|off, s|m 크기, blocks|spaces|auto 그리는 방식, style 꾸미기',
    style: { outfit: '옷 입기', tint: '물들이기', full: '풀코디', plain: '원래대로' } as Record<Style, string>,
    styleNow: (name: string) => `꾸미기: ${name}. 바꾸려면 /clawd style outfit(옷 입기), tint(물들이기), full(풀코디), plain(원래대로)`,
    styleChanged: (name: string) => `꾸미기를 ${name}(으)로 바꿨어요.`,
    noTheme: 'chat-theme이 없으면 꾸미기와 상관없이 원래 주황 Clawd예요.',
    shaveDescription: 'Clawd 산타 수염 깎기 (겨울 이스터에그): /shave on|off',
    rudolphDescription: 'Clawd를 루돌프로 변신 (겨울 이스터에그): /rudolph on|off',
    shaveOn: '산타가 수염을 깎았어요. 다시 기르려면 /shave off',
    shaveOff: '산타 수염이 다시 났어요.',
    shaveNow: (on: boolean) => (on ? '산타 수염: 깎음. 다시 기르려면 /shave off' : '산타 수염: 있음. 깎으려면 /shave on'),
    rudolphOn: 'Clawd가 루돌프로 변신했어요. 돌아오려면 /rudolph off',
    rudolphOff: 'Clawd가 루돌프에서 돌아왔어요.',
    rudolphNow: (on: boolean) => (on ? '루돌프: 켜짐. 돌아오려면 /rudolph off' : '루돌프: 꺼짐. 변신하려면 /rudolph on'),
    winterOnly: '겨울 팔레트일 때만 보여요 (/theme-chat winter).',
    plainNote: '지금은 꾸미기가 원래대로라 안 보여요 (/clawd style outfit).',
    rudolphHides: '루돌프가 켜져 있는 동안에는 안 보여요.',
    onOff: (want: string, cmd: string) => `'${want}'는 없는 옵션이에요. /${cmd} on 또는 /${cmd} off`,
    label: {
      think: '생각 중',
      search: '찾는 중',
      read: '읽는 중',
      edit: '고치는 중',
      bash: '명령 실행 중',
      write: '답 쓰는 중',
      agent: '에이전트에게 맡기는 중',
      walk: '작업 중',
    } as Record<Action, string>,
    size: { s: '작은', m: '중간' } as Record<Size, string>,
    draw: { blocks: '반칸 블록', spaces: '색칠한 공백' } as Record<Draw, string>,
    auto: '(자동)',
    describe: (size: string, draw: string) => `${size} Clawd, ${draw}`,
    now: (state: string) =>
      `지금은 ${state}이에요. 켜기/끄기 /clawd on, off · 크기 /clawd s, m · 그리는 방식 /clawd blocks, spaces, auto · 꾸미기 /clawd style`,
    off: '꺼진 상태',
    changed: (state: string) => `${state}(으)로 바꿨어요.`,
    turnedOn: 'Clawd가 일하러 나왔어요.',
    turnedOff: 'Clawd를 껐어요. 다시 켜려면 /clawd on',
    conflict: 'Clawd와 오리가 둘 다 켜져 있어요. 하나만 켜 두세요: /clawd off 또는 /duck off',
    thisTurn: '이번 턴  ',
    recent: '방금     ',
    noTools: '아직 도구 안 씀',
    count: { search: '검색', read: '읽기', edit: '고치기', bash: '명령', agent: '에이전트', walk: '기타' } as Partial<Record<Action, string>>,
    agents: (n: number) => `${n}개`,
    done: '완료',
    unknown: (want: string) => `'${want}'는 없는 옵션이에요. /clawd on, off, s, m, blocks, spaces, auto, style`,
  },
  en: {
    description: 'Clawd: /clawd on|off, s|m size, blocks|spaces|auto drawing, style',
    style: { outfit: 'Outfit', tint: 'Tint', full: 'Full', plain: 'Plain' } as Record<Style, string>,
    styleNow: (name: string) => `Style: ${name}. Change with /clawd style outfit, tint, full, plain`,
    styleChanged: (name: string) => `Style set to ${name}.`,
    noTheme: 'Without chat-theme, Clawd stays the original orange in every style.',
    shaveDescription: "Shave Clawd's Santa beard (winter easter egg): /shave on|off",
    rudolphDescription: 'Turn Clawd into Rudolph (winter easter egg): /rudolph on|off',
    shaveOn: 'Santa shaved his beard. Grow it back with /shave off',
    shaveOff: "Santa's beard is back.",
    shaveNow: (on: boolean) => (on ? 'Santa beard: shaved. Grow it back with /shave off' : 'Santa beard: on. Shave with /shave on'),
    rudolphOn: 'Clawd turned into Rudolph. Turn back with /rudolph off',
    rudolphOff: 'Clawd is back from being Rudolph.',
    rudolphNow: (on: boolean) => (on ? 'Rudolph: on. Turn back with /rudolph off' : 'Rudolph: off. Transform with /rudolph on'),
    winterOnly: 'Shows only with the winter palette (/theme-chat winter).',
    plainNote: 'Hidden while the style is Plain (/clawd style outfit).',
    rudolphHides: 'Hidden while Rudolph is on.',
    onOff: (want: string, cmd: string) => `'${want}' isn't an option. /${cmd} on or /${cmd} off`,
    label: {
      think: 'Thinking',
      search: 'Searching',
      read: 'Reading',
      edit: 'Editing',
      bash: 'Running',
      write: 'Writing',
      agent: 'Delegating',
      walk: 'Working',
    } as Record<Action, string>,
    size: { s: 'small', m: 'medium' } as Record<Size, string>,
    draw: { blocks: 'half blocks', spaces: 'colored spaces' } as Record<Draw, string>,
    auto: ' (auto)',
    describe: (size: string, draw: string) => `${size} Clawd, ${draw}`,
    now: (state: string) => `Now: ${state}. On/off /clawd on, off · size /clawd s, m · drawing /clawd blocks, spaces, auto · style /clawd style`,
    off: 'off',
    changed: (state: string) => `Changed to ${state}.`,
    turnedOn: 'Clawd is back at work.',
    turnedOff: 'Clawd is off. Turn it back on with /clawd on',
    conflict: 'Clawd and the ducks are both on. Keep one: /clawd off or /duck off',
    thisTurn: 'This turn  ',
    recent: 'Recent     ',
    noTools: 'no tools yet',
    count: { search: 'search', read: 'read', edit: 'edit', bash: 'run', agent: 'agent', walk: 'other' } as Partial<Record<Action, string>>,
    agents: (n: number) => `${n} running`,
    done: 'done',
    unknown: (want: string) => `'${want}' isn't an option. /clawd on, off, s, m, blocks, spaces, auto, style`,
  },
}

// ── 그리기 ────────────────────────────────────────────────
// 32비트 리틀엔디안 숫자들을 Raster가 받는 base64로
function pack(numbers: number[]): string {
  const bytes = new Uint8Array(numbers.length * 4)
  numbers.forEach((n, i) => {
    bytes[i * 4] = n & 0xff
    bytes[i * 4 + 1] = (n >>> 8) & 0xff
    bytes[i * 4 + 2] = (n >>> 16) & 0xff
    bytes[i * 4 + 3] = (n >>> 24) & 0xff
  })
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0
    const b = bytes[i + 1] ?? 0
    const c = bytes[i + 2] ?? 0
    const n = (a << 16) | (b << 8) | c
    out += abc[(n >> 18) & 63]! + abc[(n >> 12) & 63]!
    out += i + 1 < bytes.length ? abc[(n >> 6) & 63]! : '='
    out += i + 2 < bytes.length ? abc[n & 63]! : '='
  }
  return out
}

const PIXEL_COLORS: Record<string, number> = { ...COLORS, ...OUTFIT_COLORS }
// mono 팔레트: Clawd는 흰 회색, 나머지는 밝기만 남긴 회색
const MONO_BODY = 0xdcdcdc
function grayOf(n: number) {
  const v = Math.round(0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255))
  return (v << 16) | (v << 8) | v
}
// body: 몸(C) 색을 바꿀 때 (물들이기 · 풀코디 · 루돌프)
const colorAt = (scene: string[], x: number, y: number, isGray: boolean, body?: number): number | undefined => {
  const ch = scene[y]?.[x]
  if (!ch || ch === '.') return undefined
  if (ch === 'C' && body !== undefined) return body
  const n = PIXEL_COLORS[ch]
  if (n === undefined || !isGray) return n
  return ch === 'C' ? MONO_BODY : grayOf(n)
}

// 장면을 터미널 칸으로. blocks: 한 칸에 위아래 픽셀 2개, spaces: 픽셀 하나에 공백 2칸 x 1줄
export function toCells(scene: string[], draw: Draw, maxColumns: number, isGray = false, body?: number) {
  const height = scene.length
  const width = scene[0]?.length ?? 0
  const perPixel = draw === 'spaces' ? 2 : 1
  const columns = Math.max(1, Math.min(width * perPixel, maxColumns))
  const rows = draw === 'spaces' ? height : Math.ceil(height / 2)
  const numbers: number[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      if (draw === 'spaces') {
        numbers.push(0x20, DEFAULT, colorAt(scene, Math.floor(col / 2), row, isGray, body) ?? DEFAULT)
        continue
      }
      const top = colorAt(scene, col, row * 2, isGray, body)
      const bottom = colorAt(scene, col, row * 2 + 1, isGray, body)
      if (top === undefined && bottom === undefined) numbers.push(0x20, DEFAULT, DEFAULT)
      else if (top === undefined) numbers.push(0x2584, bottom!, DEFAULT) // ▄
      else numbers.push(0x2580, top, bottom ?? DEFAULT) // ▀
    }
  }
  return { columns, rows, cells: pack(numbers) }
}

// ── 상태 (메인 대화만. 하위 에이전트의 도구는 세지 않음) ─────────
const st = {
  lang: 'en' as Lang,
  isOn: true as ClawdIsOn,
  savedSize: undefined as Size | undefined,
  drawChoice: 'auto' as DrawChoice,
  // 꾸미기 방식 (/clawd style), 겨울 이스터에그 (/shave, /rudolph)
  style: 'outfit' as ClawdStyle,
  shave: false,
  rudolph: false,
  autoDraw: 'blocks' as Draw,
  timer: undefined as Timer | undefined,
  action: 'think' as Action,
  actionSince: 0,
  target: '',
  turnStartedAt: 0,
  isTurnRunning: false,
  // 실행 중인 도구 호출들. 여러 개가 함께 돌면 가장 나중에 시작한 것을 보여 줌
  calls: [] as { id: string; action: Action; target: string }[],
  // 정보판: 이번 턴에 쓴 도구 수, 최근 도구(가장 최근 것부터), 받은 토큰
  counts: {} as Partial<Record<Action, number>>,
  recent: [] as string[],
  doneTokens: 0,
  streamChars: 0,
  // 메인 대화가 띄운 하위 에이전트 (id → 상태)
  agents: new Map<string, Helper>(),
}
type Helper = {
  type: string
  description: string
  startedAt: number
  doneAt?: number
  action: Action
  target: string
  calls: number
}
const COUNT_ORDER: Action[] = ['search', 'read', 'edit', 'bash', 'agent', 'walk']
// 받는 중인 응답은 글자 4개를 토큰 1개로 어림잡음 (응답이 끝나면 API가 알려 준 실제 값으로 바뀜)
const CHARS_PER_TOKEN = 4
const tokenText = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n))
// 최근 도구 한 칸: 파일은 이름만, 나머지는 대상 그대로 (너무 길면 자름)
function recentLabel(tool: string, args: Record<string, unknown>): string {
  const action = actionOf(tool)
  if (action === 'walk') return tool.split('__').pop() ?? tool
  const target = targetOf(tool, args).split('/').pop() ?? ''
  const item = target ? `${tool} ${target}` : tool
  return item.length > 32 ? `${item.slice(0, 31)}…` : item
}

const t = () => TEXT[st.lang]
const draw = (): Draw => (st.drawChoice === 'auto' ? st.autoDraw : st.drawChoice)
// 크기를 고른 적 없으면: 반칸 블록은 m(5줄), 색칠한 공백은 s(6줄)로 비슷한 높이
const size = (): Size => st.savedSize ?? (draw() === 'spaces' ? 's' : 'm')
const describe = () => t().describe(t().size[size()], t().draw[draw()] + (st.drawChoice === 'auto' ? t().auto : ''))

const command = () => ({
  name: 'clawd',
  description: t().description,
  argumentHint: '[on | off | s | m | blocks | spaces | auto | style outfit|tint|full|plain]',
  immediate: true as const,
})
const shaveCommand = () => ({ name: 'shave', description: t().shaveDescription, argumentHint: '[on | off]', immediate: true as const })
const rudolphCommand = () => ({ name: 'rudolph', description: t().rudolphDescription, argumentHint: '[on | off]', immediate: true as const })

function setAction(now: number, next: Action, nextTarget: string) {
  if (next !== st.action) st.actionSince = now
  st.action = next
  st.target = nextTarget
}
function startTimer($: EngineInterface) {
  st.timer?.cancel()
  st.timer = $.clock.every(FRAME_MS, () => $.ui.invalidate('ui.render'))
}
function stopTimer() {
  st.timer?.cancel()
  st.timer = undefined
}
async function publish($: EngineInterface) {
  // 사이드바 설정 탭이 켜짐/꺼짐 · 꾸미기 · 겨울 이스터에그를 읽고 버튼으로 바꿈
  await $.state.set({ plugin: 'clawd-buddy', key: 'isOn' } as const, st.isOn).catch(() => {})
  await $.state.set({ plugin: 'clawd-buddy', key: 'style' } as const, st.style).catch(() => {})
  await $.state.set({ plugin: 'clawd-buddy', key: 'shave' } as const, st.shave).catch(() => {})
  await $.state.set({ plugin: 'clawd-buddy', key: 'rudolph' } as const, st.rudolph).catch(() => {})
}
async function setOn($: EngineInterface, want: boolean) {
  st.isOn = want
  await $.store.set('isOn', want)
  await publish($)
  if (!want) stopTimer()
  else if (st.isTurnRunning) startTimer($)
  $.ui.invalidate('ui.render')
}
function helperSet(id: string | undefined, now: number, action: Action, target: string) {
  const ag = id ? st.agents.get(id) : undefined
  if (ag) {
    ag.action = action
    ag.target = target
  }
  return ag
}
// chat-theme이 공개한 팔레트: 이름으로 옷을 고르고, 글자색은 대표색, 몸 색(물들이기 · 풀코디)은 대표색 또는 나 색.
// chat-theme이 없어도 Clawd는 나와야 해서 의존성으로 묶지 않고 직접 읽음. 없으면 꾸밈 없이 주황
type Look = { theme: Theme; accent: string; tint?: number; hasTheme: boolean }
const hexToNumber = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? parseInt(v.slice(1), 16) : undefined)
async function readTheme($: EngineInterface): Promise<Look> {
  try {
    const { value } = (await $.state.get({ plugin: 'chat-theme', key: 'colors' } as any)) as {
      value?: { palette?: unknown; user?: { title?: string }; claude?: { title?: string }; signature?: { title?: string } }
    }
    if (value) {
      const theme = isTheme(value.palette) ? value.palette : 'default'
      const accent = value.signature?.title ?? value.claude?.title ?? ORANGE
      const tint = hexToNumber(BODY_ROLE[theme] === 'user' ? value.user?.title : accent)
      return { theme, accent, tint, hasTheme: true }
    }
  } catch {}
  return { theme: 'default', accent: ORANGE, hasTheme: false }
}
// 지금 보일 모습: 겨울 이스터에그와 몸 색. undefined면 원래 주황 (mono 옷 입기는 흰 회색)
function lookOf(l: Look): { look: WinterLook; body?: number; isGray: boolean } {
  const style = st.style
  const look: WinterLook = l.theme !== 'winter' ? 'santa' : st.rudolph ? 'rudolph' : st.shave ? 'shaved' : 'santa'
  if (style === 'plain' || !l.hasTheme) return { look, isGray: false }
  if (look === 'rudolph') return { look, body: RUDOLPH_BODY, isGray: false }
  const body = style === 'tint' || style === 'full' ? l.tint : undefined
  return { look, body, isGray: l.theme === 'mono' && style !== 'tint' }
}
// /shave · /rudolph 답 끝에 붙일 안내: 지금은 안 보이는 이유
function hiddenWhy(l: Look, isShave: boolean): string {
  if (st.style === 'plain') return t().plainNote
  if (!l.hasTheme || l.theme !== 'winter') return t().winterOnly
  if (isShave && st.rudolph) return t().rudolphHides
  return ''
}
async function setFlag($: EngineInterface, key: 'shave' | 'rudolph', want: boolean) {
  st[key] = want
  await $.store.set(key, want)
  await publish($)
  $.ui.invalidate('ui.render')
}

async function duckIsOn($: EngineInterface): Promise<boolean> {
  const a = await $.state.get({ plugin: 'waddle-duck', key: 'isOn' } as any).catch(() => undefined)
  const b = await $.state.get({ plugin: 'waddle-duck-windows', key: 'isOn' } as any).catch(() => undefined)
  return (a as any)?.value === true || (b as any)?.value === true
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    st.lang = await readLang($)
    await $.command.register(command())
    await $.command.register(shaveCommand())
    await $.command.register(rudolphCommand())
    const info = await $.session.info().catch(() => undefined)
    // 맥 터미널은 반칸 블록이 줄 간격·글꼴에 따라 어긋나서 색칠한 공백으로 그림
    st.autoDraw = info?.platform === 'macos' ? 'spaces' : 'blocks'
    const on0 = await $.store.get('isOn')
    if (typeof on0 === 'boolean') st.isOn = on0
    const s = await $.store.get('size')
    if (isSize(s)) st.savedSize = s
    const d = await $.store.get('draw')
    if (isDrawChoice(d)) st.drawChoice = d
    const sty = await $.store.get('style')
    if (isStyle(sty)) st.style = sty
    st.shave = (await $.store.get('shave')) === true
    st.rudolph = (await $.store.get('rudolph')) === true
    await publish($)
    return next(e)
  })

  on('command.run', { command: 'clawd' }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    if (want === 'on') {
      await setOn($, true)
      return { text: (await duckIsOn($)) ? `${t().turnedOn}\n${t().conflict}` : t().turnedOn }
    }
    if (want === 'off') {
      await setOn($, false)
      return { text: t().turnedOff }
    }
    // 꾸미기: /clawd style <방식>, 방식 이름만 써도 됨 (/clawd tint)
    const styleWant = want.replace(/^style\s*/, '')
    if (want === 'style') return { text: t().styleNow(t().style[st.style]) }
    if (want.startsWith('style ') || isStyle(want)) {
      if (!isStyle(styleWant)) return { text: t().unknown(want) }
      st.style = styleWant
      await $.store.set('style', styleWant)
      await publish($)
      $.ui.invalidate('ui.render')
      const { hasTheme } = await readTheme($)
      const note = !hasTheme && styleWant !== 'plain' ? `\n${t().noTheme}` : ''
      return { text: t().styleChanged(t().style[styleWant]) + note }
    }
    if (isSize(want)) {
      st.savedSize = want
      await $.store.set('size', want)
    } else if (isDrawChoice(want)) {
      st.drawChoice = want
      await $.store.set('draw', want)
    } else if (want === '') {
      return { text: t().now(st.isOn ? describe() : t().off) }
    } else {
      return { text: t().unknown(want) }
    }
    $.ui.invalidate('ui.render')
    return { text: t().changed(describe()) }
  })

  // 겨울 이스터에그: /shave on|off (수염 깎은 산타), /rudolph on|off (루돌프로 변신)
  on('command.run', { command: 'shave' }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    const why = hiddenWhy(await readTheme($), true)
    const withWhy = (text: string) => (why ? `${text}\n${why}` : text)
    if (want === '') return { text: withWhy(t().shaveNow(st.shave)) }
    if (want !== 'on' && want !== 'off') return { text: t().onOff(want, 'shave') }
    await setFlag($, 'shave', want === 'on')
    return { text: withWhy(want === 'on' ? t().shaveOn : t().shaveOff) }
  })
  on('command.run', { command: 'rudolph' }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    const why = hiddenWhy(await readTheme($), false)
    const withWhy = (text: string) => (why ? `${text}\n${why}` : text)
    if (want === '') return { text: withWhy(t().rudolphNow(st.rudolph)) }
    if (want !== 'on' && want !== 'off') return { text: t().onOff(want, 'rudolph') }
    await setFlag($, 'rudolph', want === 'on')
    return { text: withWhy(want === 'on' ? t().rudolphOn : t().rudolphOff) }
  })

  // 오리와 Clawd는 같은 자리(프롬프트 위)에 그려서, 둘 다 켜지면 하나를 꺼 달라고 알림
  on('command.run', { command: 'duck' }, async ($, e, next) => {
    const r = await next(e)
    if (e.args.trim().toLowerCase() === 'on' && st.isOn && typeof r?.text === 'string')
      return { ...r, text: `${r.text}\n${t().conflict}` }
    return r
  })

  // /config에서 언어를 바꾸면 명령 안내와 캡션도 따라감
  on('config.set', async ($, e, next) => {
    const r = await next(e)
    if (e.key === 'language' && !r.deny) {
      st.lang = langOf(e.value)
      await $.command.register(command()).catch(() => {})
      await $.command.register(shaveCommand()).catch(() => {})
      await $.command.register(rudolphCommand()).catch(() => {})
    }
    return r
  })

  on('turn.start', async ($, e, next) => {
    const now = await $.clock.now()
    if (e.agentId) {
      // 에이전트가 다시 일을 받으면(SendMessage 등) 다시 돌아가는 중으로
      const ag = helperSet(e.agentId, now, 'think', '')
      if (ag) ag.doneAt = undefined
      return next(e)
    }
    st.turnStartedAt = now
    st.isTurnRunning = true
    st.calls.length = 0
    st.counts = {}
    st.recent = []
    st.doneTokens = 0
    st.streamChars = 0
    for (const [id, ag] of st.agents) if (ag.doneAt !== undefined) st.agents.delete(id)
    setAction(now, 'think', '')
    if (st.isOn) startTimer($)
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId) {
      const ag = st.agents.get(e.agentId)
      if (ag) ag.doneAt = await $.clock.now()
      return next(e)
    }
    st.isTurnRunning = false
    st.calls.length = 0
    stopTimer()
    $.ui.invalidate('ui.render')
    return next(e)
  })

  // 메인 대화가 하위 에이전트를 띄우면 정보판 아래 줄에 올림 (에이전트 안의 에이전트는 세지 않음)
  on('agent.spawn', async ($, e, next) => {
    const r = await next(e)
    const id = (r as { agentId?: string }).agentId
    if (id && !e.parentAgentId) {
      const now = await $.clock.now().catch(() => 0)
      st.agents.set(id, { type: e.subagentType, description: e.description, startedAt: now, action: 'think', target: '', calls: 0 })
    }
    return r
  })

  // 모델이 응답을 보내는 동안: 생각이면 생각, 글이면 답변, 도구 호출을 쓰기 시작하면 그 도구 동작
  on('turn.step', async function* ($, e, next) {
    if (e.agentId) {
      const ag = st.agents.get(e.agentId)
      if (!ag) return yield* next(e)
      const sub = next(e)
      for (;;) {
        const step = await sub.next()
        if (step.done) return step.value
        const c = step.value
        if (ag.calls === 0 && (c.kind === 'thinking' || c.kind === 'text'))
          helperSet(e.agentId, 0, c.kind === 'text' ? 'write' : 'think', '')
        yield c
      }
    }
    st.streamChars = 0
    const stream = next(e)
    // 도구 인자 JSON 조각을 대상이 나올 때까지만 모음 (index → 모은 글자, null이면 다 찾음)
    const pending = new Map<number, { tool: string; json: string | null }>()
    for (;;) {
      const step = await stream.next()
      if (step.done) {
        const r = step.value
        st.doneTokens += r?.usage?.output_tokens ?? Math.round(st.streamChars / CHARS_PER_TOKEN)
        st.streamChars = 0
        return r
      }
      const c = step.value
      if (c.kind === 'text' || c.kind === 'thinking') st.streamChars += c.text.length
      else if (c.kind === 'input') st.streamChars += c.json.length
      if (st.calls.length === 0) {
        if (c.kind === 'thinking') setAction(await $.clock.now(), 'think', '')
        else if (c.kind === 'text') setAction(await $.clock.now(), 'write', '')
        else if (c.kind === 'tool') {
          pending.set(c.index, { tool: c.name, json: '' })
          setAction(await $.clock.now(), actionOf(c.name), actionOf(c.name) === 'walk' ? targetOf(c.name, {}) : '')
        } else if (c.kind === 'input') {
          const p = pending.get(c.index)
          if (p && p.json !== null) {
            p.json += c.json
            const m = TARGET_KEYS.exec(p.json)
            if (m) {
              let value = m[2]!
              try {
                value = JSON.parse(`"${value}"`)
              } catch {}
              setAction(await $.clock.now(), actionOf(p.tool), targetOf(p.tool, { [m[1]!]: value }))
              p.json = null
            }
          }
        }
      }
      yield c
    }
  })

  // 도구가 실제로 도는 동안 그 동작. 끝나면 남은 호출, 없으면 다시 생각
  on('tool.call', async ($, e, next) => {
    // Clawd 쪽에서 무슨 일이 나도 도구 호출은 막지 않음
    const args = e as unknown as Record<string, unknown>
    if (e.agentId) {
      const ag = helperSet(e.agentId, 0, actionOf(e.tool), targetOf(e.tool, args))
      if (!ag) return next(e)
      ag.calls++
      try {
        return await next(e)
      } finally {
        ag.calls--
        if (ag.calls === 0) helperSet(e.agentId, 0, 'think', '')
      }
    }
    st.counts[actionOf(e.tool)] = (st.counts[actionOf(e.tool)] ?? 0) + 1
    st.recent = [recentLabel(e.tool, args), ...st.recent].slice(0, 12)
    const id = typeof args.tool_use_id === 'string' ? args.tool_use_id : `${e.tool}-${st.calls.length}`
    const entry = { id, action: actionOf(e.tool), target: targetOf(e.tool, args) }
    st.calls.push(entry)
    setAction(await $.clock.now().catch(() => 0), entry.action, entry.target)
    try {
      return await next(e)
    } finally {
      const i = st.calls.indexOf(entry)
      if (i >= 0) st.calls.splice(i, 1)
      const last = st.calls[st.calls.length - 1]
      setAction(await $.clock.now().catch(() => 0), last?.action ?? 'think', last?.target ?? '')
    }
  })

  const isShowing = (e: { surface: string; props: { isWorking: boolean; hasSurvey: boolean } }) =>
    st.isOn && e.surface === 'terminal' && e.props.isWorking && !e.props.hasSurvey

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // 작업 중이 아니면 쉼. 터미널(CLI)에서만 그리고, 데스크톱 앱·VS Code·모바일에서는 그리지 않음
    if (!isShowing(e)) return next(e)
    const ui = $.ui.resolve(e)
    if (!('Raster' in ui)) return next(e)
    const { Box, Text, Raster } = ui
    const tx = t()

    // 오리도 켜져 있으면 Clawd 대신 안내 한 줄 (오리는 그대로 걸음)
    const palette = await readTheme($)
    const { theme, accent } = palette
    if (await duckIsOn($)) {
      return (
        <Text wrap="truncate-end" color={accent}>
          {tx.conflict}
        </Text>
      )
    }

    const now = await $.clock.now()
    const cols = e.props.bodyColumns
    const frame = Math.floor(now / FRAME_MS)
    const blink = frame % BLINK_EVERY === BLINK_EVERY - 1
    const tick = Math.max(0, Math.floor((now - st.actionSince) / FRAME_MS))
    const { look, body, isGray } = lookOf(palette)
    const style: Style = palette.hasTheme ? st.style : 'plain'
    const scene = toCells(dress(sceneAt(size(), st.action, tick, blink), size(), theme, frame, style, look), draw(), cols, isGray, body)

    // 1줄: 지금 하는 일 · 대상 · 경과 시간 · 받은 토큰
    for (const [id, ag] of st.agents) if (ag.doneAt !== undefined && now - ag.doneAt > AGENT_LINGER_MS) st.agents.delete(id)
    const helpers = [...st.agents.values()]
    const running = helpers.filter(ag => ag.doneAt === undefined).length
    const target = st.action === 'agent' && running > 0 ? tx.agents(running) : st.target
    const tokens = st.doneTokens + Math.round(st.streamChars / CHARS_PER_TOKEN)
    const meta = ` · ${elapsedText(now - (st.turnStartedAt || now))}${tokens > 0 ? ` · ↓ ${tokenText(tokens)} tokens` : ''}`
    // 2줄: 이번 턴에 쓴 도구 수, 3줄: 최근 도구
    const counts = COUNT_ORDER.filter(a => st.counts[a]).map(a => `${tx.count[a]} ${st.counts[a]}`)

    const beside = cols - scene.columns - 2 >= MIN_BOARD
    const boardWidth = beside ? cols - scene.columns - 2 : cols
    const board = [
      <Text key="now" wrap="truncate-end">
        <Text color={accent}>{tx.label[st.action]}</Text>
        {target ? `  ${target}` : ''}
        <Text dimColor>{meta}</Text>
      </Text>,
      <Text key="turn" wrap="truncate-end">
        <Text dimColor>{tx.thisTurn}</Text>
        {counts.length ? counts.join(' · ') : <Text dimColor>{tx.noTools}</Text>}
      </Text>,
      <Text key="recent" wrap="truncate-end">
        <Text dimColor>{tx.recent}</Text>
        {st.recent.length ? st.recent.join(' · ') : <Text dimColor>-</Text>}
      </Text>,
    ]

    // 4~5줄: 하위 에이전트마다 작은 Clawd + 종류·설명 / 지금 하는 일. 들어가지 않는 만큼은 +N
    const miniRows = draw() === 'spaces' ? 4 : 2
    const agentsBeside = beside && scene.rows >= board.length + miniRows
    const areaWidth = agentsBeside ? boardWidth : cols
    let slots = Math.max(1, Math.floor(areaWidth / AGENT_SLOT))
    if (helpers.length > slots) slots = Math.max(1, Math.floor((areaWidth - 4) / AGENT_SLOT))
    const shown = helpers.slice(0, slots)
    const agentRow =
      shown.length > 0 ? (
        <Box key="agents" flexDirection="row">
          {shown.map((ag, i) => {
            const done = ag.doneAt !== undefined
            const mini = toCells(dressMini(miniAt(frame + i * 2, done, blink), done), draw(), AGENT_SLOT, isGray, body)
            const secs = elapsedText((ag.doneAt ?? now) - ag.startedAt)
            return (
              <Box key={`a${i}`} flexDirection="row" width={AGENT_SLOT}>
                <Raster key={`agent-${i}`} columns={mini.columns} rows={mini.rows} cells={mini.cells} />
                <Box flexDirection="column" marginLeft={1} width={AGENT_SLOT - mini.columns - 2}>
                  <Text wrap="truncate-end">
                    {done ? <Text dimColor>{ag.type}</Text> : <Text color={accent}>{ag.type}</Text>}
                    <Text dimColor>{ag.description ? ` ${ag.description}` : ''}</Text>
                  </Text>
                  {done ? (
                    <Text wrap="truncate-end">
                      <Text color={GREEN}>✓</Text>
                      <Text dimColor>{` ${tx.done} · ${secs}`}</Text>
                    </Text>
                  ) : (
                    <Text wrap="truncate-end">
                      {tx.label[ag.action]}
                      {ag.target ? ` ${ag.target}` : ''}
                      <Text dimColor>{` · ${secs}`}</Text>
                    </Text>
                  )}
                </Box>
              </Box>
            )
          })}
          {helpers.length > shown.length ? <Text dimColor>{` +${helpers.length - shown.length}`}</Text> : null}
        </Box>
      ) : null

    const clawd = <Raster key="clawd" columns={scene.columns} rows={scene.rows} cells={scene.cells} />
    if (!beside) {
      return (
        <Box flexDirection="column">
          {clawd}
          <Box flexDirection="column" width={boardWidth}>
            {board}
          </Box>
          {agentRow}
        </Box>
      )
    }
    return (
      <Box flexDirection="column">
        <Box flexDirection="row">
          {clawd}
          <Box flexDirection="column" marginLeft={2} width={boardWidth}>
            {board}
            {agentsBeside ? agentRow : null}
          </Box>
        </Box>
        {agentsBeside ? null : agentRow}
      </Box>
    )
  })
}
