import { expect, mock, test } from 'claude-code/testing'

// 설정 탭: 답변 언어(/config Language) · 사이드바 언어 · ctx 바 길이 · 팔레트 · 대화창 모양(chat-theme) · 설치된 mod 켜기/끄기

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

const OK = { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false }
const HANGUL = /[가-힣]/

// 다른 mod 명령 (설치돼 있는 것처럼)
const THEME = { name: 'theme-chat', description: 'Chat theme: /theme-chat <default|spring|summer|autumn|winter|mono|auto|box|line|on|off>', source: 'plugin', plugin: 'chat-theme' }
const SPINNER = { name: 'season-spinner', description: 'Season spinner: /season-spinner on|off', source: 'plugin', plugin: 'season-spinner' }
const HOTCHI = { name: 'hotchi', description: 'Hotchi gauge', source: 'plugin', plugin: 'hotchi-gauge' }
const DUCK = { name: 'duck', description: 'Ducks', source: 'plugin', plugin: 'waddle-duck-windows' }
const CLAWD = { name: 'clawd', description: 'Clawd', source: 'plugin', plugin: 'clawd-buddy' }

type Opts = {
  language?: string
  store?: Record<string, unknown>
  commands?: any[]
  palette?: string | null
  chatStyle?: string
  spinnerOn?: boolean | null
  clawd?: { isOn: boolean; style: string; shave: boolean; rudolph: boolean }
}

function engine(on: any, opts: Opts = {}) {
  const cfg = { language: opts.language ?? '한국어' }
  const sets: { key: string; value: unknown }[] = []
  on('config.list', () => ({ value: [{ key: 'language', label: 'Language', kind: 'text', value: cfg.language }] }))
  on('config.set', (_: unknown, e: any) => {
    sets.push({ key: e.key, value: e.value })
    if (e.key === 'language') cfg.language = e.value
    return { value: e.value }
  })
  mock.clock(on, { now: 1_000_000 })
  const store: Record<string, unknown> = { ...(opts.store ?? {}) }
  on('store.get', (_: unknown, e: any) => ({ value: store[e.key] }))
  on('store.set', (_: unknown, e: any) => ((store[e.key] = e.value), { value: undefined }))
  on('store.delete', (_: unknown, e: any) => (delete store[e.key], { value: undefined }))
  mock.env(on, { HOME: '/home/me' })
  const registered: any[] = []
  on('command.register', (_: unknown, e: any) => (registered.push(e), { value: {} }))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  const toasts: string[] = []
  on('ui.toast', (_: unknown, e: any) => (toasts.push(e.text), { value: undefined }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'sess-A' }))
  on('session.cwd', () => ({ value: '/repo' }))
  on('command.list', () => ({ value: opts.commands ?? [] }))
  const ran: string[] = []
  on('command.run', (_: unknown, e: any) => {
    ran.push(`${e.command} ${e.args ?? ''}`.trim())
    return { text: `ran /${e.command} ${e.args ?? ''}`.trim() }
  })
  on('state.get', { plugin: 'chat-theme' }, (_: unknown, e: any) =>
    e.key === 'colors' && opts.palette
      ? { value: { value: { palette: opts.palette, user: { title: '#fff', border: '#777' }, claude: { title: '#d97757', border: '#7b4a3a' } }, version: 1 } }
      : e.key === 'style' && opts.chatStyle
        ? { value: { value: opts.chatStyle, version: 1 } }
        : { value: { value: undefined, version: 0 } },
  )
  on('state.get', { plugin: 'season-spinner' }, () =>
    typeof opts.spinnerOn === 'boolean' ? { value: { value: opts.spinnerOn, version: 1 } } : { value: { value: undefined, version: 0 } },
  )
  on('state.get', { plugin: 'clawd-buddy' }, (_: unknown, e: any) => {
    const v = (opts.clawd as Record<string, unknown> | undefined)?.[e.key]
    return v === undefined ? { value: { value: undefined, version: 0 } } : { value: { value: v, version: 1 } }
  })
  on('process.run', () => ({ value: OK }))
  on('fs.list', () => ({ value: [] }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 1 } }))
  return { cfg, sets, store, registered, toasts, ran }
}

const start = ($: any) => $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
async function settingsPane($: any) {
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'tab-settings' })
  return ui
}
// 강조(고른 것)는 버튼 안에 굵은 글자가 있음
const isPicked = async (ui: any, key: string) => {
  const b = await ui.find({ type: 'Button', key })
  return JSON.stringify(b ?? {}).includes('"bold"')
}

test('/side 6, /side 설정 으로 설정 탭이 열린다', async ($, on) => {
  engine(on)
  await start($)
  const r = await $.command.run({ command: 'side', args: '6', origin: { kind: 'composer' } } as any)
  expect(r.text).toContain('설정')
  const r2 = await $.command.run({ command: 'side', args: 'settings', origin: { kind: 'composer' } } as any)
  expect(r2.text).toContain('설정')
})

test('답변 언어: 지금 값이 강조되고, 영어를 누르면 /config Language 가 바뀌고 사이드바도 따라간다', async ($, on) => {
  const { cfg, sets, toasts } = engine(on, { language: '한국어' })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Text', text: '새로 시작한 채팅부터 적용돼요' })).toBeTruthy()
  expect(await isPicked(ui, 'reply-0')).toBe(true)
  expect(await isPicked(ui, 'reply-1')).toBe(false)
  await ui.press({ key: 'reply-1' })
  expect(sets.at(-1)).toEqual({ key: 'language', value: 'English' })
  expect(cfg.language).toBe('English')
  expect(toasts.at(-1)).toContain('English')
  // 사이드바 언어를 따로 안 골랐으면 같이 영어로
  expect(await ui.find({ type: 'Button', key: 'tab-settings' })).toMatchObject({ props: { label: 'Settings' } })
  expect(await isPicked(ui, 'reply-1')).toBe(true)
})

test('답변 언어가 비어 있으면 아무것도 강조하지 않고 그렇다고 알려 준다', async ($, on) => {
  engine(on, { language: '' })
  await start($)
  const ui = await settingsPane($)
  expect(await isPicked(ui, 'reply-0')).toBe(false)
  expect(await isPicked(ui, 'reply-1')).toBe(false)
  expect(await ui.find({ type: 'Text', text: /Not set/ })).toBeTruthy()
})

test('답변 언어 추가: 적은 언어가 버튼으로 생기고 그 언어로 바뀌며, 다음 세션에도 남고 지울 수 있다', async ($, on) => {
  const { cfg, store } = engine(on, { language: '한국어' })
  await start($)
  const ui = await settingsPane($)
  await ui.press({ key: 'reply-add' })
  await ui.input({ key: 'reply-add-input', text: 'Français' })
  expect(cfg.language).toBe('Français')
  expect(store.replyLangs).toEqual(['Français'])
  expect(await ui.find({ type: 'Button', key: 'reply-2' })).toMatchObject({ props: { label: 'Français' } })
  expect(await isPicked(ui, 'reply-2')).toBe(true)
  expect(await ui.find({ type: 'Input', key: 'reply-add-input' })).toBeFalsy()
  // 이미 있는 언어(korean = 한국어)는 새로 만들지 않음
  await ui.press({ key: 'reply-add' })
  await ui.input({ key: 'reply-add-input', text: 'korean' })
  expect(cfg.language).toBe('한국어')
  expect(store.replyLangs).toEqual(['Français'])
  // 지우기: 고른 상태일 때 버튼
  await ui.press({ key: 'reply-2' })
  await ui.press({ key: 'reply-remove' })
  expect(store.replyLangs).toEqual([])
})

test('/config 에 직접 적은 다른 언어도 버튼으로 보이고 강조된다', async ($, on) => {
  engine(on, { language: '日本語' })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Button', key: 'reply-2' })).toMatchObject({ props: { label: '日本語' } })
  expect(await isPicked(ui, 'reply-2')).toBe(true)
})

test('사이드바 언어: 답변 언어와 따로 고르고, 다음 세션에도 유지된다', async ($, on) => {
  const { store } = engine(on, { language: '' })
  await start($)
  const ui = await settingsPane($)
  // 답변 언어가 비어 있으면 처음엔 영어
  expect(await isPicked(ui, 'ui-en')).toBe(true)
  await ui.press({ key: 'ui-ko' })
  expect(store.uiLang).toBe('ko')
  expect(await ui.find({ type: 'Button', key: 'tab-settings' })).toMatchObject({ props: { label: '설정' } })
  // /config 에서 답변 언어를 바꿔도 사이드바는 고른 언어 그대로
  await $.config.set({ key: 'language', value: 'English' } as any)
  expect(await ui.find({ type: 'Button', key: 'tab-settings' })).toMatchObject({ props: { label: '설정' } })
})

test('저장해 둔 사이드바 언어로 시작한다 (답변 언어와 상관없이)', async ($, on) => {
  const { registered } = engine(on, { language: '한국어', store: { uiLang: 'en' } })
  await start($)
  expect(registered.filter(r => r.name === 'side').at(-1).argumentHint).toBe('[1-6 | tab name | ctx s|m|l]')
  const ui = await settingsPane($)
  expect(await isPicked(ui, 'ui-en')).toBe(true)
  // 답변 언어는 여전히 한국어
  expect(await isPicked(ui, 'reply-0')).toBe(true)
})

test('팔레트: chat-theme 명령에서 팔레트를 읽어 버튼으로, 지금 팔레트 강조, 누르면 /theme-chat 실행', async ($, on) => {
  const { ran, toasts } = engine(on, { commands: [THEME], palette: 'spring' })
  await start($)
  const ui = await settingsPane($)
  for (const p of ['default', 'spring', 'summer', 'autumn', 'winter', 'mono', 'auto']) {
    expect(await ui.find({ type: 'Button', key: 'palette-' + p })).toBeTruthy()
  }
  expect(await ui.find({ type: 'Button', key: 'palette-box' })).toBeFalsy()
  expect(await ui.find({ type: 'Button', key: 'palette-on' })).toBeFalsy()
  expect(await isPicked(ui, 'palette-spring')).toBe(true)
  // 버튼 이름은 한국어
  expect(JSON.stringify(await ui.find({ type: 'Button', key: 'palette-spring' }))).toContain('봄')
  await ui.press({ key: 'palette-winter' })
  expect(ran).toContain('theme-chat winter')
  expect(toasts.at(-1)).toBe('ran /theme-chat winter')
})

test('설치된 mod: 설치된 것만, 켜짐을 아는 mod는 버튼 하나, 모르면 켜기·끄기 둘 다', async ($, on) => {
  const { ran } = engine(on, { commands: [THEME, SPINNER, HOTCHI, DUCK], palette: 'default', spinnerOn: true })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Text', text: '설치된 mod' })).toBeTruthy()
  // 순서: chat-theme, season-spinner, hotchi-gauge, 오리 (플러그인 이름 그대로)
  expect(await ui.find({ type: 'Text', text: /^waddle-duck-windows/ })).toBeTruthy()
  // season-spinner(1): 켜져 있으니 끄기만
  expect(await ui.find({ type: 'Text', text: '켜짐' })).toBeTruthy()
  expect(await ui.find({ type: 'Button', key: 'mod-on-1' })).toBeFalsy()
  expect(await ui.find({ type: 'Button', key: 'mod-off-1' })).toBeTruthy()
  // hotchi-gauge(2): 모르니 둘 다
  expect(await ui.find({ type: 'Button', key: 'mod-on-2' })).toBeTruthy()
  expect(await ui.find({ type: 'Button', key: 'mod-off-2' })).toBeTruthy()
  await ui.press({ key: 'mod-off-1' })
  await ui.press({ key: 'mod-on-2' })
  await ui.press({ key: 'mod-off-3' })
  expect(ran).toEqual(['season-spinner off', 'hotchi on', 'duck off'])
})

test('chat-theme 도 다른 mod 도 없으면 팔레트·설치된 mod 칸이 안 보인다', async ($, on) => {
  engine(on, { commands: [] })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Text', text: '팔레트' })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: '설치된 mod' })).toBeFalsy()
  expect(await ui.find({ type: 'Button', key: 'mod-on-0' })).toBeFalsy()
})

test('영어 화면: 설정 탭 글자에 한글은 언어 이름(한국어)뿐', async ($, on) => {
  engine(on, { language: 'English', commands: [THEME, SPINNER, HOTCHI], palette: 'default', spinnerOn: false })
  await start($)
  const ui = await settingsPane($)
  await ui.press({ key: 'reply-add' })
  const parts: string[] = []
  for (const type of ['Text', 'Button', 'Input']) {
    for (const n of await ui.findAll({ type })) {
      parts.push(n.text ?? '')
      for (const key of ['label', 'placeholder', 'submitLabel']) if (typeof n.props?.[key] === 'string') parts.push(n.props[key])
    }
  }
  const bad = parts.join('\n').split('\n').filter(l => HANGUL.test(l) && l !== '한국어')
  expect(bad).toEqual([])
})

test('Clawd 꾸미기: clawd-buddy가 있으면 방식 4개, 지금 방식 강조, 누르면 /clawd style 실행', async ($, on) => {
  const clawd = { isOn: true, style: 'outfit', shave: false, rudolph: false }
  const { ran } = engine(on, { commands: [THEME, CLAWD], palette: 'spring', clawd })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Text', text: 'Clawd 꾸미기' })).toBeTruthy()
  for (const x of ['outfit', 'tint', 'full', 'plain']) expect(await ui.find({ type: 'Button', key: 'clawd-' + x })).toBeTruthy()
  expect(await isPicked(ui, 'clawd-outfit')).toBe(true)
  // 겨울이 아니면 이스터에그 줄은 안 보임
  expect(await ui.find({ type: 'Text', text: '겨울 이스터에그' })).toBeFalsy()
  await ui.press({ key: 'clawd-full' })
  expect(ran).toContain('clawd style full')
  // 설치된 mod에도 clawd-buddy (켜짐이라 끄기만)
  expect(await ui.find({ type: 'Text', text: /^clawd-buddy/ })).toBeTruthy()
})

test('겨울 이스터에그: 겨울 팔레트일 때만, 켜진 건 강조, 누르면 켜고 끔', async ($, on) => {
  const clawd = { isOn: true, style: 'outfit', shave: true, rudolph: false }
  const { ran } = engine(on, { commands: [THEME, CLAWD], palette: 'winter', clawd })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Text', text: '겨울 이스터에그' })).toBeTruthy()
  expect(await isPicked(ui, 'egg-shave')).toBe(true)
  expect(await isPicked(ui, 'egg-rudolph')).toBe(false)
  await ui.press({ key: 'egg-shave' })
  await ui.press({ key: 'egg-rudolph' })
  expect(ran).toEqual(['shave off', 'rudolph on'])
})

test('예전 clawd-buddy(꾸미기를 공개하지 않음)면 꾸미기 줄이 안 보인다', async ($, on) => {
  engine(on, { commands: [THEME, CLAWD], palette: 'winter' })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Text', text: 'Clawd 꾸미기' })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: '겨울 이스터에그' })).toBeFalsy()
})

test('대화창 모양: chat-theme이 공개하면 상자 · 라인, 지금 모양 강조, 누르면 /theme-chat 실행', async ($, on) => {
  const { ran } = engine(on, { commands: [THEME], palette: 'spring', chatStyle: 'box' })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Text', text: '대화창 모양' })).toBeTruthy()
  expect(await isPicked(ui, 'chat-box')).toBe(true)
  expect(await isPicked(ui, 'chat-line')).toBe(false)
  await ui.press({ key: 'chat-line' })
  expect(ran).toContain('theme-chat line')
})

test('예전 chat-theme(대화창 모양을 공개하지 않음)이면 대화창 모양 줄이 안 보인다', async ($, on) => {
  engine(on, { commands: [THEME], palette: 'spring' })
  await start($)
  const ui = await settingsPane($)
  expect(await ui.find({ type: 'Text', text: '대화창 모양' })).toBeFalsy()
  expect(await ui.find({ type: 'Button', key: 'chat-box' })).toBeFalsy()
})

test('ctx 바 길이: 지금 길이 강조, 누르면 바뀌고 다음 세션에도 유지', async ($, on) => {
  const { store } = engine(on)
  await start($)
  const ui = await settingsPane($)
  expect(await isPicked(ui, 'ctx-m')).toBe(true)
  await ui.press({ key: 'ctx-l' })
  expect(await isPicked(ui, 'ctx-l')).toBe(true)
  expect(await isPicked(ui, 'ctx-m')).toBe(false)
  expect(store.ctxSize).toBe('l')
})
