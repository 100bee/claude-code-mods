// Entry point: hooks (session, tools, commands) and drawing the sidebar and the band above the prompt.
// 시작점: 훅(세션 · 도구 · 명령) 등록과 사이드바 · 프롬프트 위 띠 그리기.
// Settings are in settings.ts, UI text in i18n.ts. 설정은 settings.ts, 글자는 i18n.ts.

import { atom, read, update } from 'claude-code'
import type { CommandInfo, ConfigRow, EngineInterface, Register } from 'claude-code'

import type { Activity, CtxSize, CustomOpener, EdEntry, GitInfo, Here, Room, Span, Tab, UsageSnap, Worker } from '../types'

import { DANGER_AT, GREEN, ORANGE, RED, YELLOW, CACHE_TTL_MIN, ED_LIST_MAX, WIDE_AT, COL_GAP } from './settings'
import { PANE, ACTIVITY_MAX, WORKER_MAX, TURN_MAX, EMPTY_NOW } from './state'
import { lang, langOf, readLang, TABS, tabLabel, T, setLang } from './i18n'
import type { Lang } from './i18n'
import { k, bar, levelColor, limitColor, spark, untilText, normPath, baseName, cut, describeTool, ago, cacheLeft, cacheDur, cacheText, agoLive, cellWidth, fitCells, laneCells, runsOf, readAccent, isCtxSize, CTX_ROW_GAP, ctxBarWidth, ctxBar, refreshUsage, refreshGit, loadDiff } from './common'
import type { LaneSpan } from './common'
import { isRootDir, joinPath, parentOf, sizeText, refreshDir, globRe, runFileCmd, OPENERS, isBuiltinOpener, openerFor, addOpener, removeOpener, openExternal, openFolder } from './files'
import { samePath, refreshHere, loadRooms, saveRooms, nameThisRoom, pendingTitle, roomNameOf, goToRoom, ensureLoaded, folderKey, folderName, openElsewhere, newRoomHere, finishNewRoom, newRoomElsewhere, moveRoom, startup, clearPendingTitle } from './rooms'

// ── $.state 값 (여러 파일에 같은 줄로 선언: state.ts 설명 참고) ──
const tab = atom({ plugin: 'custom-sidebar', key: 'tab' } as const, 'usage' as Tab)
const isOpen = atom({ plugin: 'custom-sidebar', key: 'isOpen' } as const, false)
const usage = atom({ plugin: 'custom-sidebar', key: 'usage' } as const, null as UsageSnap | null, { shape: 'usage-1' })
const history = atom({ plugin: 'custom-sidebar', key: 'history' } as const, [] as number[], { shape: 'history-1' })
const git = atom({ plugin: 'custom-sidebar', key: 'git' } as const, null as GitInfo | null, { shape: 'git-1' })
// 변경 탭: Claude가 고친 파일만 보기
const gitMine = atom({ plugin: 'custom-sidebar', key: 'gitMine' } as const, false)
const touched = atom({ plugin: 'custom-sidebar', key: 'touched' } as const, [] as string[], { shape: 'touched-1' })
const selected = atom({ plugin: 'custom-sidebar', key: 'selected' } as const, null as string | null)
const diff = atom({ plugin: 'custom-sidebar', key: 'diff' } as const, '')
// 파일 탭: 보고 있는 폴더와 그 폴더의 목록
const edDir = atom({ plugin: 'custom-sidebar', key: 'edDir' } as const, null as string | null)
const edEntries = atom({ plugin: 'custom-sidebar', key: 'edEntries' } as const, [] as EdEntry[], { shape: 'ed-entries-1' })
// 파일을 누르면 어떤 프로그램으로 열지 (기본 VS Code, $.store에 기억)
// 기본 프로그램 이름(Opener) 또는 직접 추가한 프로그램의 id('custom:…')
const edOpener = atom({ plugin: 'custom-sidebar', key: 'edOpener' } as const, 'code' as string)
// 직접 추가한 프로그램 목록 ($.store에 기억), 추가 입력칸을 보일지
const edCustom = atom({ plugin: 'custom-sidebar', key: 'edCustom' } as const, [] as CustomOpener[], { shape: 'ed-custom-1' })
const edAdding = atom({ plugin: 'custom-sidebar', key: 'edAdding' } as const, false)
// $ 칸의 'ls *.java' 같은 이름 걸러 보기 (다른 폴더로 가면 풀림), 'cd -' 로 돌아갈 바로 전 폴더
const edFilter = atom({ plugin: 'custom-sidebar', key: 'edFilter' } as const, null as string | null)
// $ 칸을 사이드바 맨 아래에 고정할 때 목록은 직접 스크롤: 맨 위에 보이는 항목 번호
const edScroll = atom({ plugin: 'custom-sidebar', key: 'edScroll' } as const, 0)
// 마지막으로 그릴 때 $ 칸을 맨 아래에 고정했는지, 그때 사이드바 높이 (휠·화살표를 직접 받을지 정함)
const rooms = atom({ plugin: 'custom-sidebar', key: 'rooms' } as const, [] as Room[], { shape: 'rooms-1' })
const openFolders = atom({ plugin: 'custom-sidebar', key: 'openFolders' } as const, [] as string[], { shape: 'open-1' })
const moving = atom({ plugin: 'custom-sidebar', key: 'moving' } as const, null as string | null)
const creating = atom({ plugin: 'custom-sidebar', key: 'creating' } as const, null as string | null)
const here = atom({ plugin: 'custom-sidebar', key: 'here' } as const, null as Here | null, { shape: 'here-1' })
const activity = atom({ plugin: 'custom-sidebar', key: 'activity' } as const, [] as Activity[], { shape: 'activity-1' })
const workers = atom({ plugin: 'custom-sidebar', key: 'workers' } as const, [] as Worker[], { shape: 'workers-1' })
const turns = atom({ plugin: 'custom-sidebar', key: 'turns' } as const, [] as Span[], { shape: 'turns-1' })
const now$ = atom({ plugin: 'custom-sidebar', key: 'now' } as const, EMPTY_NOW, { shape: 'now-1' })
// 프롬프트 캐시 유지 시간(분). 엔진이 알려주지 않아서 설정의 CACHE_TTL_MIN으로 시작하고,
// 5분 넘게 쉬었다 보낸 요청이 캐시에 맞았는지 보고 60분/5분을 배움 ($.store에 저장)
const cacheTtl = atom({ plugin: 'custom-sidebar', key: 'cacheTtl' } as const, CACHE_TTL_MIN)
// 1분마다 바뀌는 값: 사이드바가 이걸 읽어서, 바뀔 때마다 엔진이 다시 그림 (남은 시간·경과 시간)
// 요청별 기록에서 펼친 요청(시작 시각), 30개 다 보기
const openTurns = atom({ plugin: 'custom-sidebar', key: 'openTurns' } as const, [] as number[])
const showAllTurns = atom({ plugin: 'custom-sidebar', key: 'showAllTurns' } as const, false)
const tick = atom({ plugin: 'custom-sidebar', key: 'tick' } as const, 0)
// ctx 바 길이 (/side ctx s|m|l). 저장소에도 둬서 다음 세션에도 유지
const ctxSize = atom({ plugin: 'custom-sidebar', key: 'ctxSize' } as const, 'm' as CtxSize)
async function setCtxSize($: EngineInterface, want: CtxSize) {
  await update($, ctxSize, () => want)
  await $.store.set('ctxSize', want)
}
// 설정 탭: 답변 언어 목록에 직접 추가한 언어, 추가 칸이 열려 있는지
const replyLangs = atom({ plugin: 'custom-sidebar', key: 'replyLangs' } as const, [] as string[])
const langAdding = atom({ plugin: 'custom-sidebar', key: 'langAdding' } as const, false)

// 파일 탭 목록이 사이드바에 고정돼 있는지, 그때 보이는 줄 수 (그리는 쪽에서 정함)
let filesPinned = false
let filesRows = 0

async function openPane($: EngineInterface, byPerson: boolean) {
  const args = { id: PANE, title: T().paneTitle }
  const r = await $.ui.open(byPerson ? { ...args, focus: true } : args)
  await update($, isOpen, () => r.isPlaced)
  return r
}

// $ 칸에서 Enter 뒤에도 키보드를 $ 칸에 둠 (이어서 cd·ls 를 칠 수 있게).
// Enter 처리가 끝난 뒤 엔진이 키를 채팅 입력창으로 돌려주므로, 그 다음에 다시 가져옴.
// 사이드바를 연 채로 다시 열면서 키를 받고, 링을 $ 칸으로. 안 되면 한 번 더 기다렸다 시도
function keepCmdFocus($: EngineInterface) {
  const grab = async () => {
    // 키가 채팅 입력창에 있으면 사이드바가 다시 받고, 이미 사이드바에 있으면 그대로
    await openPane($, true).catch(() => null)
    const r = await $.ui.focus({ requestId: PANE, key: 'ed-cmd' }).catch(() => ({ deny: 'error' }))
    return !('deny' in r) || !r.deny
  }
  $.clock.after(50, async () => {
    if (!(await grab())) $.clock.after(250, () => void grab())
  })
}

async function closePane($: EngineInterface) {
  await $.ui.close({ id: PANE })
  await update($, isOpen, () => false)
}

// ── 새로고침 버튼: 결과를 알림으로 (값이 같으면 화면이 그대로라 눌렸는지 알 수 없어서) ──
const whyOf = (err: unknown) => (err instanceof Error ? err.message : String(err)).split('\n')[0]!.slice(0, 80)
async function pressRefreshUsage($: EngineInterface) {
  try {
    const before = JSON.stringify(await read($, usage))
    const snap = await refreshUsage($)
    $.ui.toast(JSON.stringify(snap) === before ? T().usageSame : T().usageRefreshed)
  } catch (err) {
    $.ui.toast(T().refreshFailed(whyOf(err)))
  }
}
async function pressRefreshGit($: EngineInterface) {
  try {
    await refreshGit($)
    const info = await read($, git)
    $.ui.toast(info?.isRepo ? T().gitRefreshed(info.files.length) : T().gitNotRepo)
  } catch (err) {
    $.ui.toast(T().refreshFailed(whyOf(err)))
  }
}
async function pressRefreshDir($: EngineInterface) {
  try {
    await refreshDir($)
    $.ui.toast(T().filesRefreshed((await read($, edEntries)).length))
  } catch (err) {
    $.ui.toast(T().refreshFailed(whyOf(err)))
  }
}

// ── 설정 탭 도우미 ─────────────────────────────────────────

// 사이드바 언어를 설정 탭에서 골랐으면 그 언어로 고정 ($.store 'uiLang'). 안 골랐으면 답변 언어(/config Language)를 따라감
let uiLangPicked: Lang | null = null
const isLang = (v: unknown): v is Lang => v === 'ko' || v === 'en'

// 답변 언어 기본 버튼 (그 언어 이름 그대로 보여 줌: 지금 화면 언어를 못 읽어도 찾을 수 있게)
const REPLY_BUILTIN = ['한국어', 'English']
// 직접 추가할 수 있는 답변 언어 수
const REPLY_MAX = 8
// 같은 언어인지 비교용: 한국어·korean·ko 는 하나로, English·en 도 하나로, 나머지는 대소문자만 무시
const replyKey = (v: string) =>
  langOf(v) === 'ko' ? 'ko' : /^\s*(en|eng|english|영어)\b/i.test(v) ? 'en' : v.trim().toLowerCase()

// 설치된 mod: 그 mod의 명령이 있을 때(설치돼서 켜져 있을 때)만 줄을 그림. 켜기·끄기는 그 mod 명령의 on/off 그대로
const COMPANIONS = [
  { id: 'chat-theme', command: 'theme-chat' },
  { id: 'season-spinner', command: 'season-spinner' },
  { id: 'hotchi-gauge', command: 'hotchi' },
  { id: 'clawd-buddy', command: 'clawd' },
  { id: 'waddle-duck', command: 'duck' },
] as const
// clawd-buddy 꾸미기 방식 (/clawd style <방식>)
const CLAWD_STYLES = ['outfit', 'tint', 'full', 'plain'] as const
// chat-theme 대화창 모양 (/theme-chat box|line)
const CHAT_STYLES = ['box', 'line'] as const

// chat-theme 명령 설명의 <default|spring|…|box|line|on|off> 에서 팔레트 이름만 (팔레트가 늘어도 여기는 안 고쳐도 됨)
const palettesOf = (description: string) => {
  const m = /<([^>]+)>/.exec(description)
  return m ? m[1]!.split('|').map(x => x.trim()).filter(x => x && !['box', 'line', 'on', 'off'].includes(x)) : []
}

// 다른 mod가 공개한 값 읽기 (없거나 못 읽으면 undefined).
// 엔진 규칙: $.state 참조의 plugin·key 는 글자 그대로 적어야 해서 mod마다 따로 적음
const valueOf = (r: unknown) => (r as { value?: unknown } | undefined)?.value
async function chatPalette($: EngineInterface): Promise<string | null> {
  const colors = valueOf(await $.state.get({ plugin: 'chat-theme', key: 'colors' } as any).catch(() => undefined)) as
    | { palette?: unknown }
    | undefined
  return typeof colors?.palette === 'string' ? colors.palette : null
}
// chat-theme이 공개한 대화창 모양 (예전 버전이라 공개하지 않으면 undefined)
async function chatStyle($: EngineInterface) {
  const v = valueOf(await $.state.get({ plugin: 'chat-theme', key: 'style' } as any).catch(() => undefined))
  return typeof v === 'string' ? v : undefined
}
// clawd-buddy가 공개한 꾸미기 방식과 겨울 이스터에그 (예전 버전이라 공개하지 않으면 undefined)
async function clawdLook($: EngineInterface) {
  const style = valueOf(await $.state.get({ plugin: 'clawd-buddy', key: 'style' } as any).catch(() => undefined))
  const shave = valueOf(await $.state.get({ plugin: 'clawd-buddy', key: 'shave' } as any).catch(() => undefined))
  const rudolph = valueOf(await $.state.get({ plugin: 'clawd-buddy', key: 'rudolph' } as any).catch(() => undefined))
  return {
    style: typeof style === 'string' ? style : undefined,
    shave: typeof shave === 'boolean' ? shave : undefined,
    rudolph: typeof rudolph === 'boolean' ? rudolph : undefined,
  }
}
// 켜짐/꺼짐을 isOn 으로 공개한 mod만 true/false, 모르면 null
async function companionIsOn($: EngineInterface, plugin: string): Promise<boolean | null> {
  const get = async () => {
    switch (plugin) {
      case 'chat-theme':
        return $.state.get({ plugin: 'chat-theme', key: 'isOn' } as any)
      case 'season-spinner':
        return $.state.get({ plugin: 'season-spinner', key: 'isOn' } as any)
      case 'hotchi-gauge':
        return $.state.get({ plugin: 'hotchi-gauge', key: 'isOn' } as any)
      case 'clawd-buddy':
        return $.state.get({ plugin: 'clawd-buddy', key: 'isOn' } as any)
      case 'waddle-duck':
        return $.state.get({ plugin: 'waddle-duck', key: 'isOn' } as any)
      case 'waddle-duck-windows':
        return $.state.get({ plugin: 'waddle-duck-windows', key: 'isOn' } as any)
      default:
        return undefined
    }
  }
  const v = valueOf(await get().catch(() => undefined))
  return typeof v === 'boolean' ? v : null
}

// ── 훅 등록 ────────────────────────────────────────────────

export const register: Register = on => {
  let warnedAt = 0
  // 이번 턴 전에 얼마나 쉬었는지 (캐시 유지 시간 배우기용)
  let idleBeforeTurn = 0

  // 명령 정보 (지금 언어로). $ 는 넘기지 않고 객체만 만들어서 $.command.register 에 바로 넣음
  const sideSpec = () => ({
    name: 'side',
    description: T().sideDesc,
    argumentHint: T().sideHint(TABS.length),
    immediate: true as const,
  })
  const roomSpec = () => ({
    name: 'room',
    description: T().roomDesc,
    argumentHint: T().roomHint,
  })

  on('session.start', async ($, e, next) => {
    const savedUi = await $.store.get('uiLang')
    uiLangPicked = isLang(savedUi) ? savedUi : null
    setLang(uiLangPicked ?? (await readLang($)))
    const savedReply = await $.store.get('replyLangs')
    if (Array.isArray(savedReply)) {
      await update($, replyLangs, () => savedReply.filter((x): x is string => typeof x === 'string').slice(0, REPLY_MAX))
    }
    await $.command.register(sideSpec())
    await $.command.register(roomSpec())
    await startup($)
    const savedCtx = await $.store.get('ctxSize')
    if (isCtxSize(savedCtx)) await update($, ctxSize, () => savedCtx)
    const savedTtl = await $.store.get('cacheTtl')
    // 배운 값이 없으면 기본값으로 (reload 전 세션에 남은 예전 기본값 5분도 덮어씀)
    await update($, cacheTtl, () => (savedTtl === 5 || savedTtl === 60 ? savedTtl : CACHE_TTL_MIN))
    // 캐시 남은 시간·작업 경과 시간·리셋 시각 같은 표시를 1분마다 갱신 (분 단위로만 보여서)
    // (그리는 쪽이 tick을 읽으므로 값이 바뀌면 반드시 다시 그려짐. invalidate는 보조)
    $.clock.every(60_000, () => {
      void update($, tick, n => (n + 1) % 1_000_000).catch(() => {})
      // 다른 창에서 만든 채팅방도 1분 안에 보이게
      void loadRooms($).catch(() => {})
      $.ui.invalidate('ui.render')
    })
    // 넓은 터미널이면 자동으로 오른쪽에 붙음
    // CLI(터미널) 전용: 데스크톱 앱 등에서는 저절로 열지 않음
    if (e.surface === 'terminal') void openPane($, false)
    return next(e)
  })

  // /config에서 언어를 바꾸면 바로 따라감 (명령 안내, 사이드바·프롬프트 위 띠 글자)
  // 설정 탭에서 사이드바 언어를 따로 골랐으면 그대로 둠
  on('config.set', async ($, e, next) => {
    const r = await next(e)
    if (e.key === 'language' && !r.deny && !uiLangPicked) {
      setLang(langOf(e.value))
      await $.command.register(sideSpec()).catch(() => {})
      await $.command.register(roomSpec()).catch(() => {})
      $.ui.invalidate('ui.render')
    }
    return r
  })

  // /clear, /resume, /branch 뒤에도 데이터 다시 불러오기
  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, async ($, e, next) => {
    // 이 시점에 직접 물어보면 이전 채팅 ID가 나올 수 있어서, 신호에 실린 ID를 씀
    await startup($, { id: e.session_id, cwd: e.cwd })
    if (e.source === 'clear') await finishNewRoom($, { id: e.session_id, cwd: e.cwd })
    // 새 대화(/clear)나 다른 대화(/resume)로 바뀌면 활동 탭·지금 상황을 비움 (/branch는 이어지는 대화라 둠)
    if (e.source === 'clear' || e.source === 'resume') {
      await update($, activity, () => [])
      await update($, workers, () => [])
      await update($, turns, () => [])
      await update($, openTurns, () => [])
      await update($, now$, () => EMPTY_NOW)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  // 채팅방으로 이동(resume)하면 그 채팅방 이름을 제목으로
  on('classic.SessionStart', async ($, e, next) => {
    const result = await next(e)
    const name = await roomNameOf($, e.session_id)
    if (name && e.session_title !== name) return { ...result, sessionTitle: name }
    return result
  }).catch(($, e, next) => next(e))

  // /rename이 실패했으면 다음 프롬프트를 보낼 때 제목을 바꿈
  on('classic.UserPromptSubmit', async ($, e, next) => {
    const result = await next(e)
    const name = pendingTitle
    if (!name || e.agent_id) return result
    clearPendingTitle()
    return e.session_title === name ? result : { ...result, sessionTitle: name }
  }).catch(($, e, next) => next(e))

  // 메시지를 보낼 때마다: 사람이 보낸 요청은 '요청'으로, 백그라운드 작업 끝남 알림은 활동 탭에,
  // 그리고 '지금 채팅'·폴더 표시를 바로잡음 (classic 훅이 막혀도 동작)
  on('prompt.submit', async ($, e, next) => {
    try {
      if ((e.origin.kind === 'composer' || e.origin.kind === 'bridge') && !e.command && e.text.trim()) {
        const ask = cut(e.text, 80)
        await update($, now$, n => ({ ...n, ask }))
      } else if (e.origin.kind === 'task-notification') {
        const t = await $.clock.now()
        const word = /<status>\s*(\w+)\s*<\/status>/.exec(e.text)?.[1] ?? 'completed'
        const failed = word === 'failed' || word === 'killed'
        await update($, workers, ws =>
          ws.map(w =>
            w.status === 'running' && e.text.includes(w.id)
              ? { ...w, status: failed ? ('failed' as const) : ('done' as const), endedAt: t }
              : w,
          ),
        )
      }
    } catch {}
    const result = await next(e)
    try {
      const id = await $.session.id()
      const cwd = await $.session.cwd()
      const cur = await read($, here)
      if (!cur || cur.id !== id || cur.cwd !== cwd) await update($, here, () => ({ id, cwd }))
      await finishNewRoom($, { id, cwd })
    } catch {}
    return result
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'side' }, async ($, e) => {
    // CLI(터미널) 전용: 터미널이 붙어 있지 않으면 열지 않음
    const surfaces = await $.session.surfaces().catch(() => [] as readonly string[])
    if (!surfaces.includes('terminal')) return { text: T().cliOnly }
    const arg = (e.args ?? '').trim()
    // /side 번호, /side 탭이름: 그 탭으로 바꾸고 사이드바를 열어 키보드를 넘김 (Esc 로 입력창)
    // /side ctx s|m|l: 프롬프트 위 ctx 바 길이
    const ctxArg = /^ctx(?:\s+(\S+))?$/i.exec(arg)
    if (ctxArg) {
      const want = (ctxArg[1] ?? '').toLowerCase()
      const names = T().ctxNames
      if (!isCtxSize(want)) {
        const cur = await read($, ctxSize)
        return { text: T().ctxNow(cur, names[cur]) }
      }
      await setCtxSize($, want)
      return { text: T().ctxSet(want, names[want]) }
    }
    if (arg) {
      const want = arg.toLowerCase()
      // 번호, 내부 id, 한국어 이름, 영어 이름 (어느 언어로 써도 받음)
      const t = TABS.find(x => x.num === want || x.id === want || x.ko === arg || x.en.toLowerCase() === want)
      if (!t) return { text: T().noTab(arg, TABS.map(x => `${x.num} ${tabLabel(x)}`).join(' · ')) }
      await update($, tab, () => t.id)
      if (t.id === 'rooms') await loadRooms($).catch(() => {})
      if (t.id === 'edit') await refreshDir($).catch(() => {})
      const r = await openPane($, true)
      if (!r.isPlaced) return { text: T().noSpace }
      return { text: T().tabOpened(t.num, tabLabel(t)) }
    }
    const panes = await $.ui.panes()
    const shown = panes.some(p => p.id === PANE && p.isShown)
    if (shown) {
      await closePane($)
      return { text: T().closed }
    }
    await openPane($, true)
    return { text: T().opened(TABS.length) }
  })

  on('command.run', { command: 'room' }, async ($, e) => {
    await loadRooms($)
    await refreshHere($)
    const arg = (e.args ?? '').trim()
    const cur = await read($, here)
    const local = (await read($, rooms)).filter(r => !cur || samePath(r.cwd, cur.cwd))

    if (arg.startsWith('+')) {
      const name = arg.slice(1).trim()
      if (!name) return { text: T().roomNeedName }
      await nameThisRoom($, name)
      return { text: T().roomSaved(name) }
    }
    if (!arg) {
      if ((await read($, rooms)).length === 0) return { text: T().roomNone }
      const lines = local.map(r => (cur?.id === r.id ? `● ${r.name} ${T().nowTag}` : `→ ${r.name}`))
      const others = (await read($, rooms)).filter(r => !local.includes(r))
      const otherLines = others.map(r => `↗ ${r.name}  (${folderName(r.cwd)})`)
      return {
        text:
          T().roomListTitle +
          '\n' +
          (lines.length ? lines.join('\n') : T().roomEmptyHere) +
          (otherLines.length ? '\n\n' + T().roomOtherFolders + '\n' + otherLines.join('\n') : '') +
          '\n\n' +
          T().roomGoHint,
      }
    }
    const all = await read($, rooms)
    const others = all.filter(r => !local.includes(r))
    const lower = arg.toLowerCase()
    const room =
      local.find(r => r.name === arg) ??
      others.find(r => r.name === arg) ??
      local.find(r => r.name.toLowerCase().startsWith(lower)) ??
      others.find(r => r.name.toLowerCase().startsWith(lower))
    if (!room) return { text: T().noSuchRoom(arg) }
    if (cur?.id === room.id) return { text: T().alreadyRoom(room.name) }
    void goToRoom($, room)
    return cur && !samePath(cur.cwd, room.cwd)
      ? { text: T().openingElsewhere(room.name, folderName(room.cwd)) }
      : { text: T().switching(room.name) }
  })

  // 파일 탭에서 $ 칸을 맨 아래에 고정했을 때: 사이드바 전체 대신 파일 목록만 움직임
  on('ui.scroll', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
    if (!filesPinned || (await read($, tab)) !== 'edit') return next(e)
    const filter = await read($, edFilter)
    const entries = await read($, edEntries)
    const n = filter ? entries.filter(x => globRe(filter).test(x.name)).length : entries.length
    // 끝까지 내려도 목록이 반쯤은 차 보이게
    const max = Math.max(0, n - Math.max(1, Math.floor(filesRows / 2)))
    await update($, edScroll, o => Math.max(0, Math.min(max, o + e.by)))
    return {}
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) await update($, isOpen, () => false)
    return next(e)
  }).catch(($, e, next) => next(e))

  // 도구 호출마다: 활동 기록, '지금' 표시, 할 일, 백그라운드 셸, Claude가 수정한 파일
  on('tool.call', async ($, e, next) => {
    const args = e as unknown as Record<string, unknown>
    const id = e.tool_use_id
    const tool = String(e.tool)
    const startedAt = await $.clock.now()
    const { label, copy } = describeTool(args)
    try {
      await update($, activity, list =>
        [...list, { id, at: startedAt, tool, label, copy, status: 'run' as const }].slice(-ACTIVITY_MAX),
      )
      const todos = tool === 'TodoWrite' && Array.isArray(args.todos) ? (args.todos as { status?: string; activeForm?: string; content?: string }[]) : null
      await update($, now$, n => ({
        ...n,
        doing: tool + (label ? ': ' + label : ''),
        doingSince: startedAt,
        waiting: tool === 'AskUserQuestion' ? T().answerQuestion : n.waiting,
        todo: todos
          ? {
              done: todos.filter(t => t.status === 'completed').length,
              total: todos.length,
              current: (() => {
                const t = todos.find(x => x.status === 'in_progress')
                return t ? t.activeForm || t.content || null : null
              })(),
            }
          : n.todo,
      }))
    } catch {}

    const result = await next(e)

    try {
      const endedAt = await $.clock.now()
      const status: Activity['status'] =
        'deny' in result && typeof result.deny === 'string' ? 'denied' : result.isError ? 'fail' : 'ok'
      await update($, activity, list => list.map(a => (a.id === id ? { ...a, status, ms: endedAt - startedAt } : a)))
      await update($, now$, n => ({ ...n, waiting: null, doing: n.isBusy ? T().thinking : null, doingSince: endedAt }))
      // 백그라운드로 돌린 셸: 끝났다는 알림이 올 때까지 활동 탭 위쪽에 보임
      const bgId = (result.result as { backgroundTaskId?: unknown } | undefined)?.backgroundTaskId
      if (status === 'ok' && typeof bgId === 'string') {
        await update($, workers, ws =>
          [...ws, { id: bgId, kind: 'shell' as const, label: label || tool, startedAt, status: 'running' as const }].slice(-WORKER_MAX),
        )
      }
      if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
        const raw = typeof args.file_path === 'string' ? args.file_path : args.notebook_path
        if (typeof raw === 'string') {
          const p = normPath(raw)
          await update($, touched, list => [...list.filter(x => x !== p), p].slice(-100))
        }
      }
    } catch {}
    return result
  }).catch(($, e, next) => next(e))

  // 권한 승인 창이 뜰 때 (조직 보안 가드로 classic 훅이 막히면 이 표시만 빠짐)
  on('classic.PermissionRequest', async ($, e, next) => {
    await update($, now$, n => ({ ...n, waiting: T().needApproval(e.tool_name) }))
    return next(e)
  }).catch(($, e, next) => next(e))

  // 턴 시작: 메인이면 '생각 중', 서브에이전트면 활동 탭에 추가
  on('turn.start', async ($, e, next) => {
    try {
      const t = await $.clock.now()
      const agentId = e.agentId
      if (agentId) {
        const info = (await $.agent.list().catch(() => [])).find(a => a.id === agentId)
        const label = info?.description || info?.type || T().subagent
        await update($, workers, ws =>
          ws.some(w => w.id === agentId)
            ? ws.map(w => (w.id === agentId ? { ...w, status: 'running' as const } : w))
            : [...ws, { id: agentId, kind: 'agent' as const, label, startedAt: t, status: 'running' as const }].slice(-WORKER_MAX),
        )
      } else {
        const prev = await read($, now$)
        idleBeforeTurn = prev.lastReplyAt === null ? 0 : t - prev.lastReplyAt
        await update($, now$, n => ({ ...n, isBusy: true, doing: T().thinking, doingSince: t, waiting: null }))
        const text = e.text.trim() ? cut(e.text, 80) : prev.ask ?? ''
        await update($, turns, list => [...list, { start: t, text }].slice(-TURN_MAX))
      }
    } catch {}
    return next(e)
  }).catch(($, e, next) => next(e))

  // (prompt.submit 훅은 하나만 둘 수 있어서 아래 '지금 채팅' 훅에서 같이 처리)

  // 턴이 끝날 때마다: 사용량·Git 갱신, 경고, 캐시 시각
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    // 서브에이전트의 턴: 활동 탭에서 끝남 표시만
    if (e.agentId) {
      const agentId = e.agentId
      try {
        const t = await $.clock.now()
        await update($, workers, ws =>
          ws.map(w =>
            w.id === agentId
              ? { ...w, status: e.reason === 'error' ? ('failed' as const) : ('done' as const), endedAt: t }
              : w,
          ),
        )
      } catch {}
      return result
    }
    try {
      const t = await $.clock.now()
      await update($, now$, n => ({ ...n, isBusy: false, doing: null, doingSince: null, waiting: null, lastReplyAt: t }))
      await update($, turns, list =>
        list.map((s, i) => (i === list.length - 1 && s.end === undefined ? { ...s, end: t, isFailed: e.reason === 'error' } : s)),
      )
      // 캐시 유지 시간 배우기: 5분 넘게 쉬었는데 캐시에서 읽었으면 60분, 못 읽었으면 5분
      const u = e.usage
      if (u && idleBeforeTurn > 5.5 * 60_000 && idleBeforeTurn < 55 * 60_000) {
        const hit = u.cache_read_input_tokens > u.input_tokens + u.cache_creation_input_tokens
        const ttl = hit ? 60 : 5
        if ((await read($, cacheTtl)) !== ttl) {
          await update($, cacheTtl, () => ttl)
          await $.store.set('cacheTtl', ttl)
        }
      }
      idleBeforeTurn = 0
    } catch {}
    try {
      const before = (await read($, usage))?.tokens ?? 0
      const snap = await refreshUsage($)
      await update($, history, list => [...list, Math.max(0, snap.tokens - before)].slice(-12))
      if (snap.percent >= DANGER_AT && warnedAt < DANGER_AT) {
        $.ui.toast(T().ctxWarn(snap.percent))
        warnedAt = DANGER_AT
      } else if (snap.percent < DANGER_AT) {
        // 주황(50~70%)은 색으로만 알리고, 빨강 넘을 때만 알림
        warnedAt = 0
      }
    } catch {}
    void refreshGit($).catch(() => {})
    return result
  })
  // ── 프롬프트 위 띠: 사이드바 버튼 + 컨텍스트 한 줄 ─────────
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // CLI(터미널) 전용: 데스크톱 앱 · VS Code · 모바일에서는 버튼·ctx 바를 그리지 않음
    if (e.props.hasSurvey || e.surface !== 'terminal') return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    const open = await read($, isOpen)
    const u = await read($, usage)
    // 막대 색은 chat-theme 팔레트를 따라감 (테마를 바꾸면 바로 다시 그려짐)
    const accent = await readAccent($)
    ensureLoaded($, await read($, here))
    const theirs = await next(e)
    return (
      <Box flexDirection="column">
        {theirs}
        <Box flexDirection="row" columnGap={CTX_ROW_GAP}>
          <Button
            key="toggle-side"
            label={open ? T().sideOpen : T().sideClosed}
            onPress={() => (open ? closePane($) : openPane($, true))}
          />
          {u && ctxBar(Text, u.percent, accent, ctxBarWidth(e.props.bodyColumns ?? 80, await read($, ctxSize)))}
        </Box>
      </Box>
    )
  })

  // ── 사이드바 본체 ─────────────────────────────────────────
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text, Button } = ui
    // CLI(터미널) 전용: 터미널 말고 다른 화면이 같은 사이드바를 그리려 하면 비워 둠
    if (e.surface !== 'terminal') return <Box />
    const width = Math.max(20, e.props.bodyColumns)
    // 탭 줄: 두 칸 간격으로 한 줄에 안 들어가면 한 칸으로 (영어 탭 6개가 46칸에 들어가게)
    const tabsWidth = TABS.reduce((n, t) => n + cellWidth(tabLabel(t)), 0)
    const tabGap = tabsWidth + (TABS.length - 1) * 2 <= width ? 2 : 1
    // 사이드바를 넓히면 두 칸으로 나눔 (사용량: 왼쪽·오른쪽, 변경: 파일 목록·diff)
    const wide = width >= WIDE_AT
    const colW = wide ? Math.floor((width - COL_GAP) / 2) : width
    const saved = await read($, tab)
    const current: Tab = TABS.some(t => t.id === saved) ? saved : 'usage'
    // 파일 탭은 $ 칸을 사이드바 맨 아래에 고정: 사이드바 높이에 맞춰 그리고 목록만 직접 스크롤
    const pinned = current === 'edit' && 'Input' in ui && e.props.placement === 'dock' && e.props.scroll.bodyRows >= 10
    filesPinned = pinned
    filesRows = e.props.scroll.bodyRows
    const now = await $.clock.now()
    const at = await read($, here)
    ensureLoaded($, at)
    const accent = await readAccent($)
    await read($, tick)
    const st = await read($, now$)
    const ttl = await read($, cacheTtl)
    const left = cacheLeft(st, ttl, now)
    // 캐시: 넉넉하면 흐리게, 1분 안 남으면 주황. 만료되면 다시 흐리게 (자리를 비운 동안 계속 경고하지 않음)
    const cacheColor = left === null || left <= 0 ? undefined : left < 60_000 ? ORANGE : undefined

    // 현재 탭: 강조색 + 굵게 + 밑줄, 나머지는 흐리게
    const tabButton = (id: Tab, label: string, hotkey: string) =>
      current === id ? (
        <Button key={'tab-' + id} label={label} hotkey={hotkey} plain onPress={() => update($, tab, () => id)}>
          <Text color={accent.main} weight="bold" underline>
            {label}
          </Text>
        </Button>
      ) : (
        <Button
          key={'tab-' + id}
          label={label}
          hotkey={hotkey}
          plain
          dimColor
          onPress={async () => {
            await update($, tab, () => id)
            // 다른 창에서 저장·삭제한 채팅방 반영 ('지금' 표시는 이동 직후 이전 ID가 나올 수 있어 건드리지 않음)
            if (id === 'rooms') await loadRooms($).catch(() => {})
            // 파일 탭: 그사이 생기거나 지워진 파일 반영
            if (id === 'edit') await refreshDir($).catch(() => {})
          }}
        />
      )

    // 섹션 제목: 굵은 글씨 + 오른쪽으로 흐린 구분선 (색은 데이터에만 씀)
    const heading = (text: string, w = width) => (
      <Text wrap="truncate-end">
        <Text weight="semibold">{text}</Text>
        <Text color={accent.soft}>{' ' + '─'.repeat(Math.max(2, w - cellWidth(text) - 1))}</Text>
      </Text>
    )

    // ── 탭 1: 사용량 ──
    const usageTab = async () => {
      const u = await read($, usage)
      const hist = await read($, history)
      if (!u) return <Text dimColor>{T().loadingUsage}</Text>
      // 막대 길이는 칸 폭에 맞춰 늘어남 (너무 길면 읽기 힘들어서 상한을 둠)
      const fit = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
      const barW = fit(colW - 6, 8, 60) // "████ 42%"
      const catW = fit(colW - 14 - 9, 6, 40) // 이름 14칸 · 막대 · "140.0k"
      const limitW = fit(colW - 8 - 7, 6, 40) // "5시간"·"5-hour" 8칸 · 막대 · "42%"
      const maxCat = Math.max(1, ...u.categories.map(c => c.tokens))
      const leftCol = (
        <Box flexDirection="column" rowGap={1} {...(wide ? { width: colW } : {})}>
          <Box flexDirection="column">
            {heading(T().context, colW)}
            <Text color={levelColor(u.percent, accent.gauge)}>
              {bar(u.percent / 100, barW)} {u.percent}%
            </Text>
            <Text dimColor>{T().tokens(k(u.tokens), k(u.window))}</Text>
            {u.percent >= DANGER_AT && (
              <Button
                key="compact"
                label={T().compactBtn}
                onPress={async () => {
                  try {
                    $.ui.toast(T().compacting)
                    await $.session.compact()
                    warnedAt = 0
                    await refreshUsage($)
                  } catch {
                    $.ui.toast(T().cantCompact)
                  }
                }}
              />
            )}
          </Box>

          {u.categories.length > 0 && (
            <Box flexDirection="column">
              {heading(T().breakdown, colW)}
              {u.categories.map(c => (
                <Box flexDirection="row" columnGap={1}>
                  <Box width={14}>
                    <Text wrap="truncate-end">{T().categories[c.name] ?? c.name}</Text>
                  </Box>
                  <Text color={accent.soft}>{bar(c.tokens / maxCat, catW)}</Text>
                  <Text dimColor>{k(c.tokens)}</Text>
                </Box>
              ))}
            </Box>
          )}
        </Box>
      )
      const rightCol = (
        <Box flexDirection="column" rowGap={1} {...(wide ? { width: colW } : {})}>
          {hist.length > 0 && (
            <Box flexDirection="column">
              {heading(T().perTurn(hist.length), colW)}
              <Text color={accent.main}>{spark(hist)}</Text>
              <Text dimColor>{T().lastTurn(k(hist[hist.length - 1] ?? 0), k(Math.max(...hist)))}</Text>
            </Box>
          )}

          <Box flexDirection="column">
            {heading(T().promptCache, colW)}
            {/* 컨텍스트 막대처럼 항상 막대 + % (남은 시간 비율). 작업 중이면 꽉 참, 응답 전·만료면 빔 */}
            {(() => {
              const ratio = st.isBusy ? 1 : left === null || left <= 0 ? 0 : left / (ttl * 60_000)
              const pct = Math.round(ratio * 100)
              const isLive = st.isBusy || (left !== null && left > 0)
              return (
                <Text color={isLive ? (cacheColor ?? accent.main) : undefined} dimColor={!isLive}>
                  {bar(ratio, barW)} {pct}%
                </Text>
              )
            })()}
            <Text dimColor>
              {st.isBusy
                ? T().cacheBusy
                : left === null
                  ? T().cacheFirst
                  : left > 0
                    ? T().cacheLeft(cacheDur(left))
                    : T().cacheExpiredLong}
              {T().cacheTtl(ttl)}
            </Text>
          </Box>

          <Box flexDirection="column">
            {heading(T().costLimits, colW)}
            {u.costUsd !== null && <Text>{T().sessionCost(u.costUsd.toFixed(2))}</Text>}
            {u.limits.length === 0 && <Text dimColor>{T().noLimits}</Text>}
            {u.limits.map(l => (
              <Box flexDirection="column">
                <Box flexDirection="row" columnGap={1}>
                  <Box width={8}>
                    <Text>{T().limits[l.kind] ?? l.kind}</Text>
                  </Box>
                  <Text color={limitColor(l.percentUsed, accent.gauge)}>{bar(l.percentUsed / 100, limitW)}</Text>
                  <Text>{Math.round(l.percentUsed)}%</Text>
                </Box>
                {l.resetsAt && <Text dimColor>{'         ' + untilText(l.resetsAt, now)}</Text>}
              </Box>
            ))}
          </Box>
        </Box>
      )
      return (
        <Box flexDirection="column" rowGap={1}>
          {/* 넓으면 왼쪽(컨텍스트·구성) | 오른쪽(턴별·비용) 두 칸, 좁으면 위아래로 */}
          {wide ? (
            <Box flexDirection="row" columnGap={COL_GAP}>
              {leftCol}
              {rightCol}
            </Box>
          ) : (
            <Box flexDirection="column" rowGap={1}>
              {leftCol}
              {rightCol}
            </Box>
          )}
          <Button
            key="refresh-usage"
            label={T().refresh}
            onPress={() => pressRefreshUsage($)}
          />
        </Box>
      )
    }

    // ── 탭 3: 변경 (Git) ──
    const gitTab = async () => {
      const info = await read($, git)
      const mine = await read($, touched)
      const sel = await read($, selected)
      const d = await read($, diff)
      const refresh = (
        <Button key="refresh-git" label={T().refresh} onPress={() => pressRefreshGit($)} />
      )
      if (!info) return <Text dimColor>{T().loadingGit}</Text>
      if (!info.isRepo)
        return (
          <Box flexDirection="column">
            <Text dimColor>{T().notRepo}</Text>
            {refresh}
          </Box>
        )
      const byClaude = (path: string) => mine.some(t => t.endsWith('/' + path) || t === path)
      const codeColor = (code: string) =>
        code.includes('?') ? GREEN : code.includes('D') ? RED : code.includes('A') ? GREEN : YELLOW
      const mineOnly = await read($, gitMine)
      const files = mineOnly ? info.files.filter(f => byClaude(f.path)) : info.files
      const fileList = files.length > 0 && (
        <Box flexDirection="column" {...(wide && sel ? { width: Math.max(30, Math.floor(width * 0.4)) } : {})}>
          {files.slice(0, wide ? 60 : 30).map((f, i) => (
            <Box flexDirection="row" columnGap={1}>
              <Text color={codeColor(f.code)}>{f.code.replace(/ /g, '·')}</Text>
              <Button
                key={'file-' + i}
                label={(sel === f.path ? '▸ ' : '') + f.path}
                plain
                dimColor={sel !== null && sel !== f.path}
                onPress={async () => {
                  if (sel === f.path) {
                    await update($, selected, () => null)
                    return
                  }
                  await update($, selected, () => f.path)
                  await update($, diff, () => T().loading)
                  await loadDiff($, f.path).catch(() => update($, diff, () => T().diffFail))
                }}
              />
              {f.add !== undefined && (
                <Text>
                  <Text color={GREEN}>+{f.add}</Text> <Text color={RED}>−{f.del}</Text>
                </Text>
              )}
              {byClaude(f.path) && <Text color={accent.main}>●</Text>}
            </Box>
          ))}
          {files.length > (wide ? 60 : 30) && <Text dimColor>{T().more(files.length - (wide ? 60 : 30))}</Text>}
        </Box>
      )
      // 최근 커밋 5개: 해시 · 제목 · 얼마 전
      const since = (at: number) => {
        const m = Math.max(0, Math.floor((now - at) / 60_000))
        return m < 60 ? T().agoShort(m, 'm') : m < 24 * 60 ? T().agoShort(Math.floor(m / 60), 'h') : T().agoShort(Math.floor(m / 1440), 'd')
      }
      const commits = (info.commits ?? []).length > 0 && (
        <Box flexDirection="column">
          {heading(T().recentCommits)}
          {info.commits!.map(c => (
            <Text wrap="truncate-end">
              <Text color={accent.main}>{c.hash}</Text> {c.subject} <Text dimColor>· {since(c.at)}</Text>
            </Text>
          ))}
        </Box>
      )
      // Claude가 고친 것만 보기 · 커밋 메시지 부탁 (입력칸에 채우기만, 보내는 건 사람이)
      const tools = (
        <Box flexDirection="row" columnGap={2} flexWrap="wrap">
          <Button
            key="git-mine"
            label={mineOnly ? T().showAll : T().mineOnly}
            plain
            onPress={() => update($, gitMine, v => !v)}
          />
          <Button
            key="git-commit-msg"
            label={T().commitMsgBtn}
            plain
            onPress={async () => {
              await $.prompt.fill({ text: T().commitAsk })
              $.ui.toast(T().commitFilled)
            }}
          />
        </Box>
      )
      const diffView = sel && (
        <Box flexDirection="column" {...(wide ? { flexGrow: 1, flexShrink: 1 } : {})}>
          {heading(sel)}
          <ui.Code source={d} format="diff" />
        </Box>
      )
      return (
        <Box flexDirection="column" rowGap={1}>
          <Box flexDirection="column">
            <Text weight="semibold">
              ⎇ {info.branch}
              {info.ahead > 0 ? `  ↑${info.ahead}` : ''}
              {info.behind > 0 ? `  ↓${info.behind}` : ''}
            </Text>
            <Text dimColor>
              {T().changedCount(info.files.length)}
              <Text color={accent.main}>●</Text>
              {T().byClaude}
            </Text>
          </Box>
          {info.files.length > 0 && tools}
          {info.files.length === 0 && <Text dimColor>{T().clean}</Text>}
          {mineOnly && info.files.length > 0 && files.length === 0 && <Text dimColor>{T().noMine}</Text>}
          {/* 넓으면 파일 목록 | diff 나란히, 좁으면 위아래로 */}
          {wide && diffView ? (
            <Box flexDirection="row" columnGap={COL_GAP}>
              {fileList}
              {diffView}
            </Box>
          ) : (
            <Box flexDirection="column" rowGap={1}>
              {fileList}
              {diffView}
            </Box>
          )}
          {commits}
          {refresh}
        </Box>
      )
    }

    // ── 탭 2: 채팅방 ──
    const roomsTab = async () => {
      const cur = await read($, here)
      const allRooms = await read($, rooms)
      const localRooms = allRooms.filter(r => !cur || samePath(r.cwd, cur.cwd))
      const opened = await read($, openFolders)
      // 다른 폴더 채팅방을 폴더별로 묶음
      const groups: { key: string; cwd: string; list: Room[] }[] = []
      for (const r of allRooms) {
        if (localRooms.includes(r)) continue
        const key = folderKey(r.cwd)
        const g = groups.find(x => x.key === key)
        if (g) g.list.push(r)
        else groups.push({ key, cwd: r.cwd, list: [r] })
      }
      const movingId = await read($, moving)
      const creatingKey = await read($, creating)
      // 폴더 이름 옆 + : 누르면 새 채팅방 이름 칸이 열림
      const plusButton = (k: string, key: string) =>
        'Input' in ui ? (
          <Button
            key={key}
            label="+"
            plain
            dimColor={creatingKey !== k}
            onPress={() => update($, creating, c => (c === k ? null : k))}
          />
        ) : null
      const newRoomPanel = (k: string, keyBase: string, hint: string, make: (name: string) => Promise<unknown>) =>
        creatingKey === k && 'Input' in ui ? (
          <Box flexDirection="column">
            <Text dimColor>{'   ' + hint}</Text>
            <ui.Input
              key={keyBase}
              label={T().newChat}
              placeholder={T().newChatPh}
              value=""
              submitLabel={T().create}
              onSubmit={async (value: string) => {
                const name = value.trim()
                if (!name) return
                await update($, creating, () => null)
                await make(name)
              }}
            />
            <Button key={keyBase + '-cancel'} label={'   ' + T().cancel} plain dimColor onPress={() => update($, creating, () => null)} />
          </Box>
        ) : null
      // 옮기기를 누른 채팅방 아래에 뜨는 칸: 지금 폴더·다른 채팅방 폴더 중 고르거나 경로 입력
      const movePanel = (r: Room, k: string) => {
        const choices: string[] = []
        for (const c of [...(cur ? [cur.cwd] : []), ...allRooms.map(x => x.cwd)]) {
          if (!samePath(c, r.cwd) && !choices.some(x => samePath(x, c))) choices.push(c)
        }
        const go = async (to: string) => {
          if (await moveRoom($, r, to)) await update($, moving, () => null)
        }
        return (
          <Box flexDirection="column">
            <Text dimColor>{'   ' + T().moveTo(r.name)}</Text>
            {choices.map((c, ci) => (
              <Button
                key={`${k}-to-${ci}`}
                label={`   → ${folderName(c)}${cur && samePath(c, cur.cwd) ? ' ' + T().hereFolder : ''}`}
                plain
                onPress={() => go(c)}
              />
            ))}
            {'Input' in ui && (
              <ui.Input
                key={`${k}-path`}
                label={T().pathLabel}
                placeholder={T().pathPh}
                value=""
                submitLabel={T().move}
                onSubmit={async (value: string) => {
                  if (value.trim()) await go(value)
                }}
              />
            )}
            <Button key={`${k}-cancel`} label={'   ' + T().cancel} plain dimColor onPress={() => update($, moving, () => null)} />
          </Box>
        )
      }
      const moveButton = (r: Room, k: string) => (
        <Button
          key={k}
          label={T().move}
          plain
          dimColor
          onPress={() => update($, moving, id => (id === r.id ? null : r.id))}
        />
      )
      return (
        <Box flexDirection="column" rowGap={1}>
          <Box flexDirection="column">
            {'Input' in ui && (
              <ui.Input
                key="room-name"
                label={T().nameLabel}
                placeholder={T().namePh}
                value=""
                submitLabel={T().save}
                onSubmit={async (value: string) => {
                  const name = value.trim()
                  if (name) await nameThisRoom($, name)
                }}
              />
            )}
            {cur && (
              <Box flexDirection="row" columnGap={1}>
                <Text weight="semibold">{folderName(cur.cwd)}</Text>
                <Text dimColor>{T().hereFolder}</Text>
                {plusButton('here', 'new-room-here-open')}
              </Box>
            )}
            {newRoomPanel('here', 'new-room-here', T().newHereHint, name => newRoomHere($, name))}
            {localRooms.length === 0 && <Text dimColor>{T().noRoomsHere}</Text>}
            {localRooms.map((r, i) => {
              const isHere = cur?.id === r.id
              return (
                <Box flexDirection="column">
                <Box flexDirection="row" columnGap={1}>
                  <Button
                    key={'room-' + i}
                    label={(isHere ? '● ' : '→ ') + r.name}
                    plain
                    dimColor={isHere}
                    onPress={() => goToRoom($, r)}
                  />
                  {isHere && <Text dimColor>{T().nowTag}</Text>}
                  {!isHere && moveButton(r, 'room-move-' + i)}
                  <Button
                    key={'room-del-' + i}
                    label="x"
                    plain
                    dimColor
                    onPress={() => saveRooms($, l => l.filter(x => x.id !== r.id))}
                  />
                </Box>
                {movingId === r.id && !isHere && movePanel(r, 'room-move-' + i)}
                </Box>
              )
            })}
            <Text dimColor>{T().roomCmdHint}</Text>
          </Box>

          {groups.length > 0 && (
            <Box flexDirection="column">
              {heading(T().otherFolders)}
              <Text dimColor>{T().otherHint}</Text>
              {groups.map((g, gi) => {
                const isOpen = opened.includes(g.key)
                return (
                  <Box flexDirection="column">
                    <Box flexDirection="row" columnGap={1}>
                      <Button
                        key={'folder-' + gi}
                        label={`${isOpen ? '▾' : '▸'} ${folderName(g.cwd)} (${g.list.length})`}
                        plain
                        onPress={() =>
                          update($, openFolders, l => (l.includes(g.key) ? l.filter(k => k !== g.key) : [...l, g.key]))
                        }
                      />
                      {plusButton(g.key, `new-room-open-${gi}`)}
                    </Box>
                    {newRoomPanel(g.key, `new-room-${gi}`, T().newElsewhereHint(folderName(g.cwd)), name =>
                      newRoomElsewhere($, g.cwd, name),
                    )}
                    {isOpen && (
                      <Text dimColor wrap="truncate-start">
                        {'   ' + g.cwd}
                      </Text>
                    )}
                    {isOpen &&
                      g.list.map((r, ri) => (
                        <Box flexDirection="column">
                          <Box flexDirection="row" columnGap={1}>
                            <Text>{'  '}</Text>
                            <Button
                              key={`far-${gi}-${ri}`}
                              label={'↗ ' + r.name}
                              plain
                              onPress={() => openElsewhere($, r)}
                            />
                            {moveButton(r, `far-move-${gi}-${ri}`)}
                            <Button
                              key={`far-del-${gi}-${ri}`}
                              label="x"
                              plain
                              dimColor
                              onPress={() => saveRooms($, l => l.filter(x => x.id !== r.id))}
                            />
                          </Box>
                          {movingId === r.id && movePanel(r, `far-move-${gi}-${ri}`)}
                        </Box>
                      ))}
                  </Box>
                )
              })}
            </Box>
          )}
          {/* 맨 아래: 다른 창·다른 폴더에서 저장·삭제한 채팅방까지 다시 불러옴 */}
          <Button
            key="refresh-rooms"
            label={T().refresh}
            onPress={async () => {
              await loadRooms($).catch(() => {})
              $.ui.toast(T().roomsReloaded)
            }}
          />
        </Box>
      )
    }

    // ── 탭 5: 파일 (폴더 목록. 파일을 누르면 연결된 프로그램으로 열림) ──
    const filesTab = async () => {
      const dir = await read($, edDir)
      const entries = await read($, edEntries)
      if (!dir) {
        return (
          <Box flexDirection="column">
            <Text dimColor>{T().loadingFolder}</Text>
            <Button key="ed-refresh" label={T().refresh} plain dimColor onPress={() => pressRefreshDir($)} />
          </Box>
        )
      }
      const cwd = at?.cwd ? normPath(at.cwd).replace(/\/+$/, '') : ''
      const shortOf = (p: string) =>
        cwd && p.toLowerCase().startsWith(cwd.toLowerCase() + '/') ? p.slice(cwd.length + 1) : p
      const filter = await read($, edFilter)
      const visible = filter ? entries.filter(x => globRe(filter).test(x.name)) : entries
      const offset = pinned ? Math.max(0, Math.min(await read($, edScroll), Math.max(0, visible.length - 1))) : 0
      const shown = visible.slice(offset, offset + ED_LIST_MAX)
      // 한 줄에 한 파일: 긴 이름은 …으로 자르고 크기는 오른쪽 5칸
      const nameW = Math.max(8, width - 9)

      // 열 프로그램: 기본 다섯 + 직접 추가한 것 + '+ 프로그램 추가…'
      const custom = await read($, edCustom)
      const picked = await read($, edOpener)
      const adding = await read($, edAdding)
      const pickedCustom = custom.find(c => c.id === picked)
      const ADD = '__add'
      // 운영체제마다 다른 예시·도움말
      const os = adding
        ? (await $.env.get('OS')) === 'Windows_NT'
          ? 'win'
          : (await $.process.run(['uname'], { timeoutMs: 5_000 }).catch(() => null))?.stdout.trim() === 'Darwin'
            ? 'mac'
            : 'linux'
        : 'win'
      const addHelp = T().addHelp[os]
      // 열 프로그램: 터미널의 선택 상자(Select)는 키보드로만 바뀌어서, 마우스로 누를 수 있는 버튼 줄로
      const isWinOS = (await $.env.get('OS')) === 'Windows_NT'
      const current = pickedCustom ? picked : openerFor(picked, isWinOS)
      const choices = [
        ...OPENERS.filter(o => o !== 'ask' || isWinOS).map(o => ({ value: o as string, label: T().openers[o] })),
        ...custom.map(c => ({ value: c.id, label: c.label })),
        { value: ADD, label: T().addApp },
      ]
      const choose = async (value: string) => {
        if (value === ADD) {
          await update($, edAdding, v => !v)
          return
        }
        if (!isBuiltinOpener(value) && !custom.some(c => c.id === value)) return
        await update($, edAdding, () => false)
        await update($, edOpener, () => value)
        await $.store.set('edOpener', value)
      }
      const openerUi = (
        <Box flexDirection="column">
          <Text dimColor>{T().openWith}</Text>
          <Box flexDirection="row" columnGap={2} flexWrap="wrap">
            {choices.map(c =>
              c.value === current || (c.value === ADD && adding) ? (
                <Button key={'ed-op-' + c.value} label={c.label} plain onPress={() => choose(c.value)}>
                  <Text color={accent.main} weight="bold" underline>
                    {c.label}
                  </Text>
                </Button>
              ) : (
                <Button key={'ed-op-' + c.value} label={c.label} plain dimColor onPress={() => choose(c.value)} />
              ),
            )}
          </Box>
          {adding && 'Input' in ui && (
            <Box flexDirection="column">
              <ui.Input
                key="ed-add"
                label={T().add}
                placeholder={T().addPh(addHelp.eg)}
                value=""
                submitLabel={T().add}
                autoFocus
                onSubmit={(value: string) => addOpener($, value).catch(() => $.ui.toast(T().addFail))}
              />
              <Text dimColor>{addHelp.tip}</Text>
              <Button key="ed-add-cancel" label={T().cancel} plain dimColor onPress={() => update($, edAdding, () => false)} />
            </Box>
          )}
          {pickedCustom && !adding && (
            <Button
              key="ed-remove"
              label={T().removeApp(pickedCustom.label)}
              plain
              dimColor
              onPress={async () => {
                await removeOpener($, pickedCustom.id)
                $.ui.toast(T().removed(pickedCustom.label))
              }}
            />
          )}
        </Box>
      )
      return (
        <Box flexDirection="column">
          {openerUi}
          {heading(fitCells(shortOf(dir) || dir, width - 3))}
          {/* 지금 보는 폴더를 탐색기 · Finder · 파일 관리자로 */}
          <Button
            key="ed-open-folder"
            label={T().openFolderBtn}
            plain
            dimColor
            onPress={async () => {
              const isWin = (await $.env.get('OS')) === 'Windows_NT'
              if (await openFolder($, dir, isWin)) $.ui.toast(T().folderOpened(baseName(dir) || dir))
              else $.ui.toast(T().noFolderApp)
            }}
          />
          {filter && (
            <Text dimColor wrap="truncate-end">
              {T().filterInfo(filter, visible.length)}
            </Text>
          )}
          {!isRootDir(dir) && (
            <Button key="ed-up" label="▴ .." hotkey="u" plain dimColor onPress={() => refreshDir($, parentOf(dir)).catch(() => {})} />
          )}
          {visible.length === 0 && <Text dimColor>{filter ? T().noMatch : T().emptyFolder}</Text>}
          {offset > 0 && <Text dimColor>{T().moreAbove(offset)}</Text>}
          {shown.map((x, i) => {
            const full = joinPath(dir, x.name)
            return x.kind === 'dir' ? (
              <Button
                key={'ed-e-' + i}
                label={fitCells('▸ ' + x.name + '/', width)}
                plain
                onPress={() => refreshDir($, full).catch(() => $.ui.toast(T().folderOpenFail))}
              />
            ) : (
              <Box flexDirection="row" columnGap={1}>
                <Button
                  key={'ed-e-' + i}
                  label={'  ' + fitCells(x.name, nameW)}
                  plain
                  dimColor={x.name.startsWith('.')}
                  onPress={() => openExternal($, full).catch(() => $.ui.toast(T().openFail))}
                />
                <Text dimColor>{sizeText(x.size).padStart(5)}</Text>
              </Box>
            )
          })}
          {visible.length > offset + ED_LIST_MAX && (
            <Text dimColor>{T().moreBelow(visible.length - offset - ED_LIST_MAX)}</Text>
          )}
          <Button key="ed-refresh" label={T().refresh} plain dimColor onPress={() => pressRefreshDir($)} />
        </Box>
      )
    }

    // ── 탭 6: 설정 ──
    // 답변 언어(/config Language) · 사이드바 언어 · 팔레트(chat-theme) · Clawd 꾸미기(clawd-buddy) · 설치된 mod 켜기/끄기
    const settingsTab = async () => {
      // 고른 것: 강조색 + 굵게 + 밑줄, 나머지는 흐리게 (탭 버튼과 같은 모양)
      const choice = (key: string, label: string, isPicked: boolean, onPress: () => unknown) =>
        isPicked ? (
          <Button key={key} label={label} plain onPress={onPress}>
            <Text color={accent.main} weight="bold" underline>
              {label}
            </Text>
          </Button>
        ) : (
          <Button key={key} label={label} plain dimColor onPress={onPress} />
        )
      // 명령 안내·사이드바 글자를 지금 언어로 다시
      const relabel = async () => {
        await $.command.register(sideSpec()).catch(() => {})
        await $.command.register(roomSpec()).catch(() => {})
        $.ui.invalidate('ui.render')
      }
      // 답변 언어: /config 의 Language 를 바꿈 (Claude 답변은 새로 시작한 채팅부터)
      const setReply = async (value: string) => {
        const r = (await $.config.set({ key: 'language', value } as any).catch(() => ({ deny: 'error' }))) as { deny?: unknown }
        if (r?.deny) {
          $.ui.toast(T().replyFail)
          return
        }
        // 이 mod가 바꾼 건 이 mod의 config.set 훅이 안 받으므로 여기서 따라감
        if (!uiLangPicked) setLang(langOf(value))
        await relabel()
        $.ui.toast(T().replySet(value))
      }
      const addReply = async (typed: string) => {
        const name = typed.trim()
        if (!name) return
        await update($, langAdding, () => false)
        const known = [...REPLY_BUILTIN, ...(await read($, replyLangs))].find(x => replyKey(x) === replyKey(name))
        if (!known) {
          const next = [...(await read($, replyLangs)), name].slice(-REPLY_MAX)
          await update($, replyLangs, () => next)
          await $.store.set('replyLangs', next)
        }
        await setReply(known ?? name)
      }
      const removeReply = async (name: string) => {
        const next = (await read($, replyLangs)).filter(x => replyKey(x) !== replyKey(name))
        await update($, replyLangs, () => next)
        await $.store.set('replyLangs', next)
      }
      // 사이드바 언어: 이 mod 글자만 (답변 언어와 따로)
      const setUiLang = async (l: Lang) => {
        uiLangPicked = l
        await $.store.set('uiLang', l)
        setLang(l)
        await relabel()
        $.ui.toast(T().uiSet)
      }
      // 다른 mod 명령 대신 실행 (/theme-chat spring, /hotchi off …)
      const runCommand = async (command: string, args: string) => {
        try {
          const r = (await $.command.run({ command, args } as any)) as { text?: string } | undefined
          if (r?.text) $.ui.toast(r.text)
        } catch {
          $.ui.toast(T().modFail(command))
        }
        $.ui.invalidate('ui.render')
      }

      const rows = await $.config.list().catch(() => [] as ConfigRow[])
      const row = rows.find(r => r.key === 'language')
      const reply = typeof row?.value === 'string' ? row.value.trim() : ''
      const custom = await read($, replyLangs)
      const adding = await read($, langAdding)
      const options = [...REPLY_BUILTIN, ...custom]
      // /config 에서 직접 적은 언어도 버튼으로 보여 줌
      if (reply && !options.some(x => replyKey(x) === replyKey(reply))) options.push(reply)
      const pickedCustom = custom.find(x => replyKey(x) === replyKey(reply))

      const commands = await $.command.list().catch(() => [] as CommandInfo[])
      const theme = commands.find(c => c.name === 'theme-chat')
      const palettes = theme ? palettesOf(theme.description) : []
      const curPalette = theme ? await chatPalette($) : null
      const curStyle = theme ? await chatStyle($) : undefined
      const curCtx = await read($, ctxSize)
      // clawd-buddy: 꾸미기 방식을 공개할 때만 줄을 그림, 겨울 이스터에그는 겨울 팔레트일 때만
      const clawd = commands.some(c => c.name === 'clawd') ? await clawdLook($) : undefined
      const mods: { label: string; command: string; isOn: boolean | null }[] = []
      for (const m of COMPANIONS) {
        const c = commands.find(x => x.name === m.command)
        if (!c) continue
        const plugin = c.plugin ?? m.id
        // 켜짐/꺼짐을 공개한 mod(isOn)만 버튼 하나, 모르면 켜기·끄기 둘 다
        mods.push({ label: plugin, command: m.command, isOn: await companionIsOn($, plugin) })
      }
      const nameW = Math.max(...mods.map(m => cellWidth(m.label)), 8) + 1

      return (
        <Box flexDirection="column">
          {heading(T().replyLang)}
          <Box flexDirection="row" columnGap={2} flexWrap="wrap">
            {options.map((x, i) => choice(`reply-${i}`, x, replyKey(x) === replyKey(reply), () => setReply(x)))}
            {'Input' in ui && choice('reply-add', T().addLang, adding, () => update($, langAdding, v => !v))}
          </Box>
          {adding && 'Input' in ui && (
            <Box flexDirection="column">
              <ui.Input
                key="reply-add-input"
                label={T().add}
                placeholder={T().addLangPh}
                value=""
                submitLabel={T().add}
                autoFocus
                onSubmit={(value: string) => addReply(value)}
              />
              <Button key="reply-add-cancel" label={T().cancel} plain dimColor onPress={() => update($, langAdding, () => false)} />
            </Box>
          )}
          <Text dimColor>{reply ? T().replyHint : T().replyUnset}</Text>
          {pickedCustom && !adding && (
            <Button key="reply-remove" label={T().removeLang(pickedCustom)} plain dimColor onPress={() => removeReply(pickedCustom)} />
          )}

          {heading(T().uiLang)}
          <Box flexDirection="row" columnGap={2}>
            {choice('ui-ko', '한국어', lang === 'ko', () => setUiLang('ko'))}
            {choice('ui-en', 'English', lang === 'en', () => setUiLang('en'))}
          </Box>

          {heading(T().ctxBar)}
          <Box flexDirection="row" columnGap={2}>
            {(['s', 'm', 'l'] as const).map(x => choice(`ctx-${x}`, T().ctxNames[x], x === curCtx, () => setCtxSize($, x)))}
          </Box>

          {palettes.length > 0 && heading(T().palette)}
          {palettes.length > 0 && (
            <Box flexDirection="row" columnGap={2} flexWrap="wrap">
              {palettes.map(x => choice(`palette-${x}`, T().palettes[x] ?? x, x === curPalette, () => runCommand('theme-chat', x)))}
            </Box>
          )}
          {curStyle !== undefined && heading(T().chatStyle)}
          {curStyle !== undefined && (
            <Box flexDirection="row" columnGap={2}>
              {CHAT_STYLES.map(x => choice(`chat-${x}`, T().chatStyles[x] ?? x, x === curStyle, () => runCommand('theme-chat', x)))}
            </Box>
          )}

          {clawd?.style !== undefined && heading(T().clawdStyle)}
          {clawd?.style !== undefined && (
            <Box flexDirection="row" columnGap={2} flexWrap="wrap">
              {CLAWD_STYLES.map(x =>
                choice(`clawd-${x}`, T().clawdStyles[x] ?? x, x === clawd.style, () => runCommand('clawd', `style ${x}`)),
              )}
            </Box>
          )}
          {curPalette === 'winter' && clawd?.shave !== undefined && heading(T().winterEggs)}
          {curPalette === 'winter' && clawd?.shave !== undefined && (
            <Box flexDirection="row" columnGap={2} flexWrap="wrap">
              {choice('egg-shave', T().shave, clawd.shave === true, () => runCommand('shave', clawd.shave ? 'off' : 'on'))}
              {choice('egg-rudolph', T().rudolph, clawd.rudolph === true, () => runCommand('rudolph', clawd.rudolph ? 'off' : 'on'))}
            </Box>
          )}
          {curPalette === 'winter' && clawd?.shave !== undefined && <Text dimColor>{T().eggsHint}</Text>}

          {mods.length > 0 && heading(T().companions)}
          {mods.map((m, i) => (
            <Box key={`mod-${i}`} flexDirection="row" columnGap={2}>
              <Text>{m.label + ' '.repeat(Math.max(0, nameW - cellWidth(m.label)))}</Text>
              {m.isOn !== null && (
                <Text color={m.isOn ? accent.main : undefined} dimColor={!m.isOn}>
                  {m.isOn ? T().isOn : T().isOff}
                </Text>
              )}
              {m.isOn !== true && <Button key={`mod-on-${i}`} label={T().turnOn} plain dimColor onPress={() => runCommand(m.command, 'on')} />}
              {m.isOn !== false && <Button key={`mod-off-${i}`} label={T().turnOff} plain dimColor onPress={() => runCommand(m.command, 'off')} />}
            </Box>
          ))}
          {mods.length > 0 && <Text dimColor>{T().companionsHint}</Text>}
        </Box>
      )
    }

    // ── 탭 4: 활동 (타임라인) ──
    // 메인 Claude와 서브에이전트·백그라운드 셸을 한 줄(레인)씩, 언제 돌았는지 시간 막대로
    const activityTab = async () => {
      const ws = await read($, workers)
      const ts = await read($, turns)
      const acts = await read($, activity)
      const horizon = now - 60 * 60_000
      const alive = (end: number | undefined) => (end ?? now) > horizon
      const lanesW = ws.filter(w => alive(w.endedAt)).slice(-(wide ? 12 : 6))
      const starts = [...ts.filter(t => alive(t.end)).map(t => t.start), ...lanesW.map(w => w.startedAt)]
      const span = starts.length ? now - Math.min(...starts) : 0
      const windowMin = [5, 10, 15, 30, 60].find(m => span <= m * 60_000) ?? 60
      const from = now - windowMin * 60_000
      const labelW = wide ? 22 : 12
      const timeW = 6
      const cells = Math.max(10, Math.min(120, width - labelW - timeW - 2))

      const cellChar = ['·', '█', '█', '█']
      const cellColor = [undefined, accent.soft, accent.main, RED]
      const laneBar = (spans: LaneSpan[]) =>
        runsOf(laneCells(spans, from, now, cells)).map(r => (
          <Text color={cellColor[r.state]} dimColor={r.state === 0}>
            {cellChar[r.state]!.repeat(r.len)}
          </Text>
        ))
      const lane = (name: string, spans: LaneSpan[], time: string, isRunning: boolean) => (
        <Box flexDirection="row" columnGap={1}>
          <Box width={labelW} flexShrink={0}>
            <Text wrap="truncate-end" dimColor={!isRunning}>
              {name}
            </Text>
          </Box>
          <Text>{laneBar(spans)}</Text>
          <Text dimColor>{time}</Text>
        </Box>
      )

      const mainSpans: LaneSpan[] = ts
        .filter(t => alive(t.end))
        .map(t => ({ start: t.start, end: t.end, state: t.end === undefined ? 2 : t.isFailed ? 3 : 1 }))
      const busyMs = ts.filter(t => alive(t.end)).reduce((sum, t) => sum + ((t.end ?? now) - Math.max(t.start, from)), 0)
      const running = lanesW.filter(w => w.status === 'running').length

      const mark = (st: Activity['status']) =>
        st === 'run' ? <Text color={accent.main}>▸</Text> : st === 'ok' ? <Text color={GREEN}>✓</Text> : st === 'denied' ? <Text color={ORANGE}>⊘</Text> : <Text color={RED}>✗</Text>
      // 요청별 기록: 요청(턴) 하나에 그 동안 쓴 도구를 묶음. 최근 5개, '더 보기'면 30개
      const opened = await read($, openTurns)
      const showAll = await read($, showAllTurns)
      const reqs = ts
        .map((t, i) => {
          const tools = acts.filter(x => x.at >= t.start && x.at <= (t.end ?? now))
          const files = new Set(
            tools.filter(x => ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(x.tool) && x.copy).map(x => x.copy!),
          )
          return { t, i, tools, files: files.size, fails: tools.filter(x => x.status === 'fail').length }
        })
        .reverse()
      const shownReqs = reqs.slice(0, showAll ? TURN_MAX : 5)
      return (
        <Box flexDirection="column" rowGap={1}>
          <Box flexDirection="column">
            {heading(T().timeline(windowMin) + (running ? T().runningN(running) : ''))}
            {mainSpans.length === 0 && lanesW.length === 0 ? (
              <Text dimColor>{T().noRecord}</Text>
            ) : (
              <Box flexDirection="column">
                {lane(T().mainLane, mainSpans, st.isBusy ? agoLive(Math.max(0, busyMs)) : ago(Math.max(0, busyMs)), st.isBusy)}
                {lanesW.map(w =>
                  lane(
                    (w.kind === 'agent' ? '◆ ' : '$ ') + w.label,
                    [{ start: w.startedAt, end: w.endedAt, state: w.status === 'running' ? 2 : w.status === 'failed' ? 3 : 1 }],
                    w.status === 'running' ? agoLive(now - w.startedAt) : ago((w.endedAt ?? now) - w.startedAt),
                    w.status === 'running',
                  ),
                )}
                <Box flexDirection="row" columnGap={1}>
                  <Box width={labelW} flexShrink={0}>
                    <Text> </Text>
                  </Box>
                  <Text dimColor>
                    {(() => {
                      // 왼쪽 '-5분' · 오른쪽 '지금'을 막대 폭(cells)에 맞춤 (한글 2칸 계산)
                      const a = T().axisFrom(windowMin)
                      const b = T().axisNow
                      return a + ' '.repeat(Math.max(1, cells - cellWidth(a) - cellWidth(b))) + b
                    })()}
                  </Text>
                </Box>
              </Box>
            )}
            <Text dimColor>
              <Text color={accent.main}>█</Text>
              {T().legendRunning}
              <Text color={accent.soft}>█</Text>
              {T().legendDone}
              <Text color={RED}>█</Text>
              {T().legendRest}
            </Text>
          </Box>

          <Box flexDirection="column">
            {heading(T().requests(reqs.length))}
            {reqs.length === 0 && <Text dimColor>{T().noRequests}</Text>}
            {shownReqs.map(r => {
              const isOpen = opened.includes(r.t.start)
              const isRunning = r.t.end === undefined
              const meta = [
                isRunning ? T().inProgress : ago(r.t.end! - r.t.start),
                T().toolsN(r.tools.length),
                r.files ? T().filesN(r.files) : '',
                r.fails ? T().failsN(r.fails) : '',
              ]
                .filter(Boolean)
                .join(' · ')
              return (
                <Box flexDirection="column">
                  <Box flexDirection="row" columnGap={1}>
                    {isRunning ? <Text color={accent.main}>▸</Text> : r.t.isFailed ? <Text color={RED}>✗</Text> : <Text color={GREEN}>✓</Text>}
                    <Button
                      key={'turn-' + r.i}
                      label={(isOpen ? '▾ ' : '▸ ') + (r.t.text || T().continued)}
                      plain
                      dimColor={!isRunning && !isOpen}
                      onPress={() =>
                        update($, openTurns, l => (l.includes(r.t.start) ? l.filter(x => x !== r.t.start) : [...l, r.t.start]))
                      }
                    />
                  </Box>
                  <Box flexDirection="row">
                    <Text>{'    '}</Text>
                    <Text dimColor wrap="truncate-end">
                      {meta}
                    </Text>
                  </Box>
                  {isOpen &&
                    r.tools.slice(0, 15).map((a, j) => (
                      <Box flexDirection="row" columnGap={1}>
                        <Text>{'   '}</Text>
                        {mark(a.status)}
                        <Box width={10} flexShrink={0}>
                          <Text dimColor wrap="truncate-end">
                            {a.tool}
                          </Text>
                        </Box>
                        {a.copy ? (
                          <Button
                            key={`act-${r.i}-${j}`}
                            label={a.label || a.tool}
                            plain
                            dimColor={a.status !== 'run'}
                            onPress={async press => {
                              await $.ui.copy({ text: a.copy!, surface: press.surface })
                              $.ui.toast(T().copied)
                            }}
                          />
                        ) : (
                          <Text dimColor={a.status !== 'run'} wrap="truncate-end">
                            {a.label}
                          </Text>
                        )}
                        <Text dimColor>{a.status === 'run' ? agoLive(now - a.at) : a.ms !== undefined ? ago(a.ms) : ''}</Text>
                      </Box>
                    ))}
                  {isOpen && r.tools.length > 15 && <Text dimColor>{'      ' + T().more(r.tools.length - 15)}</Text>}
                  {isOpen && r.tools.length === 0 && <Text dimColor>{'      ' + T().noTools}</Text>}
                </Box>
              )
            })}
            {reqs.length > 5 && (
              <Button
                key="turns-more"
                label={showAll ? T().collapse : T().showMore(reqs.length - 5)}
                plain
                dimColor
                onPress={() => update($, showAllTurns, v => !v)}
              />
            )}
            {reqs.length > 0 && <Text dimColor>{T().reqHint}</Text>}
          </Box>
        </Box>
      )
    }

    // 파일 탭 맨 아래 $ 칸 (구분선으로 입력칸인 걸 보이게): cd · ls · pwd · open · touch · mkdir · help
    const fileCmd =
      current === 'edit' && 'Input' in ui ? (
        <Box flexDirection="column" flexShrink={0}>
          <Text color={accent.soft}>{'─'.repeat(width)}</Text>
          <ui.Input
            key="ed-cmd"
            label="$"
            value=""
            placeholder={T().cmdPlaceholder}
            onSubmit={async (value: string, ev) => {
              await runFileCmd($, value, ev?.surface).catch(() => $.ui.toast(T().runFail))
              keepCmdFocus($)
            }}
          />
        </Box>
      ) : null

    const body =
      current === 'rooms'
        ? await roomsTab()
        : current === 'git'
          ? await gitTab()
          : current === 'edit'
            ? await filesTab()
            : current === 'activity'
              ? await activityTab()
              : current === 'settings'
                ? await settingsTab()
                : await usageTab()

    // 맨 위: 폴더 이름 · 컨텍스트 % · 캐시 · 경로 복사, 아랫줄에 작업 위치(홈은 ~로 줄이고, 길면 앞을 자름)
    const cwd = at?.cwd ?? ''
    const folder = normPath(cwd).replace(/\/+$/, '').split('/').pop() || cwd
    const shortPath = normPath(cwd).replace(/^([A-Za-z]:\/Users|\/home|\/Users)\/[^/]+/i, '~')
    const ctx = await read($, usage)

    // 지금 상황: 요청 · 지금 하는 일 · 할 일 진행 · 내가 할 일(승인·답변)
    const label = (t: string) => (
      <Box width={6} flexShrink={0}>
        <Text dimColor>{t}</Text>
      </Box>
    )
    const status = (
      <Box flexDirection="column">
        {st.waiting && (
          <Text color={ORANGE} weight="bold" wrap="truncate-end">
            {'⚠ ' + st.waiting}
          </Text>
        )}
        {st.ask && (
          <Box flexDirection="row">
            {label(T().ask)}
            <Text wrap="truncate-end">{st.ask}</Text>
          </Box>
        )}
        <Box flexDirection="row">
          {label(T().now)}
          {st.isBusy ? (
            <Text wrap="truncate-end">
              <Text color={accent.main}>{'▸ '}</Text>
              {st.doing ?? T().thinking}
              <Text dimColor>{st.doingSince ? '  ' + agoLive(now - st.doingSince) : ''}</Text>
            </Text>
          ) : (
            <Text dimColor>{T().idle}</Text>
          )}
        </Box>
        {st.todo && st.todo.total > 0 && (
          <Box flexDirection="row">
            {label(T().todo)}
            <Text wrap="truncate-end">
              <Text color={accent.main}>{bar(st.todo.done / st.todo.total, Math.min(10, st.todo.total))}</Text>
              {` ${st.todo.done}/${st.todo.total}`}
              <Text dimColor>{st.todo.current ? ' · ' + st.todo.current : ''}</Text>
            </Text>
          </Box>
        )}
      </Box>
    )

    const header = (
      <Box flexDirection="column">
      <Box flexDirection="row" columnGap={2}>
        <Box flexShrink={1}>
          <Text wrap="truncate-end">
            <Text color={accent.main}>▣ </Text>
            <Text weight="semibold">{folder || T().checkingFolder}</Text>
          </Text>
        </Box>
        {ctx && <Text color={levelColor(ctx.percent, accent.gauge)}>ctx {ctx.percent}%</Text>}
        {left !== null && (
          <Text color={cacheColor} dimColor={cacheColor === undefined}>
            {cacheText(left)}
          </Text>
        )}
        {cwd && (
          <Button
            key="copy-path"
            label={T().copyPath}
            plain
            dimColor
            onPress={async press => {
              await $.ui.copy({ text: cwd, surface: press.surface })
              $.ui.toast(T().pathCopied)
            }}
          />
        )}
      </Box>
      {cwd && (
        <Text dimColor wrap="truncate-start">
          {shortPath}
        </Text>
      )}
      </Box>
    )

    const top = (
      <Box flexDirection="column" flexShrink={0}>
        {header}
        {status}
        <Box flexDirection="row" columnGap={tabGap} flexWrap="wrap">
          {TABS.map(t => tabButton(t.id, tabLabel(t), t.num))}
        </Box>
        <Text color={accent.soft}>{'─'.repeat(width)}</Text>
        {body}
      </Box>
    )
    // 고정: 사이드바 높이만큼 그리고, 위쪽은 넘치면 잘라 내고, $ 칸은 늘 맨 아래
    if (pinned) {
      return (
        <Box key="pane-pinned" flexDirection="column" height={e.props.scroll.bodyRows}>
          <Box flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden">
            {top}
          </Box>
          {fileCmd}
        </Box>
      )
    }
    return (
      <Box flexDirection="column">
        {top}
        {fileCmd}
      </Box>
    )
  })
}
