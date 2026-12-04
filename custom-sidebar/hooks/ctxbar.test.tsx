import { expect, mock, test } from 'claude-code/testing'

// 프롬프트 위 ctx 막대: 사이드바를 열든 닫든 `ctx ▕█░░░…░░▏ 6%` 로 그리고 (길이는 /side ctx s|m|l, 기본 m = 30칸),
// 평소엔 chat-theme 팔레트 색, 50%부터 노랑, 70%부터 빨강

const THEME = { palette: 'winter', user: { title: '#111111', border: '#222222' }, claude: { title: '#a8d8f0', border: '#334455' } }
const BAND = { plugin: 'custom-sidebar', component: 'AbovePrompt', props: { hasSurvey: false, bodyColumns: 120 } } as const

function engine(on: any, percent: number, theme: unknown = THEME, open = false, store: Record<string, unknown> = {}) {
  // 언어 설정은 한국어 (이 테스트들은 한국어 글자를 확인함)
  on('config.list', () => ({ value: [{ key: 'language', label: 'Language', kind: 'text', value: '한국어' }] }))
  // chat-theme이 공개하는 팔레트 (없으면 안 씀)
  on('state.get', { plugin: 'chat-theme' }, () => ({ value: { value: theme, version: theme ? 1 : 0 } }))
  mock.clock(on, { now: 1_000_000 })
  // 저장소를 그대로 읽고 씀 (테스트가 저장된 값을 확인할 수 있게)
  on('store.get', (_: unknown, e: any) => ({ value: store[e.key] }))
  on('store.set', (_: unknown, e: any) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  mock.env(on, {})
  on('command.register', () => ({ value: {} }))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('ui.open', () => ({ value: { isPlaced: open } }))
  on('ui.toast', () => ({ value: {} }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: percent * 10000, window: 1000000, percent }, rateLimits: [] } }))
  on('fs.exists', () => ({ value: false }))
  on('session.id', () => ({ value: 'sess-A' }))
  on('session.cwd', () => ({ value: '/repo' }))
  on('command.list', () => ({ value: [] }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('classic.SessionStart', () => ({}))
  on('turn.complete', () => ({ text: '' }))
  on('classic.UserPromptSubmit', () => ({}))
}

// 막대 전체 칸 수 (찬 칸 + 빈 칸)
async function barLen(ui: any) {
  const fill = (await ui.find({ type: 'Text', text: /^█+$/ }))?.text ?? ''
  const empty = (await ui.find({ type: 'Text', text: /^░+$/ }))?.text ?? ''
  return fill.length + empty.length
}

async function band($: any, bodyColumns = 120) {
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  await $.turn.complete({ answer: 'x', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as any)
  return $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns }, surface: 'terminal' })
}

test('평소엔 막대와 %만 보이고 chat-theme의 Claude 색을 밝게 쓴다', async ($, on) => {
  engine(on, 6)
  const ui = await band($)
  const fill = await ui.find({ type: 'Text', text: /^█+$/ })
  expect(fill?.text?.length).toBe(Math.round(0.06 * (await barLen(ui))))
  expect(fill?.props.color).toBe('#c6e6f5')
  expect((await ui.find({ type: 'Text', text: /^░+$/ }))?.props.color).toBe('#334455')
  expect(await ui.find({ type: 'Text', text: / 6%/ })).toBeTruthy()
  // 토큰 숫자는 빠짐
  expect(await ui.find({ type: 'Text', text: /1000\.0k/ })).toBeFalsy()
})

test('50% 넘으면 노랑', async ($, on) => {
  engine(on, 52)
  const ui = await band($)
  expect((await ui.find({ type: 'Text', text: /^█+$/ }))?.props.color).toBe('#e0b84a')
})

test('70% 넘으면 빨강, 막대가 그만큼 참', async ($, on) => {
  engine(on, 84)
  const ui = await band($)
  const fill = await ui.find({ type: 'Text', text: /^█+$/ })
  expect(fill?.props.color).toBe('#e5534b')
  expect(fill?.text?.length).toBe(Math.round(0.84 * (await barLen(ui))))
})

test('chat-theme이 없으면 기본 주황을 쓴다', async ($, on) => {
  engine(on, 6, null)
  const ui = await band($)
  expect((await ui.find({ type: 'Text', text: /^█+$/ }))?.props.color).toBe('#e6a792')
})

test('사이드바가 열려 있어도 막대가 보인다', async ($, on) => {
  engine(on, 6, THEME, true)
  const ui = await band($)
  expect(await ui.find({ type: 'Button', key: 'toggle-side' })).toBeTruthy()
  expect((await ui.find({ type: 'Text', text: /^█+$/ }))?.props.color).toBe('#c6e6f5')
})

test('l 이면 줄 폭에 맞춰 막대가 길어지고 줄어든다 (사이드바를 붙여 열면 짧아짐)', async ($, on) => {
  engine(on, 30, THEME, false, { ctxSize: 'l' })
  const wide = await band($, 160)
  const wideLen = await barLen(wide)
  await wide.unmount()
  const narrow = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: 70 }, surface: 'terminal' })
  const narrowLen = await barLen(narrow)
  await narrow.unmount()
  const tiny = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: 20 }, surface: 'terminal' })
  expect(wideLen).toBeGreaterThan(100)
  expect(narrowLen).toBeLessThan(wideLen)
  // 버튼·글자까지 합쳐도 줄 폭을 넘지 않음
  expect(narrowLen + 34).toBeLessThanOrEqual(70)
  // 아주 좁아도 10칸은 남김
  expect(await barLen(tiny)).toBe(10)
})

test('/side ctx s|m|l 로 길이를 고르고, 다음 세션에도 유지된다', async ($, on) => {
  const store: Record<string, unknown> = {}
  engine(on, 30, THEME, false, store)
  const ui = await band($, 160)
  // 기본은 m: 30칸
  expect(await barLen(ui)).toBe(30)

  await $.command.run({ command: 'side', args: 'ctx l', origin: { kind: 'composer' } } as any)
  // l: 줄 폭 끝까지
  expect(await barLen(ui)).toBeGreaterThan(100)

  const s = await $.command.run({ command: 'side', args: 'ctx s', origin: { kind: 'composer' } } as any)
  expect(s.text).toContain('s')
  expect(await barLen(ui)).toBe(10)

  await $.command.run({ command: 'side', args: 'ctx m', origin: { kind: 'composer' } } as any)
  expect(await barLen(ui)).toBe(30)
  expect(store.ctxSize).toBe('m')

  // 잘못 적으면 지금 값과 쓰는 법을 알려줌
  const bad = await $.command.run({ command: 'side', args: 'ctx xl', origin: { kind: 'composer' } } as any)
  expect(bad.text).toContain('지금 m')

  // m 이라도 줄이 좁으면 그만큼 줄어듦
  const narrow = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: 50 }, surface: 'terminal' })
  expect(await barLen(narrow)).toBeLessThan(30)
})

test('저장해 둔 길이로 시작한다', async ($, on) => {
  engine(on, 30, THEME, false, { ctxSize: 's' })
  const ui = await band($, 160)
  expect(await barLen(ui)).toBe(10)
})
