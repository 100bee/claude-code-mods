import { mock, test } from 'claude-code/testing'

const PANE = (title: string) =>
  ({
    plugin: 'custom-sidebar',
    component: 'Pane',
    requestId: 'custom-sidebar',
    props: { title, isFocused: false, bodyColumns: 46, placement: 'dock', scroll: { offset: 0, bodyRows: 60 }, view: {} },
  }) as const

const OK = { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false }
const CWD = '/home/me/projects/my-app'

let tokens = 70000
let showMods = false
const usage = () => ({
  startedAt: 0,
  context: {
    tokens,
    window: 200000,
    percent: Math.round((tokens / 200000) * 100),
    breakdown: {
      categories: [
        { name: 'System prompt', tokens: 12000, color: 'x', isDeferred: false, kind: 'used' },
        { name: 'System tools', tokens: 18400, color: 'x', isDeferred: false, kind: 'used' },
        { name: 'Memory files', tokens: 3100, color: 'x', isDeferred: false, kind: 'used' },
        { name: 'Messages', tokens: tokens - 33500, color: 'x', isDeferred: false, kind: 'used' },
        { name: 'Free space', tokens: 200000 - tokens, color: 'x', isDeferred: false, kind: 'free' },
      ],
    },
  },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 42, resetsAt: new Date(1_000_000 + 130 * 60000).toISOString() },
    { kind: 'seven_day', percentUsed: 18, resetsAt: new Date(1_000_000 + 4 * 86400000).toISOString() },
  ],
  cost: { usd: 1.234 },
})

const FILES: Record<string, string> = {
  [CWD + '/src/auth/AuthService.java']: 'x'.repeat(4200),
  [CWD + '/src/App.java']: 'x'.repeat(1800),
  [CWD + '/test/AuthServiceTest.java']: 'x'.repeat(2600),
  [CWD + '/docs/api.md']: 'x'.repeat(900),
  [CWD + '/README.md']: 'x'.repeat(3100),
  [CWD + '/build.gradle']: 'x'.repeat(1500),
  [CWD + '/.gitignore']: 'x'.repeat(120),
}

function engine(on: any, language: string) {
  on('config.list', () => ({ value: [{ key: 'language', label: 'Language', kind: 'text', value: language }] }))
  const clock = mock.clock(on, { now: 1_000_000 })
  mock.store(on, {
    rooms: [
      { name: language === '한국어' ? '로그인 버그' : 'login bug', id: 'sess-A', cwd: CWD, savedAt: 1 },
      { name: language === '한국어' ? '결제 화면' : 'checkout page', id: 'cccc-3333', cwd: CWD, savedAt: 2 },
      { name: language === '한국어' ? 'API 작업' : 'API work', id: 'aaaa-1111', cwd: '/home/me/projects/my-api', savedAt: 3 },
      { name: language === '한국어' ? '리팩터링' : 'refactoring', id: 'bbbb-2222', cwd: '/home/me/projects/my-api', savedAt: 4 },
    ],
  })
  mock.env(on, { HOME: '/home/me' })
  on('command.register', () => ({ value: {} }))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: usage() }))
  on('session.id', () => ({ value: 'sess-A' }))
  on('session.cwd', () => ({ value: CWD }))
  // 설정 탭: 함께 쓰는 mod 들이 설치된 모습
  on('command.list', () => ({
    value: [
      { name: 'rename' },
      { name: 'resume' },
      { name: 'theme-chat', description: 'Chat theme: /theme-chat <default|spring|summer|autumn|winter|mono|auto|box|line|on|off>', source: 'plugin', plugin: 'chat-theme' },
      { name: 'season-spinner', description: 'Season spinner', source: 'plugin', plugin: 'season-spinner' },
      { name: 'hotchi', description: 'Hotchi gauge', source: 'plugin', plugin: 'hotchi-gauge' },
      { name: 'duck', description: 'Ducks', source: 'plugin', plugin: 'waddle-duck' },
    ],
  }))
  on('command.run', () => ({ text: '' }))
  on('ui.copy', () => ({ value: {} }))
  on('process.run', (_: unknown, e: any) => {
    const argv: string[] = e.argv ?? []
    const a = argv.join(' ')
    if (argv[0] === 'uname') return { value: { ...OK, stdout: 'Linux\n' } }
    if (a.includes('rev-parse')) return { value: { ...OK, stdout: CWD + '\n' } }
    if (a.includes('status'))
      return {
        value: {
          ...OK,
          stdout:
            '## main...origin/main [ahead 2, behind 1]\n M src/auth/AuthService.java\n M src/App.java\nA  test/AuthServiceTest.java\n D docs/old-api.md\n?? notes.txt\n',
        },
      }
    // 변경 탭: 파일별 늘고 준 줄 수, 최근 커밋
    if (a.includes('numstat'))
      return { value: { ...OK, stdout: '12\t3\tsrc/auth/AuthService.java\n4\t1\tsrc/App.java\n38\t0\ttest/AuthServiceTest.java\n0\t52\tdocs/old-api.md\n' } }
    if (argv[1] === 'log')
      return {
        value: {
          ...OK,
          stdout:
            'a1b2c3d\t' + Math.floor((1_000_000 - 2 * 3600_000) / 1000) + '\tFix login redirect\n' +
            'e4f5a6b\t' + Math.floor((1_000_000 - 26 * 3600_000) / 1000) + '\tAdd session timeout setting\n' +
            '9c8d7e6\t' + Math.floor((1_000_000 - 3 * 86400_000) / 1000) + '\tInitial auth service\n',
        },
      }
    if (a.includes('diff'))
      return {
        value: {
          ...OK,
          stdout:
            'diff --git a/src/auth/AuthService.java b/src/auth/AuthService.java\n@@ -40,6 +40,9 @@ public class AuthService {\n   public User login(String token) {\n-    return users.find(token);\n+    if (token.isExpired()) {\n+      throw new AuthException("expired");\n+    }\n+    return users.find(token);\n   }\n',
        },
      }
    return { value: OK }
  })
  // 설정 탭 그림 때만 다른 mod 가 공개한 값을 줌 (팔레트 default, 홋치만 꺼짐).
  // 색은 다른 그림과 같게 팔레트 이름만 줌 (Claude 색이 없으면 기본 강조색)
  const st = (value: unknown) => ({ value: { value: showMods ? value : undefined, version: showMods ? 1 : 0 } })
  on('state.get', { plugin: 'chat-theme' }, (_: unknown, e: any) => st(e.key === 'colors' ? { palette: 'default' } : e.key === 'style' ? 'box' : true))
  on('state.get', { plugin: 'season-spinner' }, () => st(true))
  on('state.get', { plugin: 'hotchi-gauge' }, () => st(false))
  on('state.get', { plugin: 'waddle-duck' }, () => st(true))
  on('classic.SessionStart', () => ({}))
  on('classic.UserPromptSubmit', () => ({}))
  on('turn.start', (_: unknown, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', (_: unknown, e: any) => (e.command === 'npm test' ? { result: { stdout: '', stderr: '1 failed' }, isError: true } : { result: { stdout: 'ok' } }))
  const P = (p: string) => String(p).replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')
  on('fs.list', (_: unknown, e: any) => {
    const d = P(e.path).replace(/\/$/, '')
    const names = new Map<string, 'file' | 'dir'>()
    for (const k of Object.keys(FILES)) {
      if (!k.startsWith(d + '/')) continue
      const rest = k.slice(d.length + 1)
      names.set(rest.split('/')[0]!, rest.includes('/') ? 'dir' : 'file')
    }
    return { value: [...names].map(([name, kind]) => ({ name, kind, size: kind === 'file' ? FILES[d + '/' + name]!.length : 0, mtimeMs: 1, isLink: false })) }
  })
  on('fs.stat', (_: unknown, e: any) => {
    const p = P(e.path).replace(/(.)\/$/, '$1')
    if (p in FILES) return { value: { kind: 'file', size: FILES[p]!.length, mtimeMs: 1 } }
    if (Object.keys(FILES).some(k => k.startsWith(p + '/'))) return { value: { kind: 'dir', size: 0, mtimeMs: 1 } }
    throw new Error('ENOENT: ' + p)
  })
  on('fs.exists', () => ({ value: false }))
  return clock
}

const dump = async (lang: string, name: string, ui: any) => console.log(`@@SHOT ${lang} ${name}@@` + JSON.stringify(await ui.drawn()) + '@@END@@')

for (const [lang, language, title] of [
  ['ko', '한국어', '사이드바'],
  ['en', 'English', 'Sidebar'],
] as const) {
  test(`shots ${lang}`, async ($, on) => {
    tokens = 70000
    showMods = false
    const clock = engine(on, language)
    await $.session.start({ cwd: CWD, surface: 'terminal', isInteractive: true })
    const ko = lang === 'ko'
    // 지난 요청 몇 개 (턴별 증가 · 활동 탭)
    const turns: [string, any[]][] = [
      [ko ? '로그인 API 에러 좀 봐줘' : 'Can you check the login API error?', [
        { tool: 'Read', file_path: CWD + '/src/auth/AuthService.java' },
        { tool: 'Bash', command: 'npm test', description: ko ? '테스트 실행' : 'Run tests' },
        { tool: 'Edit', file_path: CWD + '/src/auth/AuthService.java', old_string: 'a', new_string: 'b' },
        { tool: 'Bash', command: 'npm test -- auth', description: ko ? '테스트 다시 실행' : 'Rerun tests' },
      ]],
      [ko ? '테스트도 추가해줘' : 'Add a test for it too', [
        { tool: 'Write', file_path: CWD + '/test/AuthServiceTest.java', content: 'x' },
        { tool: 'Bash', command: 'npm test', description: ko ? '테스트 실행' : 'Run tests' },
      ]],
      [ko ? 'README에 바뀐 점 적어줘' : 'Note the change in the README', [{ tool: 'Edit', file_path: CWD + '/README.md', old_string: 'a', new_string: 'b' }]],
    ]
    let i = 0
    for (const [text, tools] of turns) {
      await $.turn.start({ text, turnId: 't' + i } as any)
      for (const t of tools) {
        await clock.advance(20000)
        await $.tool.call(t as any)
      }
      await clock.advance(15000)
      tokens += 6000 + i * 2500
      await $.turn.complete({ answer: 'ok', durationMs: 1, isAborted: false, turnId: 't' + i, reason: 'answer' } as any)
      await clock.advance(60000)
      i++
    }
    const ui = await $.ui.mount({ ...PANE(title), surface: 'terminal' })
    await ui.press({ key: 'refresh-usage' })
    await dump(lang, 'usage', ui)
    await ui.press({ key: 'tab-rooms' })
    try { await ui.press({ key: 'folder-0' }) } catch {}
    await dump(lang, 'rooms', ui)
    await ui.press({ key: 'tab-git' })
    await ui.press({ key: 'refresh-git' })
    await dump(lang, 'git', ui)
    try { await ui.press({ key: 'file-0' }) } catch {}
    await dump(lang, 'git-diff', ui)
    await ui.press({ key: 'tab-activity' })
    try { await ui.press({ key: 'turn-2' }) } catch {}
    await dump(lang, 'activity', ui)
    await ui.press({ key: 'tab-edit' })
    await dump(lang, 'files', ui)
    // 설정 탭: 다른 mod 가 공개한 값이 보이게
    showMods = true
    await ui.press({ key: 'tab-settings' })
    await dump(lang, 'settings', ui)
    await ui.unmount()
  })
}
