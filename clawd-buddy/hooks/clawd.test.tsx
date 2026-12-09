import { expect, mock, test } from 'claude-code/testing'

const ABOVE = {
  plugin: 'clawd-buddy',
  component: 'AbovePrompt',
  props: { isWorking: true, hasSurvey: false, bodyColumns: 80 },
} as any

function engine(
  on: any,
  opts: { store?: Record<string, unknown>; platform?: string; language?: string; toolCall?: () => unknown } = {},
) {
  mock.store(on, opts.store ?? {})
  mock.clock(on, { now: 1_000_000 })
  on('command.register', () => ({ value: {} }))
  on('config.list', () => ({
    value: [{ key: 'language', label: 'Language', kind: 'text', value: opts.language ?? '한국어' }],
  }))
  on('session.info', () => ({ value: { platform: opts.platform ?? 'windows' } }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('turn.start', (_: unknown, e: any) => ({ turnId: e.turnId }))
  on('tool.call', opts.toolCall ?? (() => ({ result: {} })))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['다른 mod'] }))
}

async function start($: any, surface = 'terminal') {
  await $.session.start({ cwd: '/repo', surface, isInteractive: true } as any)
  await $.turn.start({ text: '안녕', turnId: 't1' } as any)
}

test('윈도우: 반칸 블록 중간 크기(30칸 x 5줄)로 생각하는 Clawd', async ($, on) => {
  engine(on)
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  const raster = await ui.find({ type: 'Raster' })
  expect(raster?.props.columns).toBe(30)
  expect(raster?.props.rows).toBe(5)
  expect(await ui.find({ type: 'Text', text: /생각 중/ })).toBeTruthy()
  await ui.unmount()
})

test('맥: 색칠한 공백, 크기를 안 골랐으면 중간 Clawd(60칸 x 10줄)', async ($, on) => {
  engine(on, { platform: 'macos' })
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  const raster = await ui.find({ type: 'Raster' })
  expect(raster?.props.columns).toBe(60)
  expect(raster?.props.rows).toBe(10)
  await ui.unmount()
})

test('맥에서 m을 고르면 60칸 x 10줄, blocks를 고르면 반칸 블록', async ($, on) => {
  engine(on, { platform: 'macos', store: { size: 'm' } })
  await start($)
  let ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await ui.find({ type: 'Raster' }))?.props.rows).toBe(10)
  await ui.unmount()
  await $.command.run({ command: 'clawd', args: 'blocks' } as any)
  ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await ui.find({ type: 'Raster' }))?.props.rows).toBe(5)
  await ui.unmount()
})

test('좁은 창에서는 폭을 넘지 않음', async ($, on) => {
  engine(on)
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal', props: { ...ABOVE.props, bodyColumns: 20 } })
  expect((await ui.find({ type: 'Raster' }))?.props.columns).toBe(20)
  await ui.unmount()
})

test('도구가 도는 동안 그 동작과 대상을 적고, 끝나면 다시 생각', async ($, on) => {
  let seen = ''
  engine(on, {
    toolCall: async () => {
      const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
      seen = (await ui.find({ type: 'Text', text: /읽는 중/ }))?.text ?? ''
      await ui.unmount()
      return { result: {} }
    },
  })
  await start($)
  await $.tool.call({ tool: 'Read', file_path: '/repo/hooks/register.tsx' } as any)
  expect(seen).toContain('hooks/register.tsx')
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /생각 중/ })).toBeTruthy()
  await ui.unmount()
})

test('영어 설정이면 캡션도 영어', async ($, on) => {
  engine(on, { language: '' })
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Thinking/ })).toBeTruthy()
  await ui.unmount()
})

test('데스크톱 앱에서는 그리지 않음', async ($, on) => {
  engine(on)
  await start($, 'desktop')
  const ui = await $.ui.mount({ ...ABOVE, surface: 'desktop' })
  expect(await ui.find({ type: 'Raster' })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: '다른 mod' })).toBeTruthy()
  await ui.unmount()
})

test('/clawd off 이면 그리지 않음', async ($, on) => {
  engine(on, { store: { isOn: false } })
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect(await ui.find({ type: 'Raster' })).toBeFalsy()
  await ui.unmount()
})

test('오리도 켜져 있으면 Clawd 대신 하나를 꺼 달라는 안내, /duck on 답에도 안내', async ($, on) => {
  engine(on)
  on('state.get', (_: unknown, e: any) => ({ value: { value: e.plugin === 'waddle-duck' ? true : undefined, version: 1 } }) as any)
  on('command.run', (_: unknown, e: any) => (e.command === 'duck' ? { text: '오리가 돌아왔어요. 꽥!' } : { text: '' }))
  await start($)
  const r = await $.command.run({ command: 'duck', args: 'on' } as any)
  expect(r.text).toContain('/clawd off 또는 /duck off')
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect(await ui.find({ type: 'Raster' })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: /둘 다 켜져 있어요/ })).toBeTruthy()
  await ui.unmount()
})

test('정보판: 이번 턴 도구 수와 방금 쓴 도구', async ($, on) => {
  engine(on)
  await start($)
  await $.tool.call({ tool: 'Grep', pattern: 'seasonOf' } as any)
  await $.tool.call({ tool: 'Read', file_path: '/repo/hooks/register.tsx' } as any)
  await $.tool.call({ tool: 'Read', file_path: '/repo/README.md' } as any)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /이번 턴/ }))?.text).toContain('검색 1 · 읽기 2')
  expect((await ui.find({ type: 'Text', text: /방금/ }))?.text).toContain('Read README.md · Read register.tsx · Grep seasonOf')
  await ui.unmount()
})

test('하위 에이전트마다 작은 Clawd와 지금 하는 일, 끝나면 완료', async ($, on) => {
  let seen = ''
  engine(on, {
    toolCall: async () => {
      const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal', props: { ...ABOVE.props, bodyColumns: 120 } })
      seen = (await ui.find({ type: 'Text', text: /찾는 중/ }))?.text ?? ''
      await ui.unmount()
      return { result: {} }
    },
  })
  on('agent.spawn', () => ({ model: 'haiku', agentId: 'a1' }))
  on('turn.complete', () => ({ text: '' }))
  await start($)
  await $.agent.spawn({ prompt: '찾아 줘', description: '스피너 코드 찾기', subagentType: 'Explore' } as any)
  await $.tool.call({ tool: 'Grep', pattern: 'Spinner', agentId: 'a1' } as any)
  expect(seen).toContain('Spinner')
  let ui = await $.ui.mount({ ...ABOVE, surface: 'terminal', props: { ...ABOVE.props, bodyColumns: 120 } })
  expect((await ui.find({ type: 'Text', text: /Explore/ }))?.text).toContain('스피너 코드 찾기')
  expect(await ui.find({ type: 'Raster', key: 'agent-0' })).toBeTruthy()
  await ui.unmount()
  await $.turn.complete({ turnId: 'a-t1', agentId: 'a1', answer: '', durationMs: 1000, isAborted: false, reason: 'answer' } as any)
  ui = await $.ui.mount({ ...ABOVE, surface: 'terminal', props: { ...ABOVE.props, bodyColumns: 120 } })
  expect(await ui.find({ type: 'Text', text: /완료/ })).toBeTruthy()
  await ui.unmount()
})

// chat-theme이 공개한 팔레트를 흉내 냄 (오리는 꺼져 있음)
function palette(on: any, name: string, signature: string, user = '#ffffff') {
  on('state.get', (_: unknown, e: any) =>
    ({
      value: {
        value: e.plugin === 'chat-theme' ? { palette: name, user: { title: user }, claude: { title: signature }, signature: { title: signature } } : undefined,
        version: 1,
      },
    }) as any)
}

// Raster cells(base64, [글자, 글자색, 배경색] 32비트 셋씩)에 쓰인 색들
function colorsIn(cells: string): Set<number> {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const bytes: number[] = []
  for (let i = 0; i < cells.length; i += 4) {
    const n = (abc.indexOf(cells[i]!) << 18) | (abc.indexOf(cells[i + 1]!) << 12) | (Math.max(0, abc.indexOf(cells[i + 2]!)) << 6) | Math.max(0, abc.indexOf(cells[i + 3]!))
    bytes.push((n >> 16) & 255)
    if (cells[i + 2] !== '=') bytes.push((n >> 8) & 255)
    if (cells[i + 3] !== '=') bytes.push(n & 255)
  }
  const out = new Set<number>()
  for (let i = 0; i + 11 < bytes.length; i += 12) {
    for (const k of [4, 8]) out.add((bytes[i + k]! | (bytes[i + k + 1]! << 8) | (bytes[i + k + 2]! << 16) | (bytes[i + k + 3]! << 24)) >>> 0)
  }
  return out
}
async function clawdColors(ui: any) {
  return colorsIn((await ui.find({ type: 'Raster', key: 'clawd' }))?.props.cells ?? '')
}
const ORANGE = 0xd97757

test('겨울 팔레트: m은 털모자 자리만큼 한 줄 높고(6줄), s는 그대로(3줄)', async ($, on) => {
  engine(on)
  palette(on, 'winter', '#a8d8f0')
  await start($)
  let ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await ui.find({ type: 'Raster', key: 'clawd' }))?.props.rows).toBe(6)
  await ui.unmount()
  await $.command.run({ command: 'clawd', args: 's' } as any)
  ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await ui.find({ type: 'Raster', key: 'clawd' }))?.props.rows).toBe(3)
  await ui.unmount()
})

test('여름 팔레트는 모자가 없어 5줄, 글자색은 팔레트 대표색', async ($, on) => {
  engine(on)
  palette(on, 'summer', '#3fa7e0')
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await ui.find({ type: 'Raster', key: 'clawd' }))?.props.rows).toBe(5)
  const labels = await ui.findAll({ type: 'Text', text: /생각 중/ })
  expect(labels.some((t: any) => t.props.color === '#3fa7e0')).toBe(true)
  await ui.unmount()
})

test('작업이 끝나면 사라짐', async ($, on) => {
  engine(on)
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal', props: { ...ABOVE.props, isWorking: false } })
  expect(await ui.find({ type: 'Raster' })).toBeFalsy()
  await ui.unmount()
})

test('/clawd style tint: 옷 없이 몸만 팔레트 대표색', async ($, on) => {
  engine(on)
  palette(on, 'winter', '#a8d8f0')
  await start($)
  const r = await $.command.run({ command: 'clawd', args: 'style tint' } as any)
  expect(r.text).toContain('물들이기')
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  // 모자가 없어서 5줄, 몸은 얼음 하늘색
  expect((await ui.find({ type: 'Raster', key: 'clawd' }))?.props.rows).toBe(5)
  const colors = await clawdColors(ui)
  expect(colors.has(0xa8d8f0)).toBe(true)
  expect(colors.has(ORANGE)).toBe(false)
  await ui.unmount()
})

test('풀코디 여름: 몸은 나 색(해바라기 노랑)이고 파랑 튜브', async ($, on) => {
  engine(on, { store: { style: 'full' } })
  palette(on, 'summer', '#3fa7e0', '#ffd23f')
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  const colors = await clawdColors(ui)
  expect(colors.has(0xffd23f)).toBe(true)
  expect(colors.has(0x3fa7e0)).toBe(true)
  await ui.unmount()
})

test('원래대로(plain): 겨울이어도 모자 없이 주황', async ($, on) => {
  engine(on, { store: { style: 'plain' } })
  palette(on, 'winter', '#a8d8f0')
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await ui.find({ type: 'Raster', key: 'clawd' }))?.props.rows).toBe(5)
  expect((await clawdColors(ui)).has(ORANGE)).toBe(true)
  await ui.unmount()
})

test('chat-theme이 없으면 어느 방식이든 원래 주황, 바꿀 때 안내', async ($, on) => {
  engine(on, { store: { style: 'tint' } })
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await clawdColors(ui)).has(ORANGE)).toBe(true)
  await ui.unmount()
  const r = await $.command.run({ command: 'clawd', args: 'style full' } as any)
  expect(r.text).toContain('chat-theme이 없으면')
})

test('겨울 /shave on: 턱수염(입)이 사라지고 산타 모자 · 코는 그대로', async ($, on) => {
  engine(on)
  palette(on, 'winter', '#a8d8f0')
  await start($)
  let ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await clawdColors(ui)).has(0x7a2a2a)).toBe(true)
  await ui.unmount()
  const r = await $.command.run({ command: 'shave', args: 'on' } as any)
  expect(r.text).toContain('수염을 깎았어요')
  ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  const colors = await clawdColors(ui)
  expect(colors.has(0x7a2a2a)).toBe(false)
  expect(colors.has(0xd9453b)).toBe(true)
  expect((await ui.find({ type: 'Raster', key: 'clawd' }))?.props.rows).toBe(6)
  await ui.unmount()
})

test('겨울 /rudolph on: 물들이기여도 순록 갈색 몸에 뿔(6줄)', async ($, on) => {
  engine(on, { store: { style: 'tint' } })
  palette(on, 'winter', '#a8d8f0')
  await start($)
  const r = await $.command.run({ command: 'rudolph', args: 'on' } as any)
  expect(r.text).toContain('루돌프로 변신')
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  expect((await ui.find({ type: 'Raster', key: 'clawd' }))?.props.rows).toBe(6)
  const colors = await clawdColors(ui)
  expect(colors.has(0x9c6b45)).toBe(true)
  expect(colors.has(0xa8d8f0)).toBe(false)
  await ui.unmount()
})

test('겨울이 아니면 /rudolph · /shave 답에 겨울에만 보인다는 안내', async ($, on) => {
  engine(on)
  palette(on, 'summer', '#3fa7e0', '#ffd23f')
  await start($)
  expect((await $.command.run({ command: 'rudolph', args: 'on' } as any)).text).toContain('겨울 팔레트일 때만')
  expect((await $.command.run({ command: 'shave', args: 'on' } as any)).text).toContain('겨울 팔레트일 때만')
  expect((await $.command.run({ command: 'shave', args: 'maybe' } as any)).text).toContain('/shave on 또는 /shave off')
})
