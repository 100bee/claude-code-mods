import type { EngineInterface, Register } from 'claude-code'

// ── 색 ────────────────────────────────────────────────────
// 게이지는 Claude 쪽 색으로 채우고, 다 끝나면 내 쪽 색으로 바뀐다.
//   fill: 채워진 칸, track: 남은 칸 바탕(같은 색을 배경 쪽으로 흐리게), done: 다 끝났을 때
// chat-theme이 있으면 공개한 색(claude · user)을 그대로 쓰고, 없을 때만 아래 계절 색을 날짜로 고른다.
type Season = 'spring' | 'summer' | 'autumn' | 'winter'
type Tone = { fill: string; track: string; done: string }
const SEASONS: Record<Season, Tone> = {
  // 벚꽃 연분홍으로 차오르다가 새싹 연두로 완료
  spring: { fill: '#f7a8c4', track: '#8b6371', done: '#9fd67a' },
  // 바다 파랑으로 차오르다가 해바라기 노랑으로 완료
  summer: { fill: '#3fa7e0', track: '#2f637f', done: '#ffd23f' },
  // 낙엽 갈색으로 차오르다가 단풍 빨강으로 완료
  autumn: { fill: '#b5835a', track: '#6a513c', done: '#d9453b' },
  // 얼음 하늘색으로 차오르다가 눈 흰색으로 완료
  winter: { fill: '#a8d8f0', track: '#637b87', done: '#e8eef2' },
}
// 3~5월 봄, 6~8월 여름, 9~11월 가을, 12~2월 겨울 (chat-theme auto와 같은 기준)
const seasonOf = (ms: number): Season => {
  const m = new Date(ms).getMonth() + 1
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'
}

// 팔레트 이름으로 색을 고르지 않으므로 chat-theme에 팔레트가 늘어도 여기는 안 고쳐도 된다.
// 그리는 중에 읽으므로 /theme-chat 으로 바꾸면 게이지도 다시 그려진다.
// chat-theme이 없어도 게이지는 떠야 해서 의존성으로 묶지 않고 직접 읽는다.
type ChatTone = { title?: unknown; border?: unknown }
const isTone = (t: ChatTone | undefined): t is { title: string; border: string } =>
  typeof t?.title === 'string' && typeof t?.border === 'string'
async function currentTone($: EngineInterface): Promise<Tone> {
  try {
    const { value } = (await $.state.get({ plugin: 'chat-theme', key: 'colors' } as any)) as {
      value?: { claude?: ChatTone; user?: ChatTone }
    }
    const { claude, user } = value ?? {}
    if (isTone(claude) && isTone(user)) return { fill: claude.title, track: claude.border, done: user.title }
  } catch {}
  return SEASONS[seasonOf(await $.clock.now())]
}

// ── Gauge · 게이지 ────────────────────────────────────────
// Gauge width in cells · 게이지 칸 수
const WIDTH = 12
// 한 칸을 8단계로 나눠 채운다 (1/8칸 ~ 7/8칸)
const EIGHTHS = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉']
// Don't draw the gauge when the status line is narrower than this
// 상태줄이 이보다 좁으면 게이지를 그리지 않는다
const MIN_COLUMNS = 30

export function cells(ratio: number, width = WIDTH) {
  const r = Math.max(0, Math.min(1, ratio))
  let full = Math.floor(r * width)
  let part = Math.round((r * width - full) * 8)
  if (part === 8) {
    full += 1
    part = 0
  }
  return { full, part: EIGHTHS[part]!, rest: width - full - (part ? 1 : 0) }
}

// ── 할 일 목록 추적 ───────────────────────────────────────
// TodoWrite: 매번 목록 전체가 옴 → 그대로 바꿔 끼움
// TaskCreate / TaskUpdate: 하나씩 옴 → id별 상태를 모음 (지운 작업은 전체 수에서 뺌)
type Status = string
type Progress = { done: number; total: number }

// TaskCreate 결과에서 작업 id 찾기. 결과가 객체로 오든 "Task #3 created successfully: …" 글로 오든 읽는다.
export function createdId(result: unknown): string | null {
  const r = (result as { result?: unknown } | undefined)?.result
  if (r && typeof r === 'object') {
    const o = r as { task?: { id?: unknown }; id?: unknown; taskId?: unknown }
    const id = o.task?.id ?? o.taskId ?? o.id
    if (typeof id === 'string' || typeof id === 'number') return String(id)
  }
  const text = typeof r === 'string' ? r : JSON.stringify(r ?? '')
  const m = /Task #?([\w-]+) created/.exec(text)
  return m ? m[1]! : null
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
    description: '홋치 게이지: /hotchi on|off',
    state: (on: boolean) => (on ? '켜져 있음' : '꺼져 있음'),
    now: (state: string, options: string) => `홋치 게이지는 지금 ${state}이에요. ${options}`,
    unknown: (want: string, options: string) => `'${want}'는 없는 옵션이에요. ${options}`,
    changed: (on: boolean) => `홋치 게이지를 ${on ? '켰어요' : '껐어요'}`,
    done: '  ✓ 완료',
  },
  en: {
    description: 'Hotchi gauge: /hotchi on|off',
    state: (on: boolean) => (on ? 'on' : 'off'),
    now: (state: string, options: string) => `Hotchi gauge is ${state}. ${options}`,
    unknown: (want: string, options: string) => `'${want}' isn't an option. ${options}`,
    changed: (on: boolean) => `Hotchi gauge turned ${on ? 'on' : 'off'}`,
    done: '  ✓ Done',
  },
}

export const register: Register = on => {
  let lang: Lang = 'en'
  const t = () => TEXT[lang]
  const command = () => ({ name: 'hotchi', description: t().description, immediate: true as const })
  let isOn = true
  let mode: 'todo' | 'task' | null = null
  let todos: Status[] = []
  let tasks = new Map<string, Status>()
  let seq = 0

  const reset = () => {
    mode = null
    todos = []
    tasks = new Map()
  }
  const progress = (): Progress | null => {
    const list = mode === 'todo' ? todos : mode === 'task' ? [...tasks.values()].filter(s => s !== 'deleted') : []
    if (!list.length) return null
    return { done: list.filter(s => s === 'completed').length, total: list.length }
  }
  const isFinished = () => {
    const p = progress()
    return p !== null && p.done === p.total
  }

  const OPTIONS = '/hotchi on, /hotchi off'

  on('session.start', async ($, e, next) => {
    lang = await readLang($)
    await $.command.register(command())
    const savedOn = await $.store.get('isOn')
    if (typeof savedOn === 'boolean') isOn = savedOn
    // 사이드바 설정 탭이 켜짐/꺼짐을 읽음
    await $.state.set({ plugin: 'hotchi-gauge', key: 'isOn' } as const, isOn).catch(() => {})
    reset()
    return next(e)
  })

  // /clear, /resume 하면 다른 대화라 비움
  on('classic.SessionStart', { source: ['clear', 'resume'] }, async ($, e, next) => {
    reset()
    $.ui.invalidate('ui.render')
    return next(e)
  }).catch(($, e, next) => next(e))

  // 다 끝난 목록은 다음 요청을 보낼 때 치운다 (그 전까지는 ✓ 완료를 보여줌)
  on('turn.start', async ($, e, next) => {
    if (isFinished()) {
      reset()
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('command.run', { command: 'hotchi' }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    if (!want) return { text: t().now(t().state(isOn), OPTIONS) }
    if (want !== 'on' && want !== 'off') return { text: t().unknown(want, OPTIONS) }
    isOn = want === 'on'
    await $.store.set('isOn', isOn)
    // 사이드바 설정 탭이 켜짐/꺼짐을 읽음
    await $.state.set({ plugin: 'hotchi-gauge', key: 'isOn' } as const, isOn).catch(() => {})
    $.ui.invalidate('ui.render')
    return { text: t().changed(isOn) }
  })

  // /config에서 언어를 바꾸면 바로 따라감
  on('config.set', async ($, e, next) => {
    const r = await next(e)
    if (e.key === 'language' && !r.deny) {
      lang = langOf(e.value)
      await $.command.register(command()).catch(() => {})
      $.ui.invalidate('ui.render')
    }
    return r
  })

  // 도구 실행은 절대 막지 않음: 셈하다 실패해도 결과는 그대로 돌려주고, 훅이 깨지면 .catch가 그냥 넘김
  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    try {
      const args = e as unknown as Record<string, unknown>
      // 서브에이전트가 만든 할 일 목록은 세지 않음
      if (args.agentId) return result
      if (result.isError || ('deny' in result && result.deny)) return result
      const tool = String(e.tool)
      let changed = false

      if (tool === 'TodoWrite' && Array.isArray(args.todos)) {
        mode = 'todo'
        todos = (args.todos as { status?: unknown }[]).map(t => String(t?.status ?? 'pending'))
        changed = true
      } else if (tool === 'TaskCreate') {
        // 앞 묶음이 다 끝난 뒤 새로 만들면 새 묶음으로 처음부터 셈
        if (mode !== 'task' || isFinished()) tasks = new Map()
        mode = 'task'
        // id를 못 찾으면 Claude Code처럼 1, 2, 3… 순서로 매김
        tasks.set(createdId(result) ?? String(++seq), 'pending')
        changed = true
      } else if (tool === 'TaskUpdate' && args.taskId != null && typeof args.status === 'string') {
        mode = 'task'
        tasks.set(String(args.taskId), args.status)
        changed = true
      }

      if (changed) $.ui.invalidate('ui.render')
    } catch {}
    return result
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    // 터미널에서만 그림. 할 일 목록이 없으면 %를 지어내지 않고 원래 상태줄 그대로
    const p = progress()
    if (!isOn || e.surface !== 'terminal' || p === null) return next(e)
    if ((e.props.columns ?? 80) < MIN_COLUMNS) return next(e)

    const theirs = await next(e)
    const { Box, Text } = $.ui.resolve(e)
    const tone = await currentTone($)
    const isDone = p.done === p.total
    const { full, part, rest } = cells(p.done / p.total)

    // 채운 칸 → 1/8칸 단위 끝 칸(남은 칸 바탕 위) → 남은 칸 → 숫자. 빈 Text는 만들지 않음
    const parts = []
    if (full) parts.push(<Text color={isDone ? tone.done : tone.fill}>{'█'.repeat(full)}</Text>)
    if (part)
      parts.push(
        <Text color={tone.fill} backgroundColor={tone.track}>
          {part}
        </Text>,
      )
    if (rest) parts.push(<Text backgroundColor={tone.track}>{' '.repeat(rest)}</Text>)
    parts.push(
      isDone ? (
        <Text color={tone.done} bold>
          {t().done}
        </Text>
      ) : (
        <Text>{`  ${Math.round((p.done / p.total) * 100)}%`}</Text>
      ),
    )
    const gauge = <Text wrap="truncate-end">{parts}</Text>

    // 원래 상태줄(statusLine 설정이 있으면 그 글)이 있으면 그 오른쪽에 붙임
    if (!e.props.text) return gauge
    return (
      <Box flexDirection="row">
        {theirs}
        <Text>{'  '}</Text>
        {gauge}
      </Box>
    )
  })
}
