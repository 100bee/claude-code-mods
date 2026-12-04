import { expect, mock, test } from 'claude-code/testing'

// 채팅방 탭: 저장한 채팅방을 다른 폴더로 옮기기 (대화 기록을 그 폴더 쪽으로 복사하고 목록을 옮김),
// 폴더 이름 옆 + 로 새 채팅방 만들기

const PANE = {
  plugin: 'custom-sidebar',
  component: 'Pane',
  requestId: 'custom-sidebar',
  props: {
    title: '사이드바',
    isFocused: true,
    bodyColumns: 44,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

const OK = { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false }

// files: 가짜 파일 시스템 (경로 → 내용). 폴더는 그 아래 파일이 있으면 있는 것으로 봄
// uname: 'Darwin' 이면 맥 흉내
function engine(on: any, files: Record<string, string>, store: Record<string, unknown>, env: Record<string, string>, cwd: string, uname = 'Linux') {
  // 언어 설정은 한국어 (이 테스트들은 한국어 글자를 확인함)
  on('config.list', () => ({ value: [{ key: 'language', label: 'Language', kind: 'text', value: '한국어' }] }))
  mock.clock(on, { now: 1_000_000 })
  mock.store(on, store)
  mock.env(on, env)
  on('command.register', () => ({ value: {} }) as any)
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('command.list', () => ({ value: [{ name: 'resume' }, { name: 'rename' }] }))
  const commands: string[] = []
  on('command.run', (_: unknown, e: any) => (commands.push(`${e.command} ${e.args ?? ''}`.trim()), { text: '' }))
  on('ui.open', () => ({ value: { isPlaced: true } }) as any)
  const toasts: string[] = []
  on('ui.toast', (_: unknown, e: any) => (toasts.push(e.text), { value: undefined }) as any)
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }) as any)
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 0, window: 200000, percent: 0 }, rateLimits: [] } }))
  // 지금 채팅 ID: 테스트가 session.now 를 바꾸면 새 채팅으로 바뀐 것
  const session = { now: 'sess-A' }
  on('session.id', () => ({ value: session.now }))
  on('session.cwd', () => ({ value: cwd }))
  on('classic.SessionStart', () => ({}))
  on('classic.UserPromptSubmit', () => ({}))
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }) as any)

  // 엔진이 경로를 운영체제식으로 바꿔 넘기므로 드라이브·역슬래시를 떼고 /a/b 꼴로 맞춤
  const P = (p: string) => String(p).replace(/\\/g, '/').replace(/^[A-Za-z]:/, '').replace(/(.)\/+$/, '$1')
  const copy = (from: string, to: string) => {
    const a = P(from)
    const b = P(to)
    if (a in files) files[b] = files[a]!
    for (const k of Object.keys(files)) if (k.startsWith(a + '/')) files[b + k.slice(a.length)] = files[k]!
  }
  const runs: string[] = []
  on('process.run', (_: unknown, e: any) => {
    const argv: string[] = e.argv ?? []
    const i = argv.indexOf('-EncodedCommand')
    if (i >= 0) {
      // powershell 스크립트(UTF-16LE base64)를 풀어서 Copy-Item 을 흉내 냄
      const bin = atob(argv[i + 1]!)
      let s = ''
      for (let j = 0; j + 1 < bin.length; j += 2) s += String.fromCharCode(bin.charCodeAt(j) | (bin.charCodeAt(j + 1) << 8))
      runs.push(s)
      for (const m of s.matchAll(/Copy-Item -LiteralPath '([^']+)' -Destination '([^']+)'/g)) copy(m[1]!, m[2]!)
      return { value: OK }
    }
    runs.push(argv.join(' '))
    if (argv[0] === 'cp') copy(argv[argv.length - 2]!, argv[argv.length - 1]!)
    return { value: argv[0] === 'git' ? { ...OK, exitCode: 128 } : argv[0] === 'uname' ? { ...OK, stdout: uname + '\n' } : OK }
  })
  on('fs.exists', (_: unknown, e: any) => ({ value: P(e.path) in files }))
  on('fs.list', (_: unknown, e: any) => {
    const d = P(e.path)
    const names = new Map<string, 'file' | 'dir'>()
    for (const k of Object.keys(files)) {
      if (!k.startsWith(d + '/')) continue
      const rest = k.slice(d.length + 1)
      names.set(rest.split('/')[0]!, rest.includes('/') ? 'dir' : 'file')
    }
    return { value: [...names].map(([name, kind]) => ({ name, kind, size: 0, mtimeMs: 1, isLink: false })) }
  })
  on('fs.stat', (_: unknown, e: any) => {
    const p = P(e.path)
    if (p in files) return { value: { kind: 'file', size: files[p]!.length, mtimeMs: 1, isLink: false } } as any
    if (Object.keys(files).some(k => k.startsWith(p + '/'))) return { value: { kind: 'dir', size: 0, mtimeMs: 1, isLink: false } } as any
    throw new Error(`stat ${p} failed: ENOENT`)
  })
  return { toasts, runs, commands, session }
}

test('다른 폴더 채팅방을 지금 폴더로 옮기면 대화 기록이 복사되고 이 폴더 목록에 들어온다 (맥·리눅스)', async ($, on) => {
  const files: Record<string, string> = {
    '/home/me/.claude/projects/-old-api/sess-B.jsonl': '{"type":"user"}\n'.repeat(5),
    '/home/me/.claude/projects/-old-api/sess-B/custom-title.json': '{}',
    '/repo/README.md': '',
    '/old/api/README.md': '',
  }
  const store = {
    rooms: [
      { name: '지금 채팅', id: 'sess-A', cwd: '/repo', savedAt: 1 },
      { name: '결제 작업', id: 'sess-B', cwd: '/old/api', savedAt: 2 },
    ],
  }
  const { toasts, runs } = engine(on, files, store, { HOME: '/home/me' }, '/repo')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })

  // 지금 열려 있는 채팅에는 옮기기 버튼이 없음
  expect(await ui.find({ type: 'Button', key: 'room-move-0' })).toBeFalsy()

  await ui.press({ key: 'folder-0' })
  await ui.press({ key: 'far-move-0-0' })
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'far-move-0-0-to-0' }))).toContain('repo (지금 폴더)')
  await ui.press({ key: 'far-move-0-0-to-0' })

  // 기록 파일과 같은 이름의 폴더가 지금 폴더 쪽으로 복사됨, 원본은 남음
  expect(files['/home/me/.claude/projects/-repo/sess-B.jsonl']).toBe(files['/home/me/.claude/projects/-old-api/sess-B.jsonl'])
  expect(files['/home/me/.claude/projects/-repo/sess-B/custom-title.json']).toBe('{}')
  expect(runs.some(r => r.startsWith('mkdir -p -- /home/me/.claude/projects/-repo'))).toBe(true)
  expect(toasts.at(-1)).toContain("'결제 작업'을(를) repo 폴더로 옮겼어요")

  // 이제 이 폴더 채팅방이라 바로 이동할 수 있고, 다른 폴더 묶음은 사라짐
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'room-1' }))).toContain('→ 결제 작업')
  expect(await ui.find({ type: 'Button', key: 'folder-0' })).toBeFalsy()
  await ui.unmount()
})

test('경로를 적어 옮기기: 없는 폴더는 알려 주고, 있는 폴더로는 옮긴다 (윈도우)', async ($, on) => {
  const files: Record<string, string> = {
    '/Users/me/.claude/projects/C--work-repo/sess-B.jsonl': 'abc',
    '/work/repo/a.txt': '',
    '/work/other/b.txt': '',
  }
  const store = { rooms: [{ name: '로그인 버그', id: 'sess-B', cwd: 'C:\\work\\repo', savedAt: 1 }] }
  const { toasts, runs } = engine(on, files, store, { OS: 'Windows_NT', USERPROFILE: 'C:\\Users\\me' }, 'C:\\work\\repo')
  await $.session.start({ cwd: 'C:\\work\\repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })

  await ui.press({ key: 'room-move-0' })
  await ui.input({ key: 'room-move-0-path', text: 'C:\\work\\없는폴더' })
  expect(toasts.at(-1)).toContain('그런 폴더가 없어요')

  await ui.input({ key: 'room-move-0-path', text: '"C:\\work\\other"' })
  const ps = runs.find(r => r.includes('Copy-Item'))!
  expect(ps).toContain("-LiteralPath 'C:\\Users\\me\\.claude\\projects\\C--work-repo\\sess-B.jsonl'")
  expect(ps).toContain("-Destination 'C:\\Users\\me\\.claude\\projects\\C--work-other\\sess-B.jsonl'")
  expect(files['/Users/me/.claude/projects/C--work-other/sess-B.jsonl']).toBe('abc')
  expect(toasts.at(-1)).toContain('other 폴더로 옮겼어요')

  // 옮긴 채팅방은 다른 폴더 묶음에 보임
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'folder-0' }))).toContain('other (1)')
  await ui.unmount()
})

test('대화 기록을 못 찾으면 옮기지 않고 알려 준다', async ($, on) => {
  const files: Record<string, string> = { '/repo/a.txt': '', '/old/api/b.txt': '' }
  const store = { rooms: [{ name: '사라진 채팅', id: 'sess-Z', cwd: '/old/api', savedAt: 1 }] }
  const { toasts } = engine(on, files, store, { HOME: '/home/me' }, '/repo')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })
  await ui.press({ key: 'folder-0' })
  await ui.press({ key: 'far-move-0-0' })
  await ui.press({ key: 'far-move-0-0-to-0' })
  expect(toasts.at(-1)).toContain("'사라진 채팅'의 대화 기록을 찾지 못했어요")
  // 목록은 그대로 다른 폴더에 남음
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'folder-0' }))).toContain('api (1)')
  await ui.unmount()
})

test('지금 폴더 옆 + : 이 창에서 새 채팅을 시작하고 그 이름으로 저장한다', async ($, on) => {
  const store = { rooms: [{ name: '로그인 버그', id: 'sess-A', cwd: '/repo', savedAt: 1 }] }
  const { toasts, commands } = engine(on, { '/repo/a.txt': '' }, store, { HOME: '/home/me' }, '/repo')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })

  await ui.press({ key: 'new-room-here-open' })
  await ui.input({ key: 'new-room-here', text: '  ' })
  expect(commands).not.toContain('clear')
  await ui.input({ key: 'new-room-here', text: '결제 기능' })
  expect(commands).toContain('clear')

  // /clear 로 새 채팅이 시작됨 → 그 채팅이 '결제 기능'으로 저장되고 지금 표시가 옮겨감
  await $.classic.SessionStart({ source: 'clear', session_id: 'sess-N', cwd: '/repo' } as any)
  expect(toasts.at(-1)).toContain("'결제 기능'(으)로 저장했어요")
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'room-1' }))).toContain('● 결제 기능')
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'room-0' }))).toContain('→ 로그인 버그')
  await ui.unmount()
})

test('SessionStart 신호가 막힌 환경에서도 다음 프롬프트 때 새 채팅을 저장한다', async ($, on) => {
  const { commands, session } = engine(on, { '/repo/a.txt': '' }, { rooms: [] }, { HOME: '/home/me' }, '/repo')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })
  await ui.press({ key: 'new-room-here-open' })
  await ui.input({ key: 'new-room-here', text: '문서 정리' })
  expect(commands).toContain('clear')

  session.now = 'sess-N'
  await $.prompt.submit({ text: '안녕', origin: { kind: 'composer' } } as any)
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'room-0' }))).toContain('● 문서 정리')
  await ui.unmount()
})

test('다른 폴더 옆 + : 정한 채팅 ID로 저장하고 그 폴더에서 새 창을 연다 (윈도우)', async ($, on) => {
  const store = {
    rooms: [
      { name: '지금 채팅', id: 'sess-A', cwd: 'C:\work\repo', savedAt: 1 },
      { name: 'API 작업', id: 'sess-B', cwd: 'C:\work\api', savedAt: 2 },
    ],
  }
  const { toasts, runs } = engine(on, {}, store, { OS: 'Windows_NT', USERPROFILE: 'C:\Users\me' }, 'C:\work\repo')
  await $.session.start({ cwd: 'C:\work\repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })

  await ui.press({ key: 'new-room-open-0' })
  await ui.input({ key: 'new-room-0', text: '새 API' })
  const ps = runs.find(r => r.includes('--session-id'))!
  expect(ps).toContain("$d = 'C:\work\api'")
  const id = /\$id = '([0-9a-f-]{36})'/.exec(ps)?.[1]
  expect(id).toBeTruthy()
  expect(toasts.at(-1)).toContain("api 폴더에서 새 채팅 '새 API'을(를) 열었어요")

  // 바로 목록에 들어감 (그 폴더 묶음이 2개로)
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'folder-0' }))).toContain('api (2)')
  // 새 창에서 그 ID로 채팅이 시작되면 제목이 그 이름이 됨
  const started = await $.classic.SessionStart({ source: 'startup', session_id: id, cwd: 'C:\work\api' } as any)
  expect((started as any).sessionTitle).toBe('새 API')
  await ui.unmount()
})

test('다른 폴더 옆 + : 창을 열 수 없는 곳(맥·리눅스)에선 실행할 명령을 복사한다', async ($, on) => {
  const store = { rooms: [{ name: 'API 작업', id: 'sess-B', cwd: '/old/api', savedAt: 2 }] }
  const copies: string[] = []
  on('ui.copy', (_: unknown, e: any) => (copies.push(e.text), { value: { isCopied: true } }) as any)
  const { toasts } = engine(on, {}, store, { HOME: '/home/me' }, '/repo')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })
  await ui.press({ key: 'new-room-open-0' })
  await ui.input({ key: 'new-room-0', text: '정리' })
  expect(copies[0]).toMatch(/^cd '\/old\/api' && claude --session-id [0-9a-f-]{36}$/)
  expect(toasts.at(-1)).toContain("'정리'을(를) 저장했어요. 새 터미널에 붙여넣으세요")
  await ui.unmount()
})

test('다른 폴더 채팅방: 맥에선 Terminal.app 새 창에서 이어서 연다 (경로의 따옴표도 그대로)', async ($, on) => {
  const cwd = `/Users/me/it's "api"`
  const store = { rooms: [{ name: 'API 작업', id: 'sess-B', cwd, savedAt: 2 }] }
  const { toasts, runs } = engine(on, {}, store, { HOME: '/Users/me' }, '/repo', 'Darwin')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })
  await ui.press({ key: 'folder-0' })
  await ui.press({ key: 'far-0-0' })
  const osa = runs.find(r => r.startsWith('osascript'))!
  // AppleScript 문자열을 풀면 원래 셸 명령이 나와야 함
  const quoted = /do script "((?:[^"\\]|\\.)*)"/.exec(osa)![1]!
  expect(quoted.replace(/\\(.)/g, '$1')).toBe(`cd '/Users/me/it'\\''s "api"' && claude --resume sess-B`)
  expect(toasts.at(-1)).toContain("새 창에서 'API 작업'")
  await ui.unmount()
})

test('다른 폴더 채팅방: 리눅스는 화면(DISPLAY)이 있으면 흔한 터미널 중 있는 것으로 새 창을 연다', async ($, on) => {
  const store = { rooms: [{ name: 'API 작업', id: 'sess-B', cwd: '/home/me/api', savedAt: 2 }] }
  const { toasts, runs } = engine(on, {}, store, { HOME: '/home/me', DISPLAY: ':0' }, '/repo')
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })
  await ui.press({ key: 'folder-0' })
  await ui.press({ key: 'far-0-0' })
  const sh = runs.find(r => r.startsWith('sh -c '))!
  expect(sh).toContain('x-terminal-emulator gnome-terminal')
  expect(sh.endsWith(" sh cd '/home/me/api' && claude --resume sess-B")).toBe(true)
  expect(toasts.at(-1)).toContain("새 창에서 'API 작업'")
  await ui.unmount()
})

test('경로 대소문자: 리눅스는 /Repo 와 /repo 를 다른 폴더로, 맥은 같은 폴더로 본다', async ($, on) => {
  const store = { rooms: [{ name: '대문자 폴더', id: 'sess-B', cwd: '/home/me/Repo', savedAt: 2 }] }
  engine(on, {}, store, { HOME: '/home/me' }, '/home/me/repo')
  await $.session.start({ cwd: '/home/me/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'folder-0' }))).toContain('Repo (1)')
  await ui.unmount()
})

test('경로 대소문자: 맥은 /Repo 와 /repo 를 같은 폴더로 본다', async ($, on) => {
  const store = { rooms: [{ name: '대문자 폴더', id: 'sess-B', cwd: '/Users/me/Repo', savedAt: 2 }] }
  engine(on, {}, store, { HOME: '/Users/me' }, '/Users/me/repo', 'Darwin')
  await $.session.start({ cwd: '/Users/me/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-rooms' })
  expect(await ui.find({ type: 'Button', key: 'folder-0' })).toBeFalsy()
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'room-0' }))).toContain('대문자 폴더')
  await ui.unmount()
})
