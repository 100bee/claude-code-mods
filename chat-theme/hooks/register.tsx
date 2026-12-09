import type { EngineInterface, Register } from 'claude-code'

// ── Palettes (picked with /theme-chat) · 팔레트 ───────────
// To add a palette, add it to PALETTES (and PROMPT_COLOR below). Other mods follow the colors
// chat-theme publishes (see types/index.d.ts), so they need no change.
// title: strong title color, border: the same color mixed 50% toward the background
// 새 팔레트는 PALETTES(와 아래 PROMPT_COLOR)에만 넣으면 됨. 다른 mod는 공개한 색을 따라가서 안 고쳐도 됨.
// title: 제목 글자색(진하게), border: 테두리·선 색(같은 색을 배경 쪽으로 50% 섞어 흐리게)
// 테두리를 흐리게 두면 상자가 덜 시끄럽고 제목만 눈에 들어온다.
// default(기본값) + 사계절 팔레트. 사계절끼리는 색이 겹치지 않게 골랐다
// (예전 sunset·forest·mono·catppuccin·dracula·nord는 겹쳐서 지움, ocean은 default로 이름만 바꿈).
// mono(무채색)는 0.4.0에 다시 넣음: 나 회색 / Claude 흰색이라 겨울(나 흰색 / Claude 하늘색)과 안 겹침.
type PaletteName = 'default' | 'spring' | 'summer' | 'autumn' | 'winter' | 'mono'
type Tone = { title: string; border: string }
// signature: 이 팔레트의 대표색 (스피너처럼 색 하나만 쓰는 mod용). 기본은 Claude 쪽, 'user'면 내 쪽 색
type Palette = { user: Tone; claude: Tone; signature?: 'user' }
const PALETTES: Record<PaletteName, Palette> = {
  // 나: 하늘색 / Claude: 주황 (Claude 브랜드 색에 가까움). 예전 이름 ocean
  default: {
    user: { title: '#5ec8f2', border: '#3e7388' },
    claude: { title: '#d97757', border: '#7b4a3a' },
  },
  // 나: 새싹 연두 / Claude: 벚꽃 연분홍
  spring: {
    user: { title: '#9fd67a', border: '#5f7a4c' },
    claude: { title: '#f7a8c4', border: '#8b6371' },
  },
  // 나: 해바라기 노랑 / Claude: 바다 파랑
  summer: {
    user: { title: '#ffd23f', border: '#8f782f' },
    claude: { title: '#3fa7e0', border: '#2f637f' },
  },
  // 나: 단풍 빨강 / Claude: 낙엽 갈색 (은행 노랑은 여름 해바라기와 겹쳐서 갈색으로)
  autumn: {
    user: { title: '#d9453b', border: '#7c322d' },
    claude: { title: '#b5835a', border: '#6a513c' },
    // 낙엽 갈색은 default 주황과 비슷해서 대표색은 단풍 빨강
    signature: 'user',
  },
  // 나: 눈 흰색 / Claude: 얼음 하늘색 (밝은 배경 터미널에선 흰색이 흐리게 보일 수 있음)
  winter: {
    user: { title: '#e8eef2', border: '#838688' },
    claude: { title: '#a8d8f0', border: '#637b87' },
  },
  // 무채색: 나 회색 / Claude 흰색, 테두리는 어두운 회색
  mono: {
    user: { title: '#9aa0a6', border: '#4a4e55' },
    claude: { title: '#f2f2f2', border: '#5a5e66' },
  },
}
const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[]
const isPalette = (v: unknown): v is PaletteName => typeof v === 'string' && v in PALETTES
// 'auto': 날짜로 지금 계절을 고름. 3~5월 봄, 6~8월 여름, 9~11월 가을, 12~2월 겨울
type Choice = PaletteName | 'auto'
const isChoice = (v: unknown): v is Choice => v === 'auto' || isPalette(v)
const seasonOf = (ms: number): PaletteName => {
  const m = new Date(ms).getMonth() + 1
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'
}

// ── 감싸는 방식 ───────────────────────────────────────────
// box:  둥근 상자. 제목은 상자 안 첫 줄 (기본값)
// line: 위아래 색 줄만 그림 (본문 폭을 줄이지 않고, 복사할 때 테두리 문자가 섞이지 않음)
type Style = 'line' | 'box'
const isStyle = (v: unknown): v is Style => v === 'line' || v === 'box'

// ── 언어 ──────────────────────────────────────────────────
// Claude Code 설정(/config → Language)을 따라감: 한국어면 ko, 그 밖(비어 있음 포함)은 en
type Lang = 'ko' | 'en'
const langOf = (v: unknown): Lang => (typeof v === 'string' && /^\s*(ko|kor|korean|한국)/i.test(v) ? 'ko' : 'en')
async function readLang($: EngineInterface): Promise<Lang> {
  const rows = await $.config.list().catch(() => [])
  return langOf(rows.find(r => r.key === 'language')?.value)
}

const TITLE: Record<Lang, { user: string; claude: string }> = {
  ko: { user: '나', claude: 'Claude' },
  en: { user: 'You', claude: 'Claude' },
}
// Columns to leave free at the right edge (Claude Code's own message margin).
// If line ends wrap onto the next line, raise this by 1-2.
// 창 너비에서 뺄 칸 수. Claude Code가 메시지 앞에 붙이는 여백만큼 둔다.
// 줄 끝이 다음 줄로 넘어가 보이면 이 값을 1~2 늘리면 된다.
const GUTTER = 2
const MIN_WIDTH = 20

// 터미널에서 실제로 차지하는 칸 수. 한글·한자·전각·이모지는 2칸.
// (String.length는 '나'를 1로 세서, 예전 line 방식에서 '나' 쪽 윗줄이 한 칸 길게 나왔다)
const isWide = (cp: number) =>
  (cp >= 0x1100 && cp <= 0x115f) ||
  (cp >= 0x2e80 && cp <= 0xa4cf) ||
  (cp >= 0xac00 && cp <= 0xd7a3) ||
  (cp >= 0xf900 && cp <= 0xfaff) ||
  (cp >= 0xfe30 && cp <= 0xfe4f) ||
  (cp >= 0xff00 && cp <= 0xff60) ||
  (cp >= 0xffe0 && cp <= 0xffe6) ||
  (cp >= 0x1f300 && cp <= 0x1faff) ||
  (cp >= 0x20000 && cp <= 0x3fffd)
const displayWidth = (s: string) => {
  let w = 0
  for (const ch of s) w += isWide(ch.codePointAt(0) ?? 0) ? 2 : 1
  return w
}

// 고른 팔레트 색을 공개: 다른 mod는 팔레트 이름 대신 이 색(역할)만 쓰면 된다.
// 그래서 팔레트를 새로 만들 때 chat-theme만 고치면 된다 (types/index.d.ts 참고)
// isOn 도 공개: 사이드바 설정 탭이 켜짐/꺼짐을 보고 켜기·끄기 버튼 하나만 보여 줌
// style 도 공개: 사이드바 설정 탭이 지금 대화 모양(상자 · 위아래 줄)을 강조
async function publishColors($: EngineInterface, palette: PaletteName, isOn: boolean, style: Style) {
  const p = PALETTES[palette]
  const signature = p.signature === 'user' ? p.user : p.claude
  await $.state
    .set({ plugin: 'chat-theme', key: 'colors' } as const, { palette, user: p.user, claude: p.claude, signature })
    .catch(() => {})
  await $.state.set({ plugin: 'chat-theme', key: 'isOn' } as const, isOn).catch(() => {})
  await $.state.set({ plugin: 'chat-theme', key: 'style' } as const, style).catch(() => {})
}

// Prompt line color per palette, set with Claude Code's /color (current conversation only).
// 입력칸 위아래 줄 색: 엔진의 /color 명령으로 바꾼다 (지금 대화에만 적용).
// /color는 정해진 이름 색만 받음: red blue green yellow purple orange pink cyan default
const PROMPT_COLOR: Record<PaletteName, string> = {
  default: 'orange',
  spring: 'pink',
  summer: 'blue',
  autumn: 'default',
  winter: 'default',
  // 회색·흰색 이름 색이 없어서 기본색(회색 줄)
  mono: 'default',
}
async function applyPromptColor($: EngineInterface, color: string) {
  // 팀원 세션처럼 /color를 못 쓰는 곳이면 조용히 넘어감
  await $.command.run({ command: 'color', args: color }).catch(() => {})
}

export const register: Register = on => {
  let choice: Choice = 'default'
  let palette: PaletteName = 'default'
  let style: Style = 'box'
  let isOn = true
  let lang: Lang = 'en'

  const ARGS = `${PALETTE_NAMES.join('|')}|auto|box|line|on|off`
  const TEXT = {
    ko: {
      description: `채팅 테마: /theme-chat <${ARGS}>`,
      state: () =>
        isOn
          ? `팔레트 ${palette}${choice === 'auto' ? '(지금 계절 자동)' : ''}, 대화창 ${style === 'line' ? '라인' : '상자'}(${style})`
          : '꺼져 있음',
      options: `팔레트: ${PALETTE_NAMES.join(', ')}, auto(지금 계절) / 대화창: box(상자), line(라인) / on, off`,
      now: (state: string, options: string) => `지금은 ${state}이에요. ${options}`,
      unknown: (want: string, options: string) => `'${want}'는 없는 옵션이에요. ${options}`,
      changed: (state: string) => `채팅 테마를 바꿨어요: ${state}`,
    },
    en: {
      description: `Chat theme: /theme-chat <${ARGS}>`,
      state: () =>
        isOn
          ? `palette ${palette}${choice === 'auto' ? ' (follows the season)' : ''}, ${style} style`
          : 'off',
      options: `Palettes: ${PALETTE_NAMES.join(', ')}, auto (current season) / style: box, line / on, off`,
      now: (state: string, options: string) => `Now: ${state}. ${options}`,
      unknown: (want: string, options: string) => `'${want}' isn't an option. ${options}`,
      changed: (state: string) => `Chat theme changed: ${state}`,
    },
  }
  const t = () => TEXT[lang]

  const command = () => ({
    name: 'theme-chat',
    description: t().description,
    // 스페이스를 친 뒤에도 무엇을 적을 수 있는지 흐리게 보여줌
    argumentHint: `[${PALETTE_NAMES.join(' | ')} | auto | box | line | on | off]`,
    immediate: true as const,
  })

  on('session.start', async ($, e, next) => {
    lang = await readLang($)
    await $.command.register(command())
    const savedPalette = await $.store.get('palette')
    if (isChoice(savedPalette)) choice = savedPalette
    // 지운 팔레트(sunset·forest·mono 등)나 예전 이름 ocean을 쓰던 중이면 default로 저장
    else if (savedPalette !== undefined) await $.store.set('palette', choice)
    palette = choice === 'auto' ? seasonOf(await $.clock.now()) : choice
    const savedStyle = await $.store.get('style')
    if (isStyle(savedStyle)) style = savedStyle
    // 예전 배치(wide/bubble) 설정은 없앤 옵션이라 지움
    await $.store.delete('layout').catch(() => {})
    const savedOn = await $.store.get('isOn')
    if (typeof savedOn === 'boolean') isOn = savedOn
    await publishColors($, palette, isOn, style)
    // 새 대화는 줄 색이 기본으로 시작하므로 팔레트 색으로 다시 맞춤 (기본색이면 손대지 않음)
    if (e.surface === 'terminal' && isOn && PROMPT_COLOR[palette] !== 'default') {
      void applyPromptColor($, PROMPT_COLOR[palette])
    }
    return next(e)
  })

  on('command.run', { command: 'theme-chat' }, async ($, e) => {
    const want = e.args.trim().toLowerCase()
    if (!want) {
      return { text: t().now(t().state(), t().options) }
    }
    if (isChoice(want)) {
      choice = want
      isOn = true
      await $.store.set('palette', choice)
      palette = choice === 'auto' ? seasonOf(await $.clock.now()) : choice
    } else if (isStyle(want)) {
      style = want
      isOn = true
      await $.store.set('style', style)
    } else if (want === 'on' || want === 'off') {
      isOn = want === 'on'
    } else {
      return { text: t().unknown(want, t().options) }
    }
    await $.store.set('isOn', isOn)
    await publishColors($, palette, isOn, style)
    // 팔레트를 고르거나 켜고 끌 때만 줄 색도 바꿈 (box/line은 그대로). 끄면 기본색
    if (!isStyle(want)) {
      // 명령 안에서 바로 부르면 /color가 안 불려서(테스트에서 확인), 이 명령이 끝난 다음에 실행
      const color = isOn ? PROMPT_COLOR[palette] : 'default'
      $.clock.after(0, () => void applyPromptColor($, color))
    }
    $.ui.invalidate('ui.render')
    return { text: t().changed(t().state()) }
  })

  // /config에서 언어를 바꾸면 바로 따라감 (제목 '나' ↔ 'You', 명령 안내)
  on('config.set', async ($, e, next) => {
    const r = await next(e)
    if (e.key === 'language' && !r.deny) {
      lang = langOf(e.value)
      await $.command.register(command()).catch(() => {})
      $.ui.invalidate('ui.render')
    }
    return r
  })

  // line 방식 윗줄: ╭─ 제목 ────────
  // 선은 흐린 border 색, 제목만 진한 title 색 + 굵게.
  const topRule = (Text: any, tone: Tone, title: string, width: number, corner: string) => {
    const left = '╭─ '
    const used = displayWidth(left) + displayWidth(title) + 1 + displayWidth(corner)
    const dashes = '─'.repeat(Math.max(2, width - used))
    return (
      <Text wrap="truncate-end">
        <Text color={tone.border}>{left}</Text>
        <Text color={tone.title} bold>
          {title}
        </Text>
        <Text color={tone.border}>{' ' + dashes + corner}</Text>
      </Text>
    )
  }

  // Claude Code가 원래 그린 메시지(마크다운·코드 블록 포함)를 받아 바깥만 감싼다.
  // 엔진은 훅 자리에 함수 리터럴만 받으므로, 두 훅이 각자 리터럴로 이 그리기 함수를 부른다.
  // $는 훅 안에서만 쓰고, 여기에는 훅이 $.ui.resolve(e)로 얻은 Box·Text만 넘긴다.
  const frame = (ui: any, columns: number | undefined, theirs: unknown, who: 'user' | 'claude') => {
    const { Box, Text } = ui
    const tone = PALETTES[palette][who]
    const title = TITLE[lang][who]
    // e.viewport.columns는 터미널 전체 폭이라, 사이드바가 붙으면 메시지 자리보다 넓다.
    // 그래서 line 방식의 선은 넉넉히 그린 뒤 자리에 맞게 잘라낸다.
    const ruleLen = Math.max(MIN_WIDTH, (columns ?? 80) - GUTTER)

    // 메시지를 감싸는 Box는 엔진이 엄격하게 검사한다. 0.1에서 실제로 그려졌던
    // flexDirection·borderStyle·borderColor만 쓴다. width·paddingX를 주면 실제 터미널에서
    // 거절돼 원래 모양으로 그려졌음(테스트는 통과함).
    if (style === 'box') {
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={tone.border}>
          <Text color={tone.title} bold>
            {title}
          </Text>
          {theirs}
        </Box>
      )
    }
    // line 방식: ╭─ 제목 ───── / 메시지 / ╰──────
    return (
      <Box flexDirection="column">
        {topRule(Text, tone, title, ruleLen, '')}
        {theirs}
        <Text color={tone.border} wrap="truncate-end">
          {'╰' + '─'.repeat(ruleLen - 1)}
        </Text>
      </Box>
    )
  }

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    // 데스크톱 앱에서는 감싸지 않고 앱이 그리는 그대로
    if (!isOn || e.surface === 'desktop') return next(e)
    const theirs = await next(e)
    return frame($.ui.resolve(e), e.viewport?.columns, theirs, 'user')
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    // 데스크톱 앱에서는 감싸지 않고 앱이 그리는 그대로
    if (!isOn || e.surface === 'desktop') return next(e)
    const theirs = await next(e)
    return frame($.ui.resolve(e), e.viewport?.columns, theirs, 'claude')
  })
}
