// Files tab: folder listing, the $ command box, opening files with a chosen app.
// 파일 탭: 폴더 목록, $ 명령 칸, 고른 프로그램으로 열기.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, RenderSurface } from 'claude-code'

import type { CustomOpener, EdEntry, Opener } from '../types'

import { T } from './i18n'
import { normPath, baseName } from './common'
import { encodePowerShell } from './rooms'

// ── $.state 값 (여러 파일에 같은 줄로 선언: state.ts 설명 참고) ──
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
const edPrev = atom({ plugin: 'custom-sidebar', key: 'edPrev' } as const, null as string | null)
// $ 칸을 사이드바 맨 아래에 고정할 때 목록은 직접 스크롤: 맨 위에 보이는 항목 번호
const edScroll = atom({ plugin: 'custom-sidebar', key: 'edScroll' } as const, 0)

// ── 파일 탭: 폴더 목록. 파일을 누르면 확장자에 연결된 프로그램으로 엶 ────────

export const isRootDir = (p: string) => /^([A-Za-z]:)?\/?$/.test(normPath(p))
export const joinPath = (dir: string, name: string) => normPath(dir).replace(/\/+$/, '') + '/' + name
export function parentOf(p: string) {
  const n = normPath(p).replace(/\/+$/, '')
  const i = n.lastIndexOf('/')
  if (i < 0) return n + '/'
  const up = n.slice(0, i)
  return up === '' ? '/' : /^[A-Za-z]:$/.test(up) ? up + '/' : up
}
export const sizeText = (n: number) => (n < 1024 ? `${n}B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)}K` : `${(n / 1048576).toFixed(1)}M`)

export async function refreshDir($: EngineInterface, dir?: string) {
  const d = dir ?? (await read($, edDir)) ?? (await $.session.cwd())
  const list = await $.fs.list(d)
  const entries: EdEntry[] = list
    .map(x => ({ name: x.name, kind: x.kind, size: x.size }))
    .sort((a, b) =>
      a.kind === 'dir' && b.kind !== 'dir' ? -1 : a.kind !== 'dir' && b.kind === 'dir' ? 1 : a.name.localeCompare(b.name),
    )
  const before = await read($, edDir)
  if (before && before !== normPath(d)) {
    await update($, edPrev, () => before)
    await update($, edFilter, () => null)
    await update($, edScroll, () => 0)
  }
  await update($, edDir, () => normPath(d))
  await update($, edEntries, () => entries)
}

// 'ls *.java' 의 패턴 → 이름 전체와 맞춰 보는 정규식 (대소문자 무시)
export const globRe = (pat: string) =>
  new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i')

// 경로 칸에 친 것 → 절대 경로: ~ 는 홈, 상대 경로는 지금 폴더 기준, . 과 .. 정리, 따옴표·역슬래시 허용
export function resolveTyped(typed: string, dir: string, home: string) {
  let p = normPath(typed.trim().replace(/^["']+|["']+$/g, '').trim())
  if (!p) return ''
  if (p.startsWith('//')) return p // 네트워크 경로는 손대지 않음 (열 수 없으면 알려 줌)
  if (p === '~' || p.startsWith('~/')) p = normPath(home).replace(/\/+$/, '') + p.slice(1)
  else if (/^[A-Za-z]:$/.test(p)) p += '/'
  else if (!/^([A-Za-z]:)?\//.test(p)) p = joinPath(dir, p)
  const m = p.match(/^([A-Za-z]:)?(\/.*)$/)
  if (!m) return p
  const parts: string[] = []
  for (const s of m[2]!.split('/')) {
    if (!s || s === '.') continue
    if (s === '..') parts.pop()
    else parts.push(s)
  }
  return (m[1] ?? '') + '/' + parts.join('/')
}

// $ 칸에서 쓸 수 있는 명령 (help 로 보여 줌, 글자는 T().fileCmds). 지우기(rm)처럼 되돌릴 수 없는 건 넣지 않음

// 폴더를 탐색기·Finder·파일 관리자로 엶
export async function openFolder($: EngineInterface, p: string, isWin: boolean) {
  if (isWin) {
    // explorer 는 잘 열려도 종료 코드 1 을 돌려줌 → 결과는 보지 않음
    await $.process.run(['explorer.exe', p.replace(/\//g, '\\')], { timeoutMs: 15_000 }).catch(() => null)
    return true
  }
  const isMac = (await $.process.run(['uname'], { timeoutMs: 5_000 }).catch(() => null))?.stdout.trim() === 'Darwin'
  const r = await $.process.run([isMac ? 'open' : 'xdg-open', p], { timeoutMs: 15_000 }).catch(() => null)
  return r?.exitCode === 0
}

export async function makeDir($: EngineInterface, p: string, isWin: boolean) {
  const r = isWin
    ? await $.process
        .run(
          ['powershell.exe', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(`New-Item -ItemType Directory -Force -Path '${psQuote(p.replace(/\//g, '\\'))}' | Out-Null`)],
          { timeoutMs: 15_000 },
        )
        .catch(() => null)
    : await $.process.run(['mkdir', '-p', '--', p], { timeoutMs: 15_000 }).catch(() => null)
  return r?.exitCode === 0
}

// $ 칸: 파일 탭에서 쓰는 작은 명령들. 다른 명령은 실행하지 않음
export async function runFileCmd($: EngineInterface, typed: string, surface?: RenderSurface) {
  const t = typed.trim()
  if (!t) return
  const m = t.match(/^(cd|ls|dir|pwd|open|touch|mkdir|help|\?)(?=$|\s|\.)\s*(.*)$/i)
  if (!m) {
    $.ui.toast(T().onlyThese(T().fileCmds))
    return
  }
  const cmd = m[1]!.toLowerCase()
  const isList = cmd === 'ls' || cmd === 'dir'
  let arg = m[2]!.trim()
  if (isList) arg = arg.replace(/^(-\S*\s*)+/, '').trim() // ls -la 같은 옵션은 무시
  const dir = (await read($, edDir)) ?? normPath(await $.session.cwd())
  const isWin = (await $.env.get('OS')) === 'Windows_NT'
  const failed = () => $.ui.toast(T().folderOpenFail)

  if (cmd === 'help' || cmd === '?') {
    $.ui.toast(T().fileCmds)
    return
  }
  if (cmd === 'pwd') {
    const shown = isWin ? dir.replace(/\//g, '\\') : dir
    await $.ui.copy({ text: shown, surface }).catch(() => {})
    $.ui.toast(T().copiedText(shown))
    return
  }
  if (cmd === 'cd' && !arg) {
    await refreshDir($, normPath(await $.session.cwd())).catch(failed)
    return
  }
  if (cmd === 'cd' && arg === '-') {
    const prev = await read($, edPrev)
    if (!prev) $.ui.toast(T().noPrev)
    else await refreshDir($, prev).catch(failed)
    return
  }
  if (isList && !arg) {
    await update($, edFilter, () => null)
    await update($, edScroll, () => 0)
    await refreshDir($, dir).catch(failed)
    return
  }
  if (isList && /[*?]/.test(arg) && !/[\\/]/.test(arg)) {
    await refreshDir($, dir).catch(() => {})
    await update($, edFilter, () => arg.replace(/^["']+|["']+$/g, ''))
    await update($, edScroll, () => 0)
    return
  }
  if ((cmd === 'touch' || cmd === 'mkdir') && !arg) {
    $.ui.toast(T().needName(cmd, cmd === 'touch' ? 'touch memo.txt' : 'mkdir docs'))
    return
  }

  const home = (isWin ? await $.env.get('USERPROFILE') : undefined) ?? (await $.env.get('HOME')) ?? ''
  const target = arg || '.'
  if (target.startsWith('~') && !home) {
    $.ui.toast(T().noHome)
    return
  }
  const p = resolveTyped(target, dir, home)
  const st = await $.fs.stat(p).catch(() => null)
  const has = st && st.kind !== 'other'

  if (cmd === 'touch' || cmd === 'mkdir') {
    if (has) {
      $.ui.toast(T().exists(arg))
      return
    }
    const ok =
      cmd === 'touch'
        ? await $.fs.write(p, '').then(
            () => true,
            () => false,
          )
        : await makeDir($, p, isWin)
    if (!ok) {
      $.ui.toast(T().makeFail(arg))
      return
    }
    await refreshDir($, dir).catch(() => {})
    $.ui.toast(T().made(cmd === 'touch', arg))
    return
  }
  if (!has) {
    $.ui.toast(T().notFound(cmd === 'open', target))
    return
  }
  if (cmd === 'open') {
    if (st!.kind === 'file') await openExternal($, p)
    else if (!(await openFolder($, p, isWin))) $.ui.toast(T().noFolderApp)
    return
  }
  if (st!.kind !== 'dir') {
    $.ui.toast(T().notDir(arg))
    return
  }
  await refreshDir($, p).catch(failed)
}

// 파일을 누르면 어떤 프로그램으로 열지 (파일 탭 위에서 고름, $.store에 기억). 이름은 T().openers
export const OPENERS: Opener[] = ['code', 'idea', 'notepad', 'ask', 'default']

export const isBuiltinOpener = (o: string): o is Opener => (OPENERS as string[]).includes(o)
// 실제로 쓸 기본 프로그램. '매번 고르기'(연결 프로그램 창)는 윈도우에만 있어서 맥·리눅스는 기본 연결 프로그램으로
export const openerFor = (picked: string, isWin: boolean): Opener =>
  !isBuiltinOpener(picked) ? 'code' : picked === 'ask' && !isWin ? 'default' : picked
export const psQuote = (s: string) => s.replace(/'/g, "''")
export async function isMacOS($: EngineInterface) {
  return (await $.process.run(['uname'], { timeoutMs: 5_000 }).catch(() => null))?.stdout.trim() === 'Darwin'
}

// 직접 추가하려는 프로그램이 이 컴퓨터에 있는지 (실행 파일 경로이거나 PATH의 명령, 맥은 앱 이름도)
export async function programExists($: EngineInterface, cmd: string) {
  if ((await $.env.get('OS')) === 'Windows_NT') {
    const script = `$c = '${psQuote(cmd)}'\nif ((Test-Path -LiteralPath $c -PathType Leaf) -or (Get-Command $c -ErrorAction SilentlyContinue)) { exit 0 } else { exit 5 }`
    const r = await $.process
      .run(['powershell.exe', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(script)], { timeoutMs: 15_000 })
      .catch(() => null)
    return r?.exitCode === 0
  }
  const sh = await $.process.run(['sh', '-c', 'command -v "$1" >/dev/null 2>&1 || [ -e "$1" ]', 'sh', cmd], { timeoutMs: 5_000 }).catch(() => null)
  if (sh?.exitCode === 0) return true
  // 앱 이름(Zed 등)은 맥만. 리눅스의 open은 다른 명령(openvt 등)이라 묻지 않음
  if (!(await isMacOS($))) return false
  const app = await $.process.run(['open', '-Ra', cmd], { timeoutMs: 5_000 }).catch(() => null)
  return app?.exitCode === 0
}

// '+ 프로그램 추가'에 친 경로·명령을 목록에 넣고 그걸로 고름
export async function addOpener($: EngineInterface, typed: string) {
  const cmd = typed.trim().replace(/^["']|["']$/g, '')
  if (!cmd) return false
  const list = await read($, edCustom)
  const same = list.find(c => c.cmd.toLowerCase() === cmd.toLowerCase())
  if (!same && !(await programExists($, cmd))) {
    $.ui.toast(T().progNotFound(cmd))
    return false
  }
  const entry = same ?? {
    id: `custom:${await $.clock.now()}`,
    // 이름은 실행 파일 이름에서 (C:\…\sublime_text.exe → sublime_text, /Applications/Zed.app → Zed)
    label: baseName(cmd).replace(/\.(exe|cmd|bat|app)$/i, '') || cmd,
    cmd,
  }
  const next = same ? list : [...list, entry]
  await update($, edCustom, () => next)
  await $.store.set('edCustom', next)
  await update($, edOpener, () => entry.id)
  await $.store.set('edOpener', entry.id)
  await update($, edAdding, () => false)
  $.ui.toast(same ? T().exists(entry.label) : T().openerAdded(entry.label))
  return true
}

export async function removeOpener($: EngineInterface, id: string) {
  const next = (await read($, edCustom)).filter(c => c.id !== id)
  await update($, edCustom, () => next)
  await $.store.set('edCustom', next)
  await update($, edOpener, () => 'code')
  await $.store.set('edOpener', 'code')
}

// 파일 열기. 창을 띄우고 바로 돌아옴 (그 프로그램이 닫힐 때까지 기다리지 않음)
//   VS Code: code 명령 (없으면 메모장) · IntelliJ: idea64/idea 명령, 없으면 흔한 설치 폴더에서 찾음 (없으면 메모장)
//   메모장 · 매번 고르기: Windows '연결 프로그램' 창 · 기본: 확장자에 연결된 프로그램 · 직접 추가한 프로그램
//   종료 코드 3 = VS Code 없음, 4 = IntelliJ 없음 (둘 다 메모장으로 대신 엶), 5 = 추가한 프로그램 없음
export async function openExternal($: EngineInterface, path: string) {
  const custom = await read($, edCustom)
  const picked = await read($, edOpener)
  const mine = custom.find(c => c.id === picked)
  // 지워진 프로그램을 가리키고 있으면 VS Code 로
  const isWin = (await $.env.get('OS')) === 'Windows_NT'
  const opener: Opener | 'custom' = mine ? 'custom' : openerFor(picked, isWin)
  const label = mine ? mine.label : T().openers[opener as Opener]
  let code: number | null = null
  if (isWin) {
    const win = normPath(path).replace(/\//g, '\\').replace(/'/g, "''")
    const script = [
      `$p = '${win}'`,
      `$q = '"' + $p + '"'`,
      mine
        ? `$c = '${psQuote(mine.cmd)}'\nif ((Test-Path -LiteralPath $c -PathType Leaf) -or (Get-Command $c -ErrorAction SilentlyContinue)) { Start-Process -FilePath $c -ArgumentList $q } else { exit 5 }`
        : opener === 'code'
        ? "if (Get-Command code -ErrorAction SilentlyContinue) { Start-Process code -ArgumentList @('--reuse-window', $q) -WindowStyle Hidden } else { Start-Process notepad.exe -ArgumentList $q; exit 3 }"
        : opener === 'idea'
          ? [
              '$exe = (Get-Command idea64, idea -ErrorAction SilentlyContinue | Select-Object -First 1).Source',
              'if (-not $exe) { $exe = Get-ChildItem "$env:ProgramFiles\\JetBrains", "${env:ProgramFiles(x86)}\\JetBrains", "$env:LOCALAPPDATA\\Programs", "$env:LOCALAPPDATA\\JetBrains\\Toolbox\\apps", "$env:ProgramFiles (Portable)" -Recurse -Depth 5 -Filter idea64.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName }',
              'if ($exe) { Start-Process $exe -ArgumentList $q } else { Start-Process notepad.exe -ArgumentList $q; exit 4 }',
            ].join('\n')
        : opener === 'notepad'
          ? 'Start-Process notepad.exe -ArgumentList $q'
          : opener === 'ask'
            ? "Start-Process rundll32.exe -ArgumentList ('shell32.dll,OpenAs_RunDLL ' + $p)"
            : 'Start-Process -FilePath $p',
    ].join('\n')
    const r = await $.process
      .run(['powershell.exe', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(script)], { timeoutMs: 15_000 })
      .catch(() => null)
    code = r?.exitCode ?? null
  } else {
    const isMac = (await $.process.run(['uname'], { timeoutMs: 5_000 }).catch(() => null))?.stdout.trim() === 'Darwin'
    const sys = isMac ? 'open' : 'xdg-open'
    const run = async (argv: string[]) => (await $.process.run(argv, { timeoutMs: 15_000 }).catch(() => null))?.exitCode === 0
    const tries: string[][] = mine
      ? isMac
        ? [['open', '-a', mine.cmd, path], [mine.cmd, path]]
        : [[mine.cmd, path]]
      : opener === 'code'
        ? [['code', '--reuse-window', path]]
        : opener === 'idea'
          ? isMac
            ? [['open', '-a', 'IntelliJ IDEA', path], ['open', '-a', 'IntelliJ IDEA CE', path], ['idea', path]]
            : [['idea', path], ['idea.sh', path]]
          : opener === 'notepad' && isMac
            ? [['open', '-e', path]]
            : [[sys, path]]
    let ok = false
    for (const argv of tries) if ((ok = await run(argv))) break
    code = ok ? 0 : mine ? 5 : null
    // VS Code·IntelliJ 가 없으면 메모장(TextEdit·xdg-open)으로
    if (!ok && (opener === 'code' || opener === 'idea')) {
      if (await run(isMac ? ['open', '-e', path] : [sys, path])) code = opener === 'code' ? 3 : 4
    }
  }
  const name = baseName(path)
  $.ui.toast(
    code === 0
      ? opener === 'ask'
        ? T().pickApp(name)
        : T().openedWith(label, name)
      : code === 3 || code === 4
        ? T().fellBack(code === 3 ? 'VS Code' : 'IntelliJ', name)
        : code === 5
          ? T().customMissing(label)
          : T().openFailNamed(name),
  )
}
