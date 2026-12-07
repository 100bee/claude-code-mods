import { expect, mock, test } from 'claude-code/testing'

// 언어: /config 의 Language 가 한국어면 한국어, 그 밖(비어 있음·English 등)은 영어로 그림

const PANE = {
  plugin: 'custom-sidebar',
  component: 'Pane',
  requestId: 'custom-sidebar',
  props: {
    title: 'Sidebar',
    isFocused: true,
    bodyColumns: 44,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const
const BAND = { plugin: 'custom-sidebar', component: 'AbovePrompt', props: { hasSurvey: false, bodyColumns: 120 } } as any

const USAGE = {
  startedAt: 0,
  context: {
    tokens: 164000,
    window: 200000,
    percent: 82,
    breakdown: {
      categories: [
        { name: 'System prompt', tokens: 12000, color: 'x', isDeferred: false, kind: 'used' },
        { name: 'Messages', tokens: 140000, color: 'x', isDeferred: false, kind: 'used' },
      ],
    },
  },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 42, resetsAt: '2099-01-01T00:00:00Z' },
    { kind: 'seven_day', percentUsed: 10, resetsAt: '2099-01-01T00:00:00Z' },
  ],
  cost: { usd: 1.234 },
}

const OK = { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false }
const FILES: Record<string, string> = { '/repo/a.txt': 'hello', '/repo/src/b.ts': 'x' }
const HANGUL = /[가-힣]/

function engine(on: any, language: string) {
  on('config.list', () => ({ value: [{ key: 'language', label: 'Language', kind: 'text', value: language }] }))
  on('config.set', (_: unknown, e: any) => ({ value: e.value }))
  mock.clock(on, { now: 1_000_000 })
  mock.store(on, {
    rooms: [
      { name: 'login bug', id: 'sess-A', cwd: '/repo', savedAt: 1 },
      { name: 'refactor', id: 'sess-B', cwd: '/repo', savedAt: 2 },
      { name: 'docs', id: 'sess-C', cwd: '/docs', savedAt: 3 },
    ],
  })
  mock.env(on, { HOME: '/home/me' })
  const registered: any[] = []
  on('command.register', (_: unknown, e: any) => (registered.push(e), { value: {} }))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  const toasts: string[] = []
  on('ui.toast', (_: unknown, e: any) => (toasts.push(e.text), { value: {} }))
  on('ui.copy', () => ({ value: { isCopied: true } }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: USAGE }))
  on('session.id', () => ({ value: 'sess-A' }))
  on('session.cwd', () => ({ value: '/repo' }))
  on('command.list', () => ({ value: [] }))
  on('classic.SessionStart', () => ({}))
  on('classic.UserPromptSubmit', () => ({}))
  on('classic.PermissionRequest', () => ({}))
  on('tool.call', (_: unknown, e: any) =>
    e.command === 'exit 1' ? { result: { stdout: '', stderr: 'x' }, isError: true } : { result: { stdout: 'ok' } },
  )
  on('turn.start', (_: unknown, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('process.run', (_: unknown, e: any) => {
    const argv = JSON.stringify(e)
    if (argv.includes('rev-parse')) return { value: { ...OK, stdout: '/repo\n' } }
    if (argv.includes('status')) return { value: { ...OK, stdout: '## main...origin/main [ahead 2]\n M src/App.java\n?? notes.txt\n' } }
    return { value: OK }
  })
  const P = (p: string) => String(p).replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')
  on('fs.list', (_: unknown, e: any) => {
    const d = P(e.path).replace(/\/$/, '')
    const names = new Map<string, 'file' | 'dir'>()
    for (const k of Object.keys(FILES)) {
      if (!k.startsWith(d + '/')) continue
      const rest = k.slice(d.length + 1)
      names.set(rest.split('/')[0]!, rest.includes('/') ? 'dir' : 'file')
    }
    return {
      value: [...names].map(([name, kind]) => ({ name, kind, size: kind === 'file' ? FILES[d + '/' + name]!.length : 0, mtimeMs: 1, isLink: false })),
    }
  })
  on('fs.stat', (_: unknown, e: any) => {
    const p = P(e.path).replace(/(.)\/$/, '$1')
    if (p in FILES) return { value: { kind: 'file', size: FILES[p]!.length, mtimeMs: 1 } }
    if (Object.keys(FILES).some(k => k.startsWith(p.replace(/\/$/, '') + '/'))) return { value: { kind: 'dir', size: 0, mtimeMs: 1 } }
    throw new Error('ENOENT: ' + p)
  })
  return { registered, toasts }
}

// 화면에 그려진 글자 전부 (Text 글자, 버튼·입력칸·선택칸의 이름·안내 글자)
async function drawn(ui: any) {
  const parts: string[] = []
  for (const type of ['Text', 'Button', 'Input', 'Select']) {
    for (const n of await ui.findAll({ type })) {
      parts.push(n.text ?? '')
      const p = n.props ?? {}
      for (const key of ['label', 'placeholder', 'submitLabel']) if (typeof p[key] === 'string') parts.push(p[key])
      if (Array.isArray(p.options)) for (const o of p.options) parts.push(String(o?.label ?? ''))
    }
  }
  return parts.join('\n')
}

// 기록이 좀 쌓인 세션: 요청·도구·할 일·승인 대기
async function busySession($: any) {
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  await $.turn.start({ text: 'run the tests', turnId: 't1' })
  await $.tool.call({ tool: 'Bash', command: 'npm test', description: 'Run tests' } as any)
  await $.tool.call({ tool: 'Bash', command: 'exit 1' } as any)
  await $.tool.call({ tool: 'Edit', file_path: '/repo/src/App.java', old_string: 'a', new_string: 'b' } as any)
  await $.turn.complete({ answer: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as any)
  await $.turn.start({ text: '', turnId: 't2' })
  await $.tool.call({
    tool: 'TodoWrite',
    todos: [
      { content: 'a', status: 'completed', activeForm: 'doing a' },
      { content: 'b', status: 'in_progress', activeForm: 'fixing tests' },
    ],
  } as any)
  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' } } as any)
}

for (const language of ['', 'English']) {
  test(`언어 '${language}': 사이드바 여섯 탭과 프롬프트 위 띠에 한글이 없다`, async ($, on) => {
    const { registered } = engine(on, language)
    await busySession($)

    // /side 명령 안내도 영어
    const side = registered.filter(r => r.name === 'side').at(-1)
    expect(side.description).toContain('sidebar')
    expect(side.argumentHint).toBe('[1-6 | tab name | ctx s|m|l]')
    expect(HANGUL.test(JSON.stringify(registered))).toBe(false)

    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    const seen: string[] = []
    // 사용량
    seen.push(await drawn(ui))
    expect(seen.join('\n')).toContain('Usage')
    expect(seen.join('\n')).toContain('Context')
    // 변경 (파일 눌러서 diff 까지)
    await ui.press({ key: 'tab-git' })
    await ui.press({ key: 'refresh-git' })
    await ui.press({ key: 'file-0' })
    seen.push(await drawn(ui))
    // 채팅방 (다른 폴더 펼치기, 옮기기 칸, 새 채팅 칸)
    await ui.press({ key: 'tab-rooms' })
    await ui.press({ key: 'folder-0' })
    await ui.press({ key: 'room-move-1' })
    await ui.press({ key: 'new-room-here-open' })
    seen.push(await drawn(ui))
    // 활동 (요청 펼치기)
    await ui.press({ key: 'tab-activity' })
    await ui.press({ key: 'turn-0' })
    seen.push(await drawn(ui))
    // 파일 ($ 칸 포함)
    await ui.press({ key: 'tab-edit' })
    seen.push(await drawn(ui))
    expect(seen.join('\n')).toContain('Open with')
    expect((await ui.find({ type: 'Input', key: 'ed-cmd' }))?.props.placeholder).toBe('cd folder · ls · help')
    // 설정 (답변 언어 추가 칸까지)
    await ui.press({ key: 'tab-settings' })
    await ui.press({ key: 'reply-add' })
    seen.push(await drawn(ui))
    expect(seen.join('\n')).toContain('Reply language')
    expect(seen.join('\n')).toContain('Sidebar language')
    await ui.unmount()

    const all = seen.join('\n')
    // 언어 버튼은 그 언어 이름 그대로라 '한국어'만 예외
    const bad = all.split('\n').filter(l => HANGUL.test(l) && l !== '한국어')
    expect(bad).toEqual([])

    const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const bandText = await drawn(band)
    expect(bandText).toContain('◧ Close sidebar')
    expect(HANGUL.test(bandText)).toBe(false)
  })
}

test('영어: /side 답이 영어이고, 탭 이름을 영어로도 한국어로도 받는다', async ($, on) => {
  engine(on, 'English')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })

  const open = await $.command.run({ command: 'side', args: '', origin: { kind: 'composer' } } as any)
  expect(open.text).toContain('Sidebar opened')
  expect(HANGUL.test(open.text ?? '')).toBe(false)

  const files = await $.command.run({ command: 'side', args: 'Files', origin: { kind: 'composer' } } as any)
  expect(files.text).toContain('Files')
  expect(HANGUL.test(files.text ?? '')).toBe(false)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Input', key: 'ed-cmd' })).toBeTruthy()
  await ui.unmount()

  const changes = await $.command.run({ command: 'side', args: 'changes', origin: { kind: 'composer' } } as any)
  expect(changes.text).toContain('Changes')
  const ko = await $.command.run({ command: 'side', args: '활동', origin: { kind: 'composer' } } as any)
  expect(ko.text).toContain('Activity')

  const bad = await $.command.run({ command: 'side', args: 'nope', origin: { kind: 'composer' } } as any)
  expect(bad.text).toContain("No tab named 'nope'")
  expect(bad.text).toContain('1 Usage')

  const ctx = await $.command.run({ command: 'side', args: 'ctx s', origin: { kind: 'composer' } } as any)
  expect(ctx.text).toContain('short')

  const room = await $.command.run({ command: 'room', args: '' } as any)
  expect(room.text).toContain('(current)')
  expect(HANGUL.test(room.text ?? '')).toBe(false)
})

test('한국어여도 영어 탭 이름을 받는다', async ($, on) => {
  engine(on, '한국어')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const r = await $.command.run({ command: 'side', args: 'rooms', origin: { kind: 'composer' } } as any)
  expect(r.text).toContain('채팅방')
})

test('/config에서 언어를 바꾸면 바로 영어로 바뀐다 (명령 안내, 사이드바, 띠)', async ($, on) => {
  const { registered } = engine(on, '한국어')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  expect(registered.filter(r => r.name === 'side').at(-1).argumentHint).toBe('[1~6 | 탭 이름 | ctx s|m|l]')
  const before = await $.command.run({ command: 'side', args: '', origin: { kind: 'composer' } } as any)
  expect(before.text).toContain('사이드바를 열었어요')
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await drawn(band)).toContain('◧ 사이드바 닫기')

  await $.config.set({ key: 'language', value: 'English' } as any)

  const side = registered.filter(r => r.name === 'side').at(-1)
  expect(side.argumentHint).toBe('[1-6 | tab name | ctx s|m|l]')
  expect(HANGUL.test(side.description)).toBe(false)
  expect(HANGUL.test(registered.filter(r => r.name === 'room').at(-1).description)).toBe(false)
  const after = await $.command.run({ command: 'side', args: '', origin: { kind: 'composer' } } as any)
  expect(after.text).toContain('Sidebar opened')
  expect(await drawn(band)).toContain('◧ Close sidebar')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(HANGUL.test(await drawn(ui))).toBe(false)
  await ui.unmount()

  // 다시 한국어로
  await $.config.set({ key: 'language', value: 'korean' } as any)
  const back = await $.command.run({ command: 'side', args: '', origin: { kind: 'composer' } } as any)
  expect(back.text).toContain('사이드바')
})
