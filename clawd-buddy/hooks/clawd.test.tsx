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

test('맥: 색칠한 공백, 크기를 안 골랐으면 작은 Clawd(34칸 x 6줄)', async ($, on) => {
  engine(on, { platform: 'macos' })
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal' })
  const raster = await ui.find({ type: 'Raster' })
  expect(raster?.props.columns).toBe(34)
  expect(raster?.props.rows).toBe(6)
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

test('작업이 끝나면 사라짐', async ($, on) => {
  engine(on)
  await start($)
  const ui = await $.ui.mount({ ...ABOVE, surface: 'terminal', props: { ...ABOVE.props, isWorking: false } })
  expect(await ui.find({ type: 'Raster' })).toBeFalsy()
  await ui.unmount()
})
