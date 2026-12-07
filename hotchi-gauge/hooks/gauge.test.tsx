import { expect, mock, test } from 'claude-code/testing'
import { cells, createdId } from './register'

const STATUS = {
  plugin: 'hotchi-gauge',
  component: 'StatusLine',
  props: { text: null, isManaged: false, isWorking: true, maxRows: 1, columns: 80 },
} as any
const NOV = Date.parse('2026-11-30T12:00:00Z')
const JUL = Date.parse('2026-07-01T12:00:00Z')

// chat-theme이 공개하는 색 (팔레트 이름은 게이지가 보지 않음)
const CHAT: Record<string, { user: [string, string]; claude: [string, string] }> = {
  default: { user: ['#5ec8f2', '#3e7388'], claude: ['#d97757', '#7b4a3a'] },
  spring: { user: ['#9fd67a', '#5f7a4c'], claude: ['#f7a8c4', '#8b6371'] },
  mono: { user: ['#9aa0a6', '#4a4e55'], claude: ['#f2f2f2', '#5a5e66'] },
  // chat-theme에 나중에 생길 팔레트 (게이지는 고치지 않아도 따라가야 함)
  ocean2: { user: ['#eeee00', '#777700'], claude: ['#11aabb', '#0a5560'] },
}
const published = (palette: string) => {
  const c = CHAT[palette]!
  return { palette, user: { title: c.user[0], border: c.user[1] }, claude: { title: c.claude[0], border: c.claude[1] } }
}

function engine(on: any, opts: { store?: Record<string, unknown>; now?: number; chatTheme?: string; language?: string } = {}) {
  mock.store(on, opts.store ?? {})
  mock.clock(on, { now: opts.now ?? NOV })
  on('command.register', () => ({ value: {} }))
  // Claude Code 설정의 언어 (/config → Language)
  on('config.list', () => ({ value: [{ key: 'language', label: 'Language', kind: 'text', value: opts.language ?? '한국어' }] }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('turn.start', (_: unknown, e: any) => ({ turnId: e.turnId }))
  // chat-theme이 공개한 팔레트 (엔진 답은 { value: <$.state.get이 돌려줄 값> })
  on('state.get', (_: unknown, e: any) =>
    e.plugin === 'chat-theme' && opts.chatTheme
      ? { value: { value: published(opts.chatTheme) } }
      : { value: { value: undefined } },
  )
  // TaskCreate는 실제처럼 "Task #N created successfully" 글로 답함
  let n = 0
  on('tool.call', (_: unknown, e: any) =>
    e.tool === 'TaskCreate' ? { result: `Task #${++n} created successfully: ${e.subject}` } : { result: {} },
  )
  // 엔진이 원래 그리는 상태줄 대신 그 글 한 줄
  on('ui.render', (_: unknown, e: any) => ({ type: 'Text', props: {}, children: [e.props.text ?? ''] }))
}

const start = ($: any, surface = 'terminal') => $.session.start({ cwd: '/repo', surface, isInteractive: true })
const todo = ($: any, ...statuses: string[]) =>
  $.tool.call({ tool: 'TodoWrite', todos: statuses.map((status, i) => ({ content: `일 ${i}`, activeForm: `일 ${i}`, status })) } as any)
const create = ($: any, subject: string) => $.tool.call({ tool: 'TaskCreate', subject, description: subject } as any)
const update = ($: any, taskId: string, status: string) => $.tool.call({ tool: 'TaskUpdate', taskId, status } as any)
const mount = ($: any, props: Record<string, unknown> = {}, surface = 'terminal') =>
  $.ui.mount({ ...STATUS, props: { ...STATUS.props, ...props }, surface })

test('할 일 목록이 없으면 게이지 없이 원래 상태줄 그대로', async ($, on) => {
  engine(on)
  await start($)
  const ui = await mount($, { text: 'main · Opus' })
  expect(await ui.find({ type: 'Text', text: /%|완료/ })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: 'main · Opus' })).toBeTruthy()
  await ui.unmount()
})

test('TodoWrite: 3개 중 1개 끝나면 33%', async ($, on) => {
  engine(on)
  await start($)
  await todo($, 'completed', 'in_progress', 'pending')
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /33%/ })).toBeTruthy()
  await ui.unmount()
})

test('TaskCreate·TaskUpdate: 지운 작업은 빼고 센다', async ($, on) => {
  engine(on)
  await start($)
  for (const s of ['구조 파악', '토큰 분리', '테스트', '문서']) await create($, s)
  await update($, '1', 'completed')
  await update($, '2', 'in_progress')
  await update($, '4', 'deleted')
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /33%/ })).toBeTruthy()
  await ui.unmount()
})

test('다 끝나면 ✓ 완료, 다음 요청을 보내면 사라진다', async ($, on) => {
  engine(on)
  await start($)
  await todo($, 'completed', 'completed')
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /✓ 완료/ })).toBeTruthy()
  await ui.unmount()
  await $.turn.start({ text: '다음 거', turnId: 't2' } as any)
  const after = await mount($)
  expect(await after.find({ type: 'Text', text: /✓ 완료|%/ })).toBeFalsy()
  await after.unmount()
})

test('다 끝난 뒤 새 작업을 만들면 새 묶음으로 처음부터 센다', async ($, on) => {
  engine(on)
  await start($)
  await create($, 'a')
  await update($, '1', 'completed')
  await create($, 'b')
  await create($, 'c')
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /  0%/ })).toBeTruthy()
  await ui.unmount()
})

test('서브에이전트의 할 일 목록은 세지 않는다', async ($, on) => {
  engine(on)
  await start($)
  await $.tool.call({ tool: 'TodoWrite', agentId: 'agent-1', todos: [{ content: 'x', status: 'completed' }] } as any)
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /%|완료/ })).toBeFalsy()
  await ui.unmount()
})

for (const [label, now, chatTheme, fill] of [
  ['chat-theme 없음, 11월 → 가을 갈색', NOV, undefined, '#b5835a'],
  ['chat-theme 없음, 7월 → 여름 파랑', JUL, undefined, '#3fa7e0'],
  ['chat-theme default, 7월 → Claude 주황 (날짜와 상관없이 팔레트 색)', JUL, 'default', '#d97757'],
  ['chat-theme spring 고정, 11월 → 봄 분홍', NOV, 'spring', '#f7a8c4'],
  ['chat-theme mono, 11월 → 흰색', NOV, 'mono', '#f2f2f2'],
  ['chat-theme에 새로 생긴 팔레트 → 공개한 Claude 색', NOV, 'ocean2', '#11aabb'],
] as const) {
  test(`계절 색: ${label}`, async ($, on) => {
    engine(on, { now, chatTheme })
    await start($)
    await todo($, 'completed', 'pending', 'pending')
    const ui = await mount($)
    expect(JSON.stringify(await ui.find({ type: 'Text', text: /33%/ }))).toBeTruthy()
    const tree = JSON.stringify(await ui.find({ type: 'Text', text: /█/ }))
    expect(tree).toContain(fill)
    await ui.unmount()
  })
}

test('완료 색은 내 쪽 색 (가을: 단풍 빨강)', async ($, on) => {
  engine(on)
  await start($)
  await todo($, 'completed')
  const ui = await mount($)
  expect(JSON.stringify(await ui.find({ type: 'Text', text: /✓ 완료/ }))).toContain('#d9453b')
  await ui.unmount()
})

test('chat-theme이 있으면 완료 색은 공개한 내 색 (mono: 회색)', async ($, on) => {
  engine(on, { chatTheme: 'mono' })
  await start($)
  await todo($, 'completed')
  const ui = await mount($)
  expect(JSON.stringify(await ui.find({ type: 'Text', text: /✓ 완료/ }))).toContain('#9aa0a6')
  await ui.unmount()
})

test('원래 상태줄 글이 있으면 그 옆에 게이지를 붙인다', async ($, on) => {
  engine(on)
  await start($)
  await todo($, 'completed', 'pending')
  const ui = await mount($, { text: 'main · Opus' })
  expect(await ui.find({ type: 'Text', text: 'main · Opus' })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /50%/ })).toBeTruthy()
  await ui.unmount()
})

test('데스크톱 앱, 좁은 창, /hotchi off 에서는 그리지 않는다', async ($, on) => {
  engine(on)
  await start($, 'desktop')
  await todo($, 'completed', 'pending')
  const desk = await mount($, {}, 'desktop')
  expect(await desk.find({ type: 'Text', text: /%/ })).toBeFalsy()
  await desk.unmount()

  const narrow = await mount($, { columns: 20 })
  expect(await narrow.find({ type: 'Text', text: /%/ })).toBeFalsy()
  await narrow.unmount()

  const r = (await $.command.run({ command: 'hotchi', args: 'off' } as any)) as any
  expect(JSON.stringify(r)).toContain('껐어요')
  const off = await mount($)
  expect(await off.find({ type: 'Text', text: /%/ })).toBeFalsy()
  await off.unmount()
})

test('1/8칸 단위로 채운다', () => {
  expect(cells(1 / 7)).toEqual({ full: 1, part: '▊', rest: 10 })
  expect(cells(0.5)).toEqual({ full: 6, part: '', rest: 6 })
  expect(cells(1)).toEqual({ full: 12, part: '', rest: 0 })
  expect(cells(0)).toEqual({ full: 0, part: '', rest: 12 })
})

test('TaskCreate 결과가 글이든 객체든 작업 id를 읽는다', () => {
  expect(createdId({ result: 'Task #3 created successfully: 문서 정리' })).toBe('3')
  expect(createdId({ result: { task: { id: '7', subject: 'x' } } })).toBe('7')
  expect(createdId({ result: { id: 9 } })).toBe('9')
  expect(createdId({ result: { ok: true } })).toBe(null)
})

test('언어가 한국어가 아니면 영어로 나온다', async ($, on) => {
  engine(on, { language: 'English' })
  await start($)
  await todo($, 'completed', 'completed')
  const ui = await mount($)
  expect(await ui.find({ type: 'Text', text: /✓ Done/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /완료/ })).toBeFalsy()
  await ui.unmount()
  const r = JSON.stringify(await $.command.run({ command: 'hotchi', args: '' } as any))
  expect(r).toContain('Hotchi gauge is on')
  expect(/[가-힣]/.test(r)).toBe(false)
})

test('켜짐/꺼짐을 공개한다 (사이드바 설정 탭이 읽음), 저장해 둔 꺼짐도', async ($, on) => {
  engine(on, { store: { isOn: false } })
  const published: any[] = []
  on('state.set', (_: unknown, e: any) => (published.push(e), { value: { isSet: true, version: published.length } as any }))
  await start($)
  const last = () => published.filter(x => x.plugin === 'hotchi-gauge' && x.key === 'isOn').at(-1)?.value
  expect(last()).toBe(false)
  await $.command.run({ command: 'hotchi', args: 'on' } as any)
  expect(last()).toBe(true)
  await $.command.run({ command: 'hotchi', args: 'off' } as any)
  expect(last()).toBe(false)
})
