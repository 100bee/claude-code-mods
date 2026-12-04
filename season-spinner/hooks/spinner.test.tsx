import { expect, mock, test } from 'claude-code/testing'

// 계절 스피너: 엔진 스피너 줄 대신 한 줄을 직접 그림. 별표·단어·(시간 · ↓ 토큰 · thought for) 모두 계절 색.
// 띠(가운데 진한 색 굵게)가 박자마다 한 칸씩 오른쪽으로 감

const SPINNER = (word = 'Enchanting', message: string | null = null) =>
  ({ plugin: 'season-spinner', component: 'Spinner', props: { word, message, suffix: '…', mode: 'thinking' } }) as const

// chat-theme이 공개하는 색 (palette · user · claude · signature). 팔레트 이름은 스피너가 보지 않음
const CLAUDE: Record<string, [string, string]> = {
  default: ['#d97757', '#7b4a3a'],
  spring: ['#f7a8c4', '#8b6371'],
  summer: ['#3fa7e0', '#2f637f'],
  autumn: ['#b5835a', '#6a513c'],
  winter: ['#a8d8f0', '#637b87'],
  mono: ['#f2f2f2', '#5a5e66'],
  // chat-theme에 나중에 생길 팔레트 (스피너는 고치지 않아도 따라가야 함)
  ocean2: ['#11aabb', '#0a5560'],
}
const published = (palette: string) => {
  const [title, border] = CLAUDE[palette]!
  const claude = { title, border }
  return { palette, user: { title: '#ffffff', border: '#777777' }, claude, signature: palette === 'autumn' ? { title: '#d9453b', border: '#7c322d' } : claude }
}

function engine(on: any, palette: string | null = 'winter', store: Record<string, unknown> = {}, language = '한국어') {
  const clock = mock.clock(on, { now: Date.UTC(2026, 11, 1) })
  on('store.get', (_: unknown, e: any) => ({ value: store[e.key] }))
  on('store.set', (_: unknown, e: any) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  on('command.register', () => ({ value: {} }))
  on('config.list', () => ({ value: [{ key: 'language', label: 'Language', kind: 'text', value: language }] }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('turn.start', (_: unknown, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('state.get', { plugin: 'chat-theme' }, () => ({ value: { value: palette ? published(palette) : undefined, version: palette ? 1 : 0 } }))
  return clock
}

const start = ($: any) => $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
// 그 글자를 칠한 색 (글자를 감싼 묶음 말고 실제로 색이 있는 조각)
const colorOf = async (ui: any, text: RegExp) =>
  (await ui.findAll({ type: 'Text', text })).map((n: any) => n.props?.color).find((c: unknown) => c)

// 가운데(굵은) 글자들
const boldText = async (ui: any) =>
  (await ui.findAll({ type: 'Text' })).filter((n: any) => n.props?.bold).map((n: any) => n.text).join('')

test('터미널에서 계절 색 별표와 단어를 그리고, 엔진 줄은 그리지 않는다', async ($, on) => {
  engine(on, 'winter')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  const glyph = await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ })
  expect(glyph?.props.color).toBe('#a8d8f0')
  // 단어 글자들이 계절 색(진한·옅은)으로 칠해짐
  expect((await ui.find({ type: 'Text', text: /^E$/ }))?.props.color).toMatch(/^#(a8d8f0|637b87)$/)
  // 엔진이 그리는 원래 스피너 노드가 같이 나오지 않음 (한 줄만)
  const drawn = JSON.stringify(await ui.drawn())
  expect(drawn).not.toContain('"ref"')
})

test('괄호 안 시간 · 토큰도 계절 색 (숫자는 진하게, 나머지는 옅게)', async ($, on) => {
  const clock = engine(on, 'spring')
  on('turn.step', async function* (_: unknown, e: any) {
    yield { kind: 'text', index: 0, text: 'x'.repeat(400) }
    return { turnId: e.turnId, index: e.index, answer: 'x', toolUses: [], stopReason: 'end_turn', usage: { input_tokens: 1, output_tokens: 369, model: 'm' } }
  })
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  await $.turn.start({ text: 'hi', turnId: 't1' } as any)
  for await (const _ of ($.turn as any).step({ turnId: 't1', index: 0, model: 'm', messageCount: 1 })) {
  }
  await clock.advance(5000)
  // 한 줄 전체: 엔진 줄과 같은 모양
  expect((await ui.find({ type: 'Text' }))?.text).toBe('· Enchanting… (5s · ↓ 369 tokens)')
  expect(await colorOf(ui, /^5s$/)).toBe('#f7a8c4')
  expect(await colorOf(ui, /^369 tokens$/)).toBe('#f7a8c4')
  expect(await colorOf(ui, /^↓ $/)).toBe('#8b6371')
  expect(await colorOf(ui, /^ \($/)).toBe('#8b6371')
})

test('chat-theme 팔레트를 따라가고, 없으면 날짜(12월 = 겨울)로 고른다', async ($, on) => {
  engine(on, 'spring')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ }))?.props.color).toBe('#f7a8c4')
})

test('가을은 단풍 빨강 (default 주황과 구분되게)', async ($, on) => {
  engine(on, 'autumn')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ }))?.props.color).toBe('#d9453b')
  expect(await colorOf(ui, /^ \($/)).toBe('#7c322d')
})

test('chat-theme이 default 팔레트면 Claude 주황 (띠 가장자리는 상자 테두리 색)', async ($, on) => {
  engine(on, 'default')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ }))?.props.color).toBe('#d97757')
  expect(await colorOf(ui, /^ \($/)).toBe('#7b4a3a')
  expect(await $.command.run({ command: 'season-spinner', args: '' } as any)).toMatchObject({ text: expect.stringContaining('Claude 주황') })
})

test('chat-theme mono면 흰색 띠, 가장자리 회색', async ($, on) => {
  engine(on, 'mono')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ }))?.props.color).toBe('#f2f2f2')
  expect(await colorOf(ui, /^ \($/)).toBe('#5a5e66')
})

test('chat-theme에 새 팔레트가 생겨도 공개한 대표색을 그대로 따라간다', async ($, on) => {
  engine(on, 'ocean2')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ }))?.props.color).toBe('#11aabb')
  expect(await $.command.run({ command: 'season-spinner', args: '' } as any)).toMatchObject({ text: expect.stringContaining('ocean2') })
})

test('chat-theme이 없으면 지금 계절 색 (12월 = 겨울)', async ($, on) => {
  engine(on, null)
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ }))?.props.color).toBe('#a8d8f0')
})

test('작업 중엔 박자마다 띠가 오른쪽으로 움직이고, 끝나면 멈춘다', async ($, on) => {
  const clock = engine(on, 'summer')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER('Enchanting'), surface: 'terminal' })
  await $.turn.start({ text: 'hi', turnId: 't1' } as any)
  const seen = new Set<string>()
  for (let i = 0; i < 6; i++) {
    await clock.advance(100)
    seen.add(await boldText(ui))
  }
  // 띠가 여러 글자를 지나감
  expect(seen.size).toBeGreaterThan(2)
  await $.turn.complete({ text: '', reason: 'answer', turnId: 't1' } as any)
  const before = (await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ }))?.text
  await clock.advance(1000)
  expect((await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ }))?.text).toBe(before)
})

test('/season-spinner off 면 엔진 스피너 그대로, 다음 세션에도 유지', async ($, on) => {
  const store: Record<string, unknown> = {}
  engine(on, 'winter', store)
  await start($)
  const r = await $.command.run({ command: 'season-spinner', args: 'off', origin: { kind: 'composer' } } as any)
  expect(r.text).toContain('껐어요')
  expect(store.isOn).toBe(false)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ })).toBeFalsy()
  const info = await $.command.run({ command: 'season-spinner', args: '', origin: { kind: 'composer' } } as any)
  expect(info.text).toContain('꺼짐')
})

test('저장해 둔 꺼짐으로 시작한다', async ($, on) => {
  engine(on, 'winter', { isOn: false })
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ })).toBeFalsy()
})

test('데스크톱 앱에서는 손대지 않는다', async ($, on) => {
  engine(on, 'winter')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^[·✢*✶✻✽]$/ })).toBeFalsy()
})

test('이모지로 그려지는 별표(✳ ❇ ✴)는 쓰지 않는다', async ($, on) => {
  const clock = engine(on, 'spring')
  await start($)
  const ui = await $.ui.mount({ ...SPINNER(), surface: 'terminal' })
  await $.turn.start({ text: 'hi', turnId: 't1' } as any)
  for (let i = 0; i < 12; i++) {
    const glyph = (await ui.find({ type: 'Text', text: /^[·✢*✶✻✽✳❇✴]$/ }))?.text ?? ''
    expect(glyph).not.toMatch(/[✳❇✴]/)
    await clock.advance(100)
  }
})

test('언어가 한국어가 아니면 영어로 답한다', async ($, on) => {
  engine(on, 'winter', {}, 'English')
  await start($)
  const r = JSON.stringify(await $.command.run({ command: 'season-spinner', args: '' } as any))
  expect(r).toContain('winter colors now')
  expect(/[가-힣]/.test(r)).toBe(false)
})
