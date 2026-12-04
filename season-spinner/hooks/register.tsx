import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Season } from '../types'

// ── Settings · 설정 ──────────────────────────────────────
// How often the band moves one cell (ms); the star changes on the same beat
// 띠가 한 칸 움직이는 간격(ms). 별표도 같은 박자로 바뀜
const FRAME_MS = 100
// Band width (characters): strong color in the middle, soft color on each edge
// 띠 폭(글자 수): 가운데는 진한 계절 색, 양 끝 한 칸은 옅은 계절 색
const BAND = 3
// Star frames. ✳ (U+2733) draws as a green emoji on Windows terminals, so * is used instead
// 별표 프레임: 커졌다 작아졌다. ✳(U+2733)는 Windows 터미널에서 초록 이모지(✳️)로 그려져서 * 로 씀
const GLYPHS = ['·', '✢', '*', '✶', '✻', '✽', '✻', '✶', '*', '✢']

// 계절 색: chat-theme이 없을 때만 씀 (main 띠 가운데, soft 띠 가장자리)
type Tone = { main: string; soft: string }
const SEASONS: Record<Season, Tone> = {
  // 벚꽃 연분홍
  spring: { main: '#f7a8c4', soft: '#8b6371' },
  // 바다 파랑
  summer: { main: '#3fa7e0', soft: '#2f637f' },
  // 단풍 빨강
  autumn: { main: '#d9453b', soft: '#7c322d' },
  // 얼음 하늘색
  winter: { main: '#a8d8f0', soft: '#637b87' },
}
// 3~5월 봄, 6~8월 여름, 9~11월 가을, 12~2월 겨울 (chat-theme auto와 같은 기준)
const seasonOf = (ms: number): Season => {
  const m = new Date(ms).getMonth() + 1
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'
}

const isOn = atom({ plugin: 'season-spinner', key: 'isOn' } as const, true)
const tick = atom({ plugin: 'season-spinner', key: 'tick' } as const, 0)

// chat-theme이 있으면 그 팔레트가 공개한 대표색(signature, 예전 chat-theme이면 Claude 색)을 그대로 쓰고,
// 없으면 날짜로 지금 계절 색. 팔레트 이름으로 색을 고르지 않으므로 chat-theme에 팔레트가 늘어도 여기는 안 고쳐도 됨.
// 그리는 중에 읽으므로 /theme-chat 으로 바꾸면 스피너 색도 바로 바뀜.
// chat-theme이 없어도 스피너는 떠야 해서 의존성으로 묶지 않고 직접 읽음
type ChatTone = { title?: unknown; border?: unknown }
async function currentLook($: EngineInterface): Promise<{ name: string; tone: Tone }> {
  try {
    const { value } = (await $.state.get({ plugin: 'chat-theme', key: 'colors' } as any)) as {
      value?: { palette?: unknown; claude?: ChatTone; signature?: ChatTone }
    }
    const t = value?.signature ?? value?.claude
    if (typeof t?.title === 'string' && typeof t?.border === 'string')
      return { name: typeof value?.palette === 'string' ? value.palette : '', tone: { main: t.title, soft: t.border } }
  } catch {}
  const season = seasonOf(await $.clock.now())
  return { name: season, tone: SEASONS[season] }
}

// 띠 안에 있는 글자인지: 0 = 밖, 1 = 가장자리, 2 = 가운데
function bandLevel(index: number, t: number, length: number): 0 | 1 | 2 {
  const span = length + 2 * BAND
  const head = (t % span) - BAND
  if (index < head || index >= head + BAND) return 0
  return index === head || index === head + BAND - 1 ? 1 : 2
}

const glyphAt = (t: number) => GLYPHS[t % GLYPHS.length]!

// 엔진 스피너와 같은 모양: 14s · 1m 4s · 1h 2m
const elapsedText = (ms: number) => {
  const sec = Math.max(0, Math.floor(ms / 1000))
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ${sec % 60}s`
  return `${Math.floor(min / 60)}h ${min % 60}m`
}
const tokenText = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n))
// 받는 중인 응답은 글자 4개를 토큰 1개로 어림잡음 (응답이 끝나면 API가 알려 준 실제 값으로 바뀜)
const CHARS_PER_TOKEN = 4

// 지금 요청(메인 대화 한 턴)의 기록. 엔진 줄 대신 직접 그리므로 시간·토큰·생각 시간을 직접 셈
const live = {
  ticker: null as { cancel(): void } | null,
  startedAt: null as number | null,
  doneTokens: 0,
  streamChars: 0,
  thinkingSince: null as number | null,
  thoughtMs: 0,
}
function resetLive() {
  live.startedAt = null
  live.doneTokens = 0
  live.streamChars = 0
  live.thinkingSince = null
  live.thoughtMs = 0
}
function stopTicker() {
  live.ticker?.cancel()
  live.ticker = null
}
// 작업하는 동안만 0.1초마다 박자를 셈: 띠·별표가 움직이고 시간·토큰이 새로 그려짐
async function startTicker($: EngineInterface) {
  if (live.startedAt === null) live.startedAt = await $.clock.now()
  if (live.ticker) return
  live.ticker = $.clock.every(FRAME_MS, () => {
    void update($, tick, n => (n + 1) % 1_000_000).catch(() => {})
  })
}
function endThinking(now: number) {
  if (live.thinkingSince !== null) {
    live.thoughtMs += now - live.thinkingSince
    live.thinkingSince = null
  }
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
    description: '계절 스피너: /season-spinner on|off',
    turnedOn: '계절 스피너를 켰어요.',
    turnedOff: '계절 스피너를 껐어요. 원래 스피너로 돌아가요.',
    seasons: { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울', default: 'Claude 주황', mono: '무채색' } as Record<string, string>,
    status: (on: boolean, season: string) => `계절 스피너: ${on ? '켜짐' : '꺼짐'} · 지금 ${season} 색. /season-spinner on · off`,
  },
  en: {
    description: 'Season spinner: /season-spinner on|off',
    turnedOn: 'Season spinner is on.',
    turnedOff: 'Season spinner is off. Back to the original spinner.',
    seasons: { spring: 'spring', summer: 'summer', autumn: 'autumn', winter: 'winter', default: 'Claude orange', mono: 'mono' } as Record<string, string>,
    status: (on: boolean, season: string) => `Season spinner: ${on ? 'on' : 'off'} · ${season} colors now. /season-spinner on · off`,
  },
}
let lang: Lang = 'en'
const command = () => ({
  name: 'season-spinner',
  description: TEXT[lang].description,
  argumentHint: '[on | off]',
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    lang = await readLang($)
    await $.command.register(command())
    const saved = await $.store.get('isOn')
    if (typeof saved === 'boolean') await update($, isOn, () => saved)
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      resetLive()
      await startTicker($)
    }
    return next(e)
  })
  on('turn.complete', async ($, e, next) => {
    if (!e.agentId) {
      stopTicker()
      resetLive()
    }
    return next(e)
  })

  // 응답이 들어오는 동안 글자 수로 토큰을 어림잡고, 생각(thinking)한 시간을 잼.
  // 서브에이전트의 응답은 세지 않음 (엔진 스피너도 메인 대화만 셈)
  on('turn.step', async function* ($, e, next) {
    if (e.agentId) return yield* next(e)
    live.streamChars = 0
    // 조각을 하나씩 넘기면서 세고, 다 끝나면 응답 결과(실제 출력 토큰)를 받음
    const stream = next(e)
    for (;;) {
      const step = await stream.next()
      if (step.done) {
        endThinking(await $.clock.now())
        const r = step.value
        live.doneTokens += r?.usage?.output_tokens ?? Math.round(live.streamChars / CHARS_PER_TOKEN)
        live.streamChars = 0
        return r
      }
      const c = step.value
      const kind = (c as { kind?: string }).kind
      if (kind === 'thinking') {
        if (live.thinkingSince === null) live.thinkingSince = await $.clock.now()
        live.streamChars += (c as { text: string }).text.length
      } else if (kind === 'text' || kind === 'input') {
        endThinking(await $.clock.now())
        live.streamChars += kind === 'text' ? (c as { text: string }).text.length : (c as { json: string }).json.length
      }
      yield c
    }
  })

  on('command.run', { command: 'season-spinner' }, async ($, e) => {
    const arg = (e.args ?? '').trim().toLowerCase()
    if (arg === 'on' || arg === 'off') {
      const want = arg === 'on'
      await update($, isOn, () => want)
      await $.store.set('isOn', want)
      return { text: want ? TEXT[lang].turnedOn : TEXT[lang].turnedOff }
    }
    const { name } = await currentLook($)
    return { text: TEXT[lang].status(await read($, isOn), TEXT[lang].seasons[name] ?? name) }
  })

  // /config에서 언어를 바꾸면 명령 안내도 따라감
  on('config.set', async ($, e, next) => {
    const r = await next(e)
    if (e.key === 'language' && !r.deny) {
      lang = langOf(e.value)
      await $.command.register(command()).catch(() => {})
    }
    return r
  })

  // 엔진 스피너 줄 대신 한 줄을 통째로 직접 그림:
  // 계절 색 별표 · 계절 색 띠가 지나가는 단어 · 계절 색 (시간 · ↓ 토큰 · thought for)
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || !(await read($, isOn))) return next(e)
    const { Text } = $.ui.resolve(e)
    const t = await read($, tick)
    const { tone } = await currentLook($)
    const now = await $.clock.now()
    // 턴 밖에서 스피너가 뜨는 경우(압축 등)에도 시간이 흐르게
    if (live.startedAt === null || !live.ticker) await startTicker($)
    const said = e.props.message ?? e.props.word
    // 엔진처럼: 이미 …로 끝나면 suffix를 또 붙이지 않음
    const text = said + (said.endsWith('…') ? '' : e.props.suffix)
    const chars = Array.from(text)
    const tokens = live.doneTokens + Math.round(live.streamChars / CHARS_PER_TOKEN)
    const thinkingNow = live.thinkingSince !== null
    const thought = live.thoughtMs + (thinkingNow ? now - (live.thinkingSince ?? now) : 0)
    // 괄호 안 조각들: 숫자는 진한 계절 색, 나머지는 옅은 계절 색
    const parts: { label: string; value: string }[] = [{ label: '', value: elapsedText(now - (live.startedAt ?? now)) }]
    if (tokens > 0) parts.push({ label: '↓ ', value: `${tokenText(tokens)} tokens` })
    if (thinkingNow) parts.push({ label: '', value: 'thinking' })
    else if (thought >= 1000) parts.push({ label: 'thought for ', value: elapsedText(thought) })
    return (
      <Text>
        <Text color={tone.main}>{glyphAt(t)}</Text>
        <Text> </Text>
        {chars.map((ch, i) => {
          const level = bandLevel(i, t, chars.length)
          return level === 2 ? (
            <Text key={`w${i}`} color={tone.main} bold>
              {ch}
            </Text>
          ) : level === 1 ? (
            <Text key={`w${i}`} color={tone.main}>
              {ch}
            </Text>
          ) : (
            <Text key={`w${i}`} color={tone.soft}>
              {ch}
            </Text>
          )
        })}
        <Text color={tone.soft}> (</Text>
        {parts.map((p, i) => (
          <Text key={`p${i}`}>
            {i > 0 && <Text color={tone.soft}> · </Text>}
            {p.label !== '' && <Text color={tone.soft}>{p.label}</Text>}
            <Text color={tone.main}>{p.value}</Text>
          </Text>
        ))}
        <Text color={tone.soft}>)</Text>
      </Text>
    )
  })
}
