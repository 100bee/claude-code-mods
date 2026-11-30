import { expect, mock, test } from 'claude-code/testing'

// 채팅방 탭: 저장한 채팅방을 다른 폴더로 옮기기 (대화 기록을 그 폴더 쪽으로 복사하고 목록을 옮김)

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
function engine(on: any, files: Record<string, string>, store: Record<string, unknown>, env: Record<string, string>, cwd: string) {
  mock.clock(on, { now: 1_000_000 })
  mock.store(on, store)
  mock.env(on, env)
  on('command.register', () => ({ value: {} }) as any)
  on('command.list', () => ({ value: [{ name: 'resume' }, { name: 'rename' }] }))
  on('command.run', () => ({ text: '' }))
  on('ui.open', () => ({ value: { isPlaced: true } }) as any)
  const toasts: string[] = []
  on('ui.toast', (_: unknown, e: any) => (toasts.push(e.text), { value: undefined }) as any)
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }) as any)
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 0, window: 200000, percent: 0 }, rateLimits: [] } }))
  on('session.id', () => ({ value: 'sess-A' }))
  on('session.cwd', () => ({ value: cwd }))
  on('classic.SessionStart', () => ({}))
  on('classic.UserPromptSubmit', () => ({}))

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
    return { value: argv[0] === 'git' ? { ...OK, exitCode: 128 } : OK }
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
  return { toasts, runs }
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
