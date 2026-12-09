import { expect, mock, test } from 'claude-code/testing'

const USER = {
  plugin: 'chat-theme',
  component: 'UserMessage',
  props: { text: '로그인 API 에러 좀 봐줘', origin: { kind: 'composer' }, isExpanded: true },
  viewport: { columns: 80, rows: 40 },
} as any
const CLAUDE = {
  plugin: 'chat-theme',
  component: 'AssistantMessage',
  props: { text: 'AuthService.java 42번 줄을 보세요', isFirstOfReply: true },
  viewport: { columns: 80, rows: 40 },
} as any

function engine(on: any, store: Record<string, unknown> = {}, now = Date.parse('2026-11-11T12:00:00Z'), language = '한국어') {
  mock.store(on, store)
  const clock = mock.clock(on, { now })
  on('command.register', () => ({ value: {} }))
  // Claude Code 설정의 언어 (/config → Language)
  on('config.list', () => ({ value: [{ key: 'language', label: 'Language', kind: 'text', value: language }] }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  // 엔진이 원래 그리는 메시지 대신 본문 한 줄
  on('ui.render', (_: unknown, e: any) => ({ type: 'Text', props: {}, children: [e.props.text] }))
  return clock
}

for (const style of ['box', 'line'] as const) {
  test(`${style}: 내 메시지와 Claude 답변이 감싸진다`, async ($, on) => {
    engine(on, { palette: 'spring', style, isOn: true })
    await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
    for (const row of [USER, CLAUDE]) {
      const ui = await $.ui.mount({ ...row, surface: 'terminal' })
      const title = row === USER ? /나/ : /Claude/
      expect(await ui.find({ type: 'Text', text: title })).toBeTruthy()
      await ui.unmount()
    }
  })
}

test('데스크톱 앱에서는 감싸지 않는다', async ($, on) => {
  const clock = engine(on, { palette: 'spring', style: 'box', isOn: true })
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  for (const row of [USER, CLAUDE]) {
    const ui = await $.ui.mount({ ...row, surface: 'desktop' })
    expect(await ui.find({ type: 'Box' })).toBeFalsy()
    expect(await ui.find({ type: 'Text', text: row.props.text })).toBeTruthy()
    await ui.unmount()
  }
})

test('예전 bubble 설정이 남아 있어도 내 메시지는 왼쪽 정렬', async ($, on) => {
  engine(on, { style: 'box', layout: 'bubble', isOn: true })
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...USER, surface: 'terminal' })
  expect(JSON.stringify(await ui.find({ type: 'Box' }))).not.toContain('flex-end')
  await ui.unmount()
})

for (const saved of [undefined, 'ocean', 'catppuccin']) {
  test(`저장값 ${saved}: default(하늘색/주황)로 시작`, async ($, on) => {
    engine(on, saved ? { palette: saved } : {})
    await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
    const r = (await $.command.run({ command: 'theme-chat', args: '' } as any)) as any
    expect(JSON.stringify(r)).toContain('팔레트 default,')
    const gone = (await $.command.run({ command: 'theme-chat', args: 'sunset' } as any)) as any
    expect(JSON.stringify(gone)).toContain('없는 옵션')
  })
}

test('계절을 직접 고르면 auto보다 우선한다', async ($, on) => {
  engine(on, { palette: 'auto', style: 'box', isOn: true }, Date.parse('2026-07-01T12:00:00Z'))
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  expect(JSON.stringify(await $.command.run({ command: 'theme-chat', args: '' } as any))).toContain('팔레트 summer(지금 계절 자동)')
  const r = (await $.command.run({ command: 'theme-chat', args: 'winter' } as any)) as any
  expect(JSON.stringify(r)).toContain('팔레트 winter,')
})

test('box 상자는 0.1에서 그려졌던 속성만 쓴다 (폭·여백 없음)', async ($, on) => {
  engine(on, { style: 'box', isOn: true })
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...USER, viewport: { columns: 200, rows: 40 }, surface: 'terminal' })
  const tree = JSON.stringify(await ui.find({ type: 'Box' }))
  expect(tree).toContain('round')
  expect(tree).not.toContain('"width"')
  expect(tree).not.toContain('paddingX')
  await ui.unmount()
})

test('팔레트를 바꾸면 입력칸 줄 색(/color)도 같이 바뀐다', async ($, on) => {
  const colors: string[] = []
  const clock = engine(on, { palette: 'spring', style: 'box', isOn: true })
  on('command.run', { command: 'color' }, (_: unknown, e: any) => {
    colors.push(e.args)
    return { text: '' }
  })
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  expect(colors).toEqual(['pink'])
  for (const name of ['summer', 'autumn', 'winter', 'default', 'line', 'off', 'on']) {
    await $.command.run({ command: 'theme-chat', args: name } as any)
    await clock.advance(0)
  }
  // line(방식 변경)은 줄 색을 건드리지 않음, off는 기본색, on은 지금 팔레트 색
  expect(colors).toEqual(['pink', 'blue', 'default', 'default', 'orange', 'default', 'orange'])
})

for (const palette of ['autumn', 'winter', 'mono']) {
  test(`${palette} 팔레트로 시작하면 줄 색을 건드리지 않는다`, async ($, on) => {
    const colors: string[] = []
    engine(on, { palette, style: 'box', isOn: true })
    on('command.run', { command: 'color' }, (_: unknown, e: any) => {
      colors.push(e.args)
      return { text: '' }
    })
    await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
    expect(colors).toEqual([])
  })
}

test('mono: 나 회색 · Claude 흰색 제목, 입력칸 줄은 기본색', async ($, on) => {
  const colors: string[] = []
  const clock = engine(on, { palette: 'spring', style: 'box', isOn: true })
  on('command.run', { command: 'color' }, (_: unknown, e: any) => {
    colors.push(e.args)
    return { text: '' }
  })
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const r = (await $.command.run({ command: 'theme-chat', args: 'mono' } as any)) as any
  await clock.advance(0)
  expect(JSON.stringify(r)).toContain('팔레트 mono,')
  expect(colors).toEqual(['pink', 'default'])
  const titleColor = async (row: any, text: RegExp) => {
    const ui = await $.ui.mount({ ...row, surface: 'terminal' })
    const c = (await ui.find({ type: 'Text', text }))?.props.color
    await ui.unmount()
    return c
  }
  expect(await titleColor(USER, /^나$/)).toBe('#9aa0a6')
  expect(await titleColor(CLAUDE, /^Claude$/)).toBe('#f2f2f2')
})

test('다른 mod용 색 역할을 공개한다: 대표색은 보통 Claude 색, 가을만 단풍 빨강', async ($, on) => {
  engine(on, { palette: 'autumn', style: 'box', isOn: true })
  const published: any[] = []
  on('state.set', (_: unknown, e: any) => {
    published.push(e)
    return { value: { isSet: true, version: published.length } as any }
  })
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const read = async (key = 'colors') => published.filter(x => x.key === key).at(-1)?.value
  expect(await read()).toMatchObject({ palette: 'autumn', claude: { title: '#b5835a' }, user: { title: '#d9453b' }, signature: { title: '#d9453b', border: '#7c322d' } })
  await $.command.run({ command: 'theme-chat', args: 'mono' } as any)
  expect((await read()).signature).toEqual({ title: '#f2f2f2', border: '#5a5e66' })
  // 켜짐/꺼짐도 공개 (사이드바 설정 탭이 읽음)
  expect(await read('isOn')).toBe(true)
  await $.command.run({ command: 'theme-chat', args: 'off' } as any)
  expect(await read('isOn')).toBe(false)
  // 대화 모양도 공개
  expect(await read('style')).toBe('box')
  await $.command.run({ command: 'theme-chat', args: 'line' } as any)
  expect(await read('style')).toBe('line')
})

for (const language of ['', 'English', 'Japanese']) {
  test(`언어 '${language}': 영어로 나온다`, async ($, on) => {
    engine(on, { palette: 'spring', style: 'box', isOn: true }, undefined, language)
    await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
    const ui = await $.ui.mount({ ...USER, surface: 'terminal' })
    expect(await ui.find({ type: 'Text', text: /You/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /나/ })).toBeFalsy()
    await ui.unmount()
    const r = JSON.stringify(await $.command.run({ command: 'theme-chat', args: '' } as any))
    expect(r).toContain('palette spring, box style')
    expect(/[가-힣]/.test(r)).toBe(false)
  })
}

for (const language of ['한국어', 'korean', 'ko']) {
  test(`언어 '${language}': 한국어로 나온다`, async ($, on) => {
    engine(on, { palette: 'spring', style: 'box', isOn: true }, undefined, language)
    await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
    const r = JSON.stringify(await $.command.run({ command: 'theme-chat', args: '' } as any))
    expect(r).toContain('팔레트 spring')
  })
}

test('/config에서 언어를 바꾸면 바로 영어로 바뀐다', async ($, on) => {
  engine(on, { palette: 'default', style: 'box', isOn: true })
  on('config.set', (_: unknown, e: any) => ({ value: e.value }))
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  expect(JSON.stringify(await $.command.run({ command: 'theme-chat', args: '' } as any))).toContain('팔레트 default')
  await $.config.set({ key: 'language', value: 'English' } as any)
  expect(JSON.stringify(await $.command.run({ command: 'theme-chat', args: '' } as any))).toContain('palette default')
})
