// Rooms tab: named chats, switching, new rooms, moving a room to another folder.
// 채팅방 탭: 이름 붙인 채팅, 이동, 새 채팅방, 다른 폴더로 옮기기.

import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { CustomOpener, Here, Room } from '../types'

import { T } from './i18n'
import { normPath, refreshUsage, refreshGit } from './common'
import { refreshDir, resolveTyped, makeDir, psQuote, isMacOS } from './files'

// ── $.state 값 (여러 파일에 같은 줄로 선언: state.ts 설명 참고) ──
// 파일 탭: 보고 있는 폴더와 그 폴더의 목록
const edDir = atom({ plugin: 'custom-sidebar', key: 'edDir' } as const, null as string | null)
// 파일을 누르면 어떤 프로그램으로 열지 (기본 VS Code, $.store에 기억)
// 기본 프로그램 이름(Opener) 또는 직접 추가한 프로그램의 id('custom:…')
const edOpener = atom({ plugin: 'custom-sidebar', key: 'edOpener' } as const, 'code' as string)
// 직접 추가한 프로그램 목록 ($.store에 기억), 추가 입력칸을 보일지
const edCustom = atom({ plugin: 'custom-sidebar', key: 'edCustom' } as const, [] as CustomOpener[], { shape: 'ed-custom-1' })
// 마지막으로 그릴 때 $ 칸을 맨 아래에 고정했는지, 그때 사이드바 높이 (휠·화살표를 직접 받을지 정함)
const rooms = atom({ plugin: 'custom-sidebar', key: 'rooms' } as const, [] as Room[], { shape: 'rooms-1' })
const here = atom({ plugin: 'custom-sidebar', key: 'here' } as const, null as Here | null, { shape: 'here-1' })

// ── 채팅방 (이름 붙인 세션 사이 이동) ─────────────────────

// 리눅스는 경로의 대소문자를 구분함 (윈도우·맥은 기본이 구분 안 함). startup에서 운영체제를 보고 정함
let foldCase = true
const pathKey = (p: string) => {
  const s = normPath(p).replace(/\/+$/, '')
  return foldCase ? s.toLowerCase() : s
}
export const samePath = (a: string, b: string) => pathKey(a) === pathKey(b)

export async function refreshHere($: EngineInterface) {
  const id = await $.session.id()
  const cwd = await $.session.cwd()
  await update($, here, () => ({ id, cwd }))
}

export async function loadRooms($: EngineInterface) {
  const saved = await $.store.get('rooms')
  if (Array.isArray(saved)) {
    const list = saved.filter(
      (r): r is Room =>
        typeof r?.name === 'string' && typeof r?.id === 'string' && typeof r?.cwd === 'string',
    )
    await update($, rooms, () => list)
  }
}

export async function saveRooms($: EngineInterface, fn: (list: Room[]) => Room[]) {
  // 다른 창(세션)에서 저장한 것도 살리려고 저장소에서 다시 읽고 고침
  await loadRooms($)
  await update($, rooms, list => {
    const next = fn(list)
    void $.store.set('rooms', next)
    return next
  })
}

export async function nameThisRoom($: EngineInterface, name: string) {
  const cur = await read($, here)
  if (!cur) return
  const savedAt = await $.clock.now()
  await saveRooms($, list => [
    ...list.filter(r => r.id !== cur.id && r.name !== name),
    { name, id: cur.id, cwd: cur.cwd, savedAt },
  ])
  // 입력창 옆 채팅 이름과 /resume 목록도 같은 이름으로 바꾸기
  setTitle($, name)
  $.ui.toast(T().roomSavedToast(name))
}

// /rename이 안 먹었을 때 다음 프롬프트에서 제목을 대신 넣을 이름
export let pendingTitle: string | null = null

export function setTitle($: EngineInterface, name: string) {
  pendingTitle = name
  // 명령 처리 도중에는 다른 명령을 실행할 수 없어서, 처리가 끝난 뒤에 실행
  $.clock.after(0, () => {
    void (async () => {
      try {
        const names = (await $.command.list()).map(c => c.name)
        if (!names.includes('rename')) return
        await $.command.run({ command: 'rename', args: name })
        if (pendingTitle === name) pendingTitle = null
      } catch {
        // 실패하면 pendingTitle이 남아 다음 프롬프트 때 제목이 바뀜
      }
    })()
  })
}

export async function roomNameOf($: EngineInterface, sessionId: string) {
  const saved = await $.store.get('rooms')
  if (!Array.isArray(saved)) return null
  const room = saved.find((r: unknown) => (r as Room | null)?.id === sessionId) as Room | undefined
  return typeof room?.name === 'string' ? room.name : null
}

export async function goToRoom($: EngineInterface, room: Room) {
  const cur = await read($, here)
  if (cur && cur.id === room.id) {
    $.ui.toast(T().alreadyHere)
    return
  }
  if (cur && !samePath(cur.cwd, room.cwd)) {
    await openElsewhere($, room)
    return
  }
  try {
    $.ui.toast(T().switching(room.name))
    await $.command.run({ command: 'resume', args: room.id })
    // 이동했으니 '지금' 표시를 바로 옮김
    await update($, here, () => ({ id: room.id, cwd: room.cwd }))
  } catch {
    $.ui.toast(T().cantSwitch)
  }
}

// /resume·/clear 뒤에는 사이드바 상태가 초기화됨. classic 훅이 막힌 환경(조직 보안 가드)에서도
// 다시 불러오도록, 화면을 그릴 때 상태가 비어 있으면 한 번 다시 불러옴
export let booted = false
export let reloading = false
export function ensureLoaded($: EngineInterface, cur: Here | null) {
  if (!booted || cur || reloading) return
  reloading = true
  $.clock.after(0, () => {
    void startup($)
      .catch(() => {})
      .finally(() => {
        reloading = false
      })
  })
}

// at: 이동 신호에 실려 온 새 채팅 정보. 있으면 그걸 믿고, 없으면 직접 읽음
// ── 다른 폴더 채팅방: 그 폴더에서 새 터미널 창으로 열기 ──────────
// 실행 중인 Claude Code는 작업 폴더를 바꿀 수 없어서, 새 창에서 그 폴더로 이어서 엶

export const folderKey = pathKey
export const folderName = (cwd: string) => normPath(cwd).replace(/\/+$/, '').split('/').pop() || cwd

// flag: '--resume'(저장한 채팅 이어서) 또는 '--session-id'(그 ID로 새 채팅 시작)
export type LaunchFlag = '--resume' | '--session-id'

export function claudeCommand(cwd: string, flag: LaunchFlag, id: string, isWin: boolean) {
  return isWin ? `cd "${cwd}"; claude ${flag} ${id}` : `cd '${cwd.replace(/'/g, `'\\''`)}' && claude ${flag} ${id}`
}

export function resumeCommand(room: Room, isWin: boolean) {
  return claudeCommand(room.cwd, '--resume', room.id, isWin)
}

// 리눅스 새 터미널 창. $1 = 실행할 셸 명령. 흔한 터미널 중 처음 찾은 것으로 띄우고 기다리지 않고 끝냄
// (process.run은 끝날 때까지 기다림. setsid로 떼어 놓아야 이 창을 닫을 때 같이 닫히지 않음)
// claude가 끝나도 창이 닫히지 않게 셸을 이어서 띄움. x-terminal-emulator는 데비안·우분투에서 고른 기본 터미널
// shortcut: 터미널을 띄운 뒤 실제로 창이 떴는지는 모름, 목록에 없는 터미널은 명령 복사로 넘어감
export const LINUX_TERMINAL = [
  `c="$1"'; exec "\${SHELL:-sh}"'`,
  'for t in x-terminal-emulator gnome-terminal konsole xfce4-terminal kitty alacritty wezterm ghostty xterm; do',
  '  command -v "$t" >/dev/null 2>&1 || continue',
  '  case $t in',
  '    gnome-terminal) set -- "$t" -- sh -c "$c" ;;',
  '    xfce4-terminal) set -- "$t" -x sh -c "$c" ;;',
  '    kitty) set -- "$t" sh -c "$c" ;;',
  '    wezterm) set -- "$t" start -- sh -c "$c" ;;',
  '    *) set -- "$t" -e sh -c "$c" ;;',
  '  esac',
  '  command -v setsid >/dev/null 2>&1 && set -- setsid "$@"',
  '  "$@" >/dev/null 2>&1 </dev/null &',
  '  exit 0',
  'done',
  'exit 1',
].join('\n')

// PowerShell 스크립트를 따옴표 문제 없이 넘기려고 UTF-16LE base64로 인코딩
export function encodePowerShell(script: string) {
  const bytes: number[] = []
  for (let i = 0; i < script.length; i++) {
    const c = script.charCodeAt(i)
    bytes.push(c & 0xff, c >> 8)
  }
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const n = ((bytes[i] ?? 0) << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    out += abc[(n >> 18) & 63]! + abc[(n >> 12) & 63]!
    out += i + 1 < bytes.length ? abc[(n >> 6) & 63]! : '='
    out += i + 2 < bytes.length ? abc[n & 63]! : '='
  }
  return out
}

// 그 폴더에서 새 터미널 창으로 claude 실행. 창을 못 열면 명령을 복사해서 붙여넣게 함
// 'opened' 새 창을 엶, 'copied' 명령을 복사함, 'shown' 명령을 알림으로만 보여 줌
export async function launchIn($: EngineInterface, cwd: string, flag: LaunchFlag, id: string) {
  const isWin = (await $.env.get('OS')) === 'Windows_NT'
  if (isWin && /^[0-9a-zA-Z-]+$/.test(id)) {
    const dir = cwd.replace(/'/g, "''")
    const script = [
      `$d = '${dir}'`,
      `$id = '${id}'`,
      `$f = '${flag}'`,
      `if (Get-Command wt.exe -ErrorAction SilentlyContinue) {`,
      '  Start-Process wt.exe -ArgumentList @("-d", "`"$d`"", "claude", $f, $id)',
      `} else {`,
      '  Start-Process powershell.exe -WorkingDirectory $d -ArgumentList @("-NoExit", "-Command", "claude $f $id")',
      `}`,
    ].join('\n')
    try {
      const r = await $.process.run(
        ['powershell.exe', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(script)],
        { timeoutMs: 15_000 },
      )
      if (r.exitCode === 0) return { how: 'opened' as const, command: '' }
    } catch {}
  }
  // 맥: Terminal.app 새 창 (AppleScript 문자열이라 \ 와 " 만 이스케이프)
  // shortcut: iTerm·Ghostty를 써도 Terminal.app으로 열림, 원하는 사람이 생기면 TERM_PROGRAM 따라 고르기
  // 리눅스: 화면(X11·Wayland)이 있을 때만 (SSH 등 화면이 없으면 명령 복사)
  if (!isWin && /^[0-9a-zA-Z-]+$/.test(id)) {
    const line = claudeCommand(cwd, flag, id, false)
    const argv = (await isMacOS($))
      ? ['osascript', '-e', `tell application "Terminal" to do script "${line.replace(/[\\"]/g, '\\$&')}"`, '-e', 'tell application "Terminal" to activate']
      : (await $.env.get('DISPLAY')) || (await $.env.get('WAYLAND_DISPLAY'))
        ? ['sh', '-c', LINUX_TERMINAL, 'sh', line]
        : null
    const r = argv && (await $.process.run(argv, { timeoutMs: 15_000 }).catch(() => null))
    if (r?.exitCode === 0) return { how: 'opened' as const, command: '' }
  }
  const command = claudeCommand(cwd, flag, id, isWin)
  // ui.copy는 실패해도 던지지 않고 isCopied: false로 알려 줌 (클립보드 도구가 없는 리눅스 등)
  const copied = await $.ui.copy({ text: command }).catch(() => null)
  return copied?.isCopied ? { how: 'copied' as const, command } : { how: 'shown' as const, command }
}

export async function openElsewhere($: EngineInterface, room: Room) {
  const r = await launchIn($, room.cwd, '--resume', room.id)
  if (r.how === 'opened') $.ui.toast(T().openedElsewhere(room.name, folderName(room.cwd)))
  else if (r.how === 'copied') $.ui.toast(T().pasteCopied(r.command))
  else $.ui.toast(T().runInNew(r.command))
}

// ── 새 채팅방 만들기 ──────────────────────────────────────

// 새 채팅 ID (claude --session-id 에 넘길 UUID)
export function newSessionId() {
  const made = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID?.()
  if (made) return made
  const hex = '0123456789abcdef'
  let s = ''
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) s += '-'
    else if (i === 14) s += '4'
    else if (i === 19) s += hex[8 + Math.floor(Math.random() * 4)]
    else s += hex[Math.floor(Math.random() * 16)]
  }
  return s
}

// 지금 폴더: 이 창에서 새 채팅(/clear)을 시작하고, 새 채팅이 시작되면 그 이름으로 저장
export let pendingNewRoom: { name: string; fromId: string } | null = null

export async function newRoomHere($: EngineInterface, name: string) {
  const cur = await read($, here)
  pendingNewRoom = { name, fromId: cur?.id ?? '' }
  try {
    await $.command.run({ command: 'clear', args: '' })
  } catch {
    pendingNewRoom = null
    $.ui.toast(T().cantNew)
  }
}

// 새 채팅으로 바뀐 걸 알았을 때 (SessionStart 신호, 또는 그게 막힌 환경에선 다음 프롬프트)
export async function finishNewRoom($: EngineInterface, at: Here) {
  const p = pendingNewRoom
  if (!p || !at.id || at.id === p.fromId) return
  pendingNewRoom = null
  await update($, here, () => at)
  await nameThisRoom($, p.name)
}

// 다른 폴더: 정한 ID로 저장해 두고 그 폴더에서 새 창으로 시작 (새 창이 뜨면 이 이름이 제목이 됨)
export async function newRoomElsewhere($: EngineInterface, cwd: string, name: string) {
  const id = newSessionId()
  const savedAt = await $.clock.now()
  await saveRooms($, list => [...list.filter(r => r.name !== name), { name, id, cwd, savedAt }])
  const r = await launchIn($, cwd, '--session-id', id)
  if (r.how === 'opened') $.ui.toast(T().newOpened(folderName(cwd), name))
  else if (r.how === 'copied') $.ui.toast(T().newSavedPaste(name, r.command))
  else $.ui.toast(T().newSavedRun(name, r.command))
}

// ── 채팅방을 다른 폴더로 옮기기 ──────────────────────────
// Claude Code는 대화 기록을 <설정 폴더>/projects/<폴더 경로에서 영문·숫자 말고는 '-'>/<채팅ID>.jsonl 에 두고,
// 같은 이름의 폴더(<채팅ID>/)에 제목·하위 작업 기록을 둠. 이 둘을 새 폴더 쪽으로 복사하면
// 새 폴더에서 이어서 쓰고 /resume 목록에도 나옴. 원래 폴더의 기록은 지우지 않고 남겨 둠

export const projectKey = (cwd: string) => normPath(cwd).replace(/\/+$/, '').replace(/[^a-zA-Z0-9]/g, '-')

export async function projectsDir($: EngineInterface, isWin: boolean) {
  const conf = await $.env.get('CLAUDE_CONFIG_DIR')
  const home = (isWin ? await $.env.get('USERPROFILE') : undefined) ?? (await $.env.get('HOME')) ?? ''
  const base = conf ? normPath(conf) : home ? normPath(home).replace(/\/+$/, '') + '/.claude' : ''
  return base ? base.replace(/\/+$/, '') + '/projects' : ''
}

// 그 폴더의 기록이 들어갈 곳. 아주 긴 경로(200자 넘음)는 Claude Code가 뒤에 해시를 붙여서, 이미 있는 폴더에서 찾음
export async function projectFolder($: EngineInterface, base: string, cwd: string) {
  const key = projectKey(cwd)
  if (key.length <= 200) return `${base}/${key}`
  const list = await $.fs.list(base).catch(() => [])
  const hit = list.filter(e => e.kind === 'dir' && e.name.startsWith(key.slice(0, 200) + '-'))
  return hit.length === 1 ? `${base}/${hit[0]!.name}` : null
}

export async function hasFile($: EngineInterface, p: string) {
  return (await $.fs.stat(p).catch(() => null))?.kind === 'file'
}

// 이 채팅의 기록이 있는 곳: 저장한 폴더 쪽을 먼저 보고, 없으면 모든 폴더에서 찾음
export async function findTranscript($: EngineInterface, base: string, room: Room) {
  const guess = await projectFolder($, base, room.cwd)
  if (guess && (await hasFile($, `${guess}/${room.id}.jsonl`))) return guess
  for (const e of await $.fs.list(base).catch(() => [])) {
    if (e.kind === 'dir' && (await hasFile($, `${base}/${e.name}/${room.id}.jsonl`))) return `${base}/${e.name}`
  }
  return null
}

export async function copyTranscript($: EngineInterface, from: string, to: string, id: string, isWin: boolean) {
  if (!(await makeDir($, to, isWin))) return false
  const hasDir = (await $.fs.stat(`${from}/${id}`).catch(() => null))?.kind === 'dir'
  const copyDir = hasDir && (await $.fs.stat(`${to}/${id}`).catch(() => null)) === null
  if (isWin) {
    const w = (p: string) => psQuote(p.replace(/\//g, '\\'))
    const script = [
      `$ErrorActionPreference = 'Stop'`,
      `Copy-Item -LiteralPath '${w(`${from}/${id}.jsonl`)}' -Destination '${w(`${to}/${id}.jsonl`)}'`,
      copyDir ? `Copy-Item -LiteralPath '${w(`${from}/${id}`)}' -Destination '${w(`${to}/${id}`)}' -Recurse` : '',
    ].join('\n')
    const r = await $.process
      .run(['powershell.exe', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(script)], { timeoutMs: 60_000 })
      .catch(() => null)
    if (r?.exitCode !== 0) return false
  } else {
    const run = async (argv: string[]) => (await $.process.run(argv, { timeoutMs: 60_000 }).catch(() => null))?.exitCode === 0
    if (!(await run(['cp', '--', `${from}/${id}.jsonl`, `${to}/${id}.jsonl`]))) return false
    if (copyDir) await run(['cp', '-R', '--', `${from}/${id}`, `${to}/${id}`])
  }
  // 다 복사됐는지 크기로 확인
  const a = await $.fs.stat(`${from}/${id}.jsonl`).catch(() => null)
  const b = await $.fs.stat(`${to}/${id}.jsonl`).catch(() => null)
  return !!a && !!b && b.size >= a.size
}

// typed: 옮길 폴더 경로 (~, 상대 경로 가능). 옮겼으면 true
export async function moveRoom($: EngineInterface, room: Room, typed: string) {
  const cur = await read($, here)
  if (cur?.id === room.id) {
    $.ui.toast(T().moveCurrent)
    return false
  }
  const isWin = (await $.env.get('OS')) === 'Windows_NT'
  const home = (isWin ? await $.env.get('USERPROFILE') : undefined) ?? (await $.env.get('HOME')) ?? ''
  const p = resolveTyped(typed, normPath(cur?.cwd ?? (await $.session.cwd())), home)
  const st = p ? await $.fs.stat(p, { resolve: true }).catch(() => null) : null
  if (!st || st.kind !== 'dir') {
    $.ui.toast(T().noSuchFolder(typed.trim()))
    return false
  }
  // 대소문자·링크를 실제 경로로 맞춰야 Claude Code가 쓰는 폴더 이름과 같아짐
  const real = normPath(st.realPath ?? p).replace(/(.)\/+$/, '$1')
  const dest = isWin ? real.replace(/\//g, '\\') : real
  if (samePath(dest, room.cwd)) {
    $.ui.toast(T().alreadyIn(room.name, folderName(dest)))
    return false
  }
  const base = await projectsDir($, isWin)
  const from = base ? await findTranscript($, base, room) : null
  if (!from) {
    $.ui.toast(T().noTranscript(room.name))
    return false
  }
  const to = await projectFolder($, base, dest)
  if (!to) {
    $.ui.toast(T().pathTooLong)
    return false
  }
  // 그 폴더에 이미 기록이 있으면(예전에 옮겼던 채팅) 덮어쓰지 않고 목록만 옮김
  if (!(await hasFile($, `${to}/${room.id}.jsonl`)) && !(await copyTranscript($, from, to, room.id, isWin))) {
    $.ui.toast(T().copyFail)
    return false
  }
  await saveRooms($, l => l.map(x => (x.id === room.id ? { ...x, cwd: dest } : x)))
  $.ui.toast(T().moved(room.name, folderName(dest)))
  return true
}

export async function startup($: EngineInterface, at?: Here) {
  foldCase = (await $.env.get('OS')) === 'Windows_NT' || (await isMacOS($))
  await loadRooms($)
  if (at) await update($, here, () => at)
  else await refreshHere($).catch(() => {})
  booted = true
  void refreshUsage($).catch(() => {})
  void refreshGit($).catch(() => {})
  if (!(await read($, edDir))) void refreshDir($).catch(() => {})
  const savedCustom = await $.store.get('edCustom')
  if (Array.isArray(savedCustom)) {
    const list = savedCustom.filter(
      (c): c is CustomOpener => typeof c?.id === 'string' && typeof c?.label === 'string' && typeof c?.cmd === 'string',
    )
    await update($, edCustom, () => list)
  }
  const savedOpener = await $.store.get('edOpener')
  if (typeof savedOpener === 'string') await update($, edOpener, () => savedOpener)
}

export const clearPendingTitle = () => {
  pendingTitle = null
}
