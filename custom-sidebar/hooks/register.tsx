import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderSurface } from 'claude-code'

import type { Activity, CtxSize, CustomOpener, EdEntry, GitFile, GitInfo, Here, Now, Opener, Room, Span, Tab, UsageSnap, Worker } from '../types'

// ════════════════════════════════════════════════════════════
//  설정: 여기만 고치면 경고 기준과 색이 바뀝니다
// ════════════════════════════════════════════════════════════

// 컨텍스트 색 기준 (%): 이 미만 초록, 이상 주황, DANGER 이상 빨강
const WARN_AT = 50
const DANGER_AT = 70
// 상태 색 (컨텍스트·한도 게이지, Git 상태 글자). 데이터의 상태를 알리는 데만 씀
const GREEN = '#7fb069'
const ORANGE = '#ff8c1a'
const RED = '#e5534b'
const YELLOW = '#e0b84a'
// 강조색: 현재 탭, 폴더 아이콘, 구성 막대·그래프, Claude가 고친 파일 표시.
// chat-theme mod가 켜져 있으면 /theme-chat 으로 고른 팔레트를 따라가고, 없으면 이 값(Claude 주황)을 씀
// gauge: 컨텍스트·한도 게이지의 평소 색 = 강조색을 흰색 쪽으로 GAUGE_LIGHTEN 만큼 섞은 밝은 색
// (같은 색이면 캐시 막대·그래프와 구분이 안 돼서). 위험할 때는 노랑·빨강
const GAUGE_LIGHTEN = 0.35
const lighten = (hex: string, t: number) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = parseInt(m[1]!, 16)
  return (
    '#' +
    [16, 8, 0]
      .map(sh => (n >> sh) & 255)
      .map(v => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0'))
      .join('')
  )
}
const accentOf = (main: string, soft: string): Accent => ({ main, soft, gauge: lighten(main, GAUGE_LIGHTEN) })
const FALLBACK_ACCENT = accentOf('#d97757', '#7b4a3a')
// 요금제 한도 게이지 색 기준 (%): 한도는 50%가 위험하진 않아서 따로 둠
const LIMIT_WARN_AT = 80
const LIMIT_DANGER_AT = 90
// 프롬프트 캐시 유지 시간 기본값(분): 60 또는 5. 실제와 다르면 쓰다 보면 저절로 맞춰짐
const CACHE_TTL_MIN = 60
// 편집 탭 폴더 목록에 보일 최대 개수
const ED_LIST_MAX = 80
// 사이드바 폭이 이 칸 수 이상이면 두 칸 배치 (사용량 탭 좌우, 변경 탭 파일 목록 | diff, 편집 탭 목록 | 편집기)
const WIDE_AT = 90
const COL_GAP = 3

// ════════════════════════════════════════════════════════════

const PLUGIN = 'custom-sidebar'
const PANE = 'custom-sidebar'
const MAX_DIFF_LINES = 150
// 활동 탭에 남길 도구 호출·백그라운드 작업 수
const ACTIVITY_MAX = 300
const WORKER_MAX = 20
const TURN_MAX = 30

const tab = atom({ plugin: 'custom-sidebar', key: 'tab' } as const, 'usage' as Tab)
const isOpen = atom({ plugin: 'custom-sidebar', key: 'isOpen' } as const, false)
const usage = atom({ plugin: 'custom-sidebar', key: 'usage' } as const, null as UsageSnap | null, { shape: 'usage-1' })
const history = atom({ plugin: 'custom-sidebar', key: 'history' } as const, [] as number[], { shape: 'history-1' })
const git = atom({ plugin: 'custom-sidebar', key: 'git' } as const, null as GitInfo | null, { shape: 'git-1' })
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
const edPrev = atom({ plugin: 'custom-sidebar', key: 'edPrev' } as const, null as string | null)
// $ 칸을 사이드바 맨 아래에 고정할 때 목록은 직접 스크롤: 맨 위에 보이는 항목 번호
const edScroll = atom({ plugin: 'custom-sidebar', key: 'edScroll' } as const, 0)
// 마지막으로 그릴 때 $ 칸을 맨 아래에 고정했는지, 그때 사이드바 높이 (휠·화살표를 직접 받을지 정함)
let filesPinned = false
let filesRows = 0
const rooms = atom({ plugin: 'custom-sidebar', key: 'rooms' } as const, [] as Room[], { shape: 'rooms-1' })
const openFolders = atom({ plugin: 'custom-sidebar', key: 'openFolders' } as const, [] as string[], { shape: 'open-1' })
const moving = atom({ plugin: 'custom-sidebar', key: 'moving' } as const, null as string | null)
const creating = atom({ plugin: 'custom-sidebar', key: 'creating' } as const, null as string | null)
const here = atom({ plugin: 'custom-sidebar', key: 'here' } as const, null as Here | null, { shape: 'here-1' })
const activity = atom({ plugin: 'custom-sidebar', key: 'activity' } as const, [] as Activity[], { shape: 'activity-1' })
const workers = atom({ plugin: 'custom-sidebar', key: 'workers' } as const, [] as Worker[], { shape: 'workers-1' })
const turns = atom({ plugin: 'custom-sidebar', key: 'turns' } as const, [] as Span[], { shape: 'turns-1' })
const EMPTY_NOW: Now = {
  ask: null,
  doing: null,
  doingSince: null,
  waiting: null,
  todo: null,
  isBusy: false,
  lastReplyAt: null,
}
const now$ = atom({ plugin: 'custom-sidebar', key: 'now' } as const, EMPTY_NOW, { shape: 'now-1' })
// 프롬프트 캐시 유지 시간(분). 엔진이 알려주지 않아서 설정의 CACHE_TTL_MIN으로 시작하고,
// 5분 넘게 쉬었다 보낸 요청이 캐시에 맞았는지 보고 60분/5분을 배움 ($.store에 저장)
const cacheTtl = atom({ plugin: 'custom-sidebar', key: 'cacheTtl' } as const, CACHE_TTL_MIN)
// 1분마다 바뀌는 값: 사이드바가 이걸 읽어서, 바뀔 때마다 엔진이 다시 그림 (남은 시간·경과 시간)
// 요청별 기록에서 펼친 요청(시작 시각), 30개 다 보기
const openTurns = atom({ plugin: 'custom-sidebar', key: 'openTurns' } as const, [] as number[])
const showAllTurns = atom({ plugin: 'custom-sidebar', key: 'showAllTurns' } as const, false)
const tick = atom({ plugin: 'custom-sidebar', key: 'tick' } as const, 0)
// ctx 막대 길이 (/side ctx s|m|l). 저장소에도 둬서 다음 세션에도 유지
const ctxSize = atom({ plugin: 'custom-sidebar', key: 'ctxSize' } as const, 'm' as CtxSize)

// 언어: Claude Code 설정(/config → Language)을 따라감: 한국어면 ko, 그 밖(비어 있음 포함)은 en
type Lang = 'ko' | 'en'
const langOf = (v: unknown): Lang => (typeof v === 'string' && /^\s*(ko|kor|korean|한국)/i.test(v) ? 'ko' : 'en')
async function readLang($: EngineInterface): Promise<Lang> {
  const rows = await $.config.list().catch(() => [])
  return langOf(rows.find(r => r.key === 'language')?.value)
}
// 지금 언어 (session.start 에서 읽고, /config 에서 바꾸면 config.set 훅이 고침)
let lang: Lang = 'en'

// 사이드바 탭: 번호(사이드바 안 단축키이자 /side 번호), 언어별 이름 (/side 탭이름 은 두 언어 다 받음)
const TABS: { id: Tab; num: string; ko: string; en: string }[] = [
  { id: 'usage', num: '1', ko: '사용량', en: 'Usage' },
  { id: 'rooms', num: '2', ko: '채팅방', en: 'Rooms' },
  { id: 'git', num: '3', ko: '변경', en: 'Changes' },
  { id: 'activity', num: '4', ko: '활동', en: 'Activity' },
  { id: 'edit', num: '5', ko: '파일', en: 'Files' },
]
const tabLabel = (x: { ko: string; en: string }) => x[lang]

// 화면에 보이는 글자 (한국어 · 영어). 인자가 있는 건 함수
const KO = {
  // /context의 항목 이름을 한글로
  categories: {
    'System prompt': '시스템 프롬프트',
    'System tools': '시스템 툴',
    'MCP tools': 'MCP 툴',
    'Custom agents': '에이전트',
    'Memory files': '메모리 파일',
    Skills: '스킬',
    Messages: '대화 메시지',
  } as Record<string, string>,
  limits: { five_hour: '5시간', seven_day: '7일', spend_limit: '지출 한도' } as Record<string, string>,
  // 시간
  resetSoon: '곧 리셋',
  resetIn: (when: string) => `${when} 후 리셋`,
  sec: (s: number) => `${s}초`,
  min: (m: number) => `${m}분`,
  hourMin: (h: number, m: number) => `${h}시간 ${m}분`,
  day: (d: number) => `${d}일`,
  underMin: '1분 미만',
  cache: (d: string) => `캐시 ${d}`,
  cacheExpired: '캐시 만료',
  // 프롬프트 위 띠
  sideOpen: '◧ 사이드바 닫기',
  sideClosed: '◧ 사이드바',
  paneTitle: '사이드바',
  // 명령
  sideDesc: '사이드바 열기/닫기 · /side 번호 (또는 탭 이름) 로 그 탭을 열고 키보드로 들어가기 · /side ctx s|m|l 로 ctx 막대 길이',
  sideHint: (n: number) => `[1~${n} | 탭 이름 | ctx s|m|l]`,
  roomDesc: '채팅방: /room 목록, /room 이름 이동, /room + 이름 현재 채팅 저장',
  roomHint: '[이름 | + 이름]',
  cliOnly: '사이드바는 Claude Code CLI(터미널) 전용이에요.',
  ctxNames: { s: '짧게', m: '중간', l: '줄 폭만큼' } as Record<CtxSize, string>,
  ctxNow: (cur: string, name: string) => `ctx 막대 길이: 지금 ${cur} (${name}). /side ctx s · m · l 로 바꿔요.`,
  ctxSet: (want: string, name: string) => `ctx 막대 길이를 ${want} (${name})로 바꿨어요.`,
  noTab: (arg: string, list: string) => `'${arg}' 탭이 없어요. ${list}`,
  noSpace: '사이드바를 띄울 자리가 없어요. 터미널 창을 넓혀 주세요.',
  tabOpened: (num: string, label: string) => `사이드바 ${num}번 ${label} 탭 (Tab 이동 · Enter 선택 · Esc 입력창으로)`,
  closed: '사이드바를 닫았어요.',
  opened: (n: number) => `사이드바를 열었어요. (Esc: 입력창으로, /side 1~${n} 로 그 탭에 바로 이동)`,
  roomNeedName: '저장할 이름을 적어주세요. 예: /room + 로그인 버그',
  roomSaved: (name: string) => `이 채팅을 '${name}'(으)로 저장했어요.`,
  roomNone: '저장한 채팅방이 없어요. /room + 이름 으로 저장하세요.',
  nowTag: '(지금)',
  roomListTitle: '채팅방',
  roomEmptyHere: '(이 폴더엔 없음)',
  roomOtherFolders: '다른 폴더 (새 창에서 열림)',
  roomGoHint: '/room 이름 으로 이동',
  noSuchRoom: (arg: string) => `'${arg}' 채팅방이 없어요. /room 으로 목록을 보세요.`,
  alreadyRoom: (name: string) => `지금 '${name}' 채팅이에요.`,
  openingElsewhere: (name: string, folder: string) => `'${name}'은(는) ${folder} 폴더 채팅이라 새 창에서 엽니다…`,
  switching: (name: string) => `'${name}'(으)로 이동합니다…`,
  // Git
  unknownBranch: '(알 수 없음)',
  diffNewFile: '(새 파일: 아직 git이 추적하지 않음)',
  diffMore: (n: number) => `… ${n}줄 더 있음`,
  diffEmpty: '(변경 내용 없음)',
  diffFail: '(diff를 읽지 못했어요)',
  // 파일 탭 $ 칸
  fileCmds: 'cd 폴더 · cd - · ls [*.java] · pwd · open [파일|.] · touch 파일 · mkdir 폴더',
  onlyThese: (cmds: string) => `이 칸에선 이것만 돼요: ${cmds}`,
  folderOpenFail: '폴더를 열지 못했어요',
  copiedText: (s: string) => `복사했어요: ${s}`,
  noPrev: '바로 전 폴더가 없어요',
  needName: (cmd: string, eg: string) => `${cmd} 다음에 이름을 적어 주세요 (예: ${eg})`,
  noHome: '홈 폴더를 찾지 못했어요. 전체 경로로 적어 주세요',
  exists: (s: string) => `이미 있어요: ${s}`,
  makeFail: (s: string) => `만들지 못했어요: ${s}`,
  made: (isFile: boolean, s: string) => `${isFile ? '파일을' : '폴더를'} 만들었어요: ${s}`,
  notFound: (isOpen: boolean, s: string) => `그런 ${isOpen ? '파일이나 폴더가' : '폴더가'} 없어요 (또는 권한이 없어요): ${s}`,
  noFolderApp: '폴더를 열 프로그램을 찾지 못했어요',
  notDir: (s: string) => `폴더가 아니에요: ${s} (파일은 open ${s} 또는 목록에서 누르면 열려요)`,
  runFail: '실행하지 못했어요',
  cmdPlaceholder: 'cd 폴더 · ls · help',
  // 열 프로그램
  openers: { code: 'VS Code', idea: 'IntelliJ', notepad: '메모장', ask: '매번 고르기', default: '기본 연결 프로그램' } as Record<Opener, string>,
  progNotFound: (cmd: string) => `프로그램을 찾지 못했어요: ${cmd} (실행 파일 경로나 명령 이름을 확인하세요)`,
  openerAdded: (label: string) => `열 프로그램에 추가했어요: ${label}`,
  pickApp: (name: string) => `열 프로그램을 고르세요: ${name}`,
  openedWith: (label: string, name: string) => `${label}(으)로 열었어요: ${name}`,
  fellBack: (app: string, name: string) => `${app}를 찾지 못해 메모장으로 열었어요: ${name}`,
  customMissing: (label: string) => `${label} 프로그램을 찾지 못했어요 (옮겼거나 지웠나요? 빼고 다시 추가하세요)`,
  openFailNamed: (name: string) => `열지 못했어요: ${name}`,
  openFail: '열지 못했어요',
  // 채팅방 알림
  roomSavedToast: (name: string) => `이 채팅을 '${name}'(으)로 저장했어요`,
  alreadyHere: '지금 이 채팅이에요',
  cantSwitch: '지금은 이동할 수 없어요. 작업이 끝난 뒤 다시 눌러주세요',
  openedElsewhere: (name: string, folder: string) => `새 창에서 '${name}'(${folder})을 열었어요`,
  pasteCopied: (cmd: string) => `새 터미널에 붙여넣으세요 (복사됨): ${cmd}`,
  runInNew: (cmd: string) => `새 터미널에서 실행하세요: ${cmd}`,
  cantNew: '지금은 새 채팅을 시작할 수 없어요. 작업이 끝난 뒤 다시 눌러주세요',
  newOpened: (folder: string, name: string) => `${folder} 폴더에서 새 채팅 '${name}'을(를) 열었어요`,
  newSavedPaste: (name: string, cmd: string) => `'${name}'을(를) 저장했어요. 새 터미널에 붙여넣으세요 (복사됨): ${cmd}`,
  newSavedRun: (name: string, cmd: string) => `'${name}'을(를) 저장했어요. 새 터미널에서 실행하세요: ${cmd}`,
  moveCurrent: '지금 열려 있는 채팅은 옮길 수 없어요. 다른 채팅에서 옮겨 주세요',
  noSuchFolder: (p: string) => `그런 폴더가 없어요: ${p}`,
  alreadyIn: (name: string, folder: string) => `'${name}'은(는) 이미 ${folder} 폴더 채팅이에요`,
  noTranscript: (name: string) => `'${name}'의 대화 기록을 찾지 못했어요`,
  pathTooLong: '폴더 경로가 너무 길어서 옮길 수 없어요',
  copyFail: '대화 기록을 복사하지 못했어요',
  moved: (name: string, folder: string) => `'${name}'을(를) ${folder} 폴더로 옮겼어요 (원래 폴더 기록은 남겨 둠)`,
  // 활동·지금 상황
  answerQuestion: '질문에 답해 주세요',
  thinking: '생각 중',
  needApproval: (tool: string) => `승인 필요: ${tool}`,
  subagent: '서브에이전트',
  ctxWarn: (p: number) => `컨텍스트 ${p}% — 압축을 고려하세요 (사이드바 › 사용량)`,
  // 사용량 탭
  loadingUsage: '사용량을 불러오는 중…',
  context: '컨텍스트',
  tokens: (a: string, b: string) => `${a} / ${b} 토큰`,
  compactBtn: '압축하기 (/compact)',
  compacting: '대화를 압축하는 중…',
  cantCompact: '지금은 압축할 수 없어요. 작업이 끝난 뒤 다시 눌러주세요',
  breakdown: '구성',
  perTurn: (n: number) => `턴별 증가 (최근 ${n}턴)`,
  lastTurn: (a: string, b: string) => `마지막 턴 +${a} · 최대 +${b}`,
  promptCache: '프롬프트 캐시',
  cacheBusy: '작업 중 · 끝나면 남은 시간이 줄어들기 시작',
  cacheFirst: '첫 응답 뒤부터 표시',
  cacheLeft: (d: string) => `${d} 남음`,
  cacheExpiredLong: '만료됨 · 다음 요청은 대화를 처음부터 다시 읽어서 사용량이 조금 더 들어요',
  cacheTtl: (n: number) => ` · 유지 시간 ${n}분`,
  costLimits: '비용 · 한도',
  sessionCost: (usd: string) => `세션 비용  $${usd}`,
  noLimits: '한도 정보 없음 (구독 요금제에서 표시)',
  refresh: '새로고침',
  // 변경 탭
  loadingGit: 'Git 상태를 불러오는 중…',
  notRepo: '이 폴더는 Git 저장소가 아니에요.',
  loading: '불러오는 중…',
  more: (n: number) => `… ${n}개 더`,
  changedCount: (n: number) => `바뀐 파일 ${n}개 · `,
  byClaude: ' Claude가 수정',
  clean: '깨끗해요. 바뀐 파일 없음 ✓',
  // 채팅방 탭
  newChat: '새 채팅',
  newChatPh: '새 채팅방 이름',
  create: '만들기',
  cancel: '취소',
  moveTo: (name: string) => `'${name}' 옮길 폴더 (다른 창에서 열려 있으면 먼저 닫기)`,
  hereFolder: '(지금 폴더)',
  pathLabel: '경로',
  pathPh: '다른 폴더 경로',
  move: '옮기기',
  nameLabel: '이름',
  namePh: '현재 채팅에 이름 붙여 저장',
  save: '저장',
  newHereHint: '이 창에서 새 채팅을 시작해요 (지금 채팅은 /resume 에 남아요)',
  noRoomsHere: '저장한 채팅방이 없어요. 위에 이름을 입력해 저장하세요.',
  roomCmdHint: '/room 이름 으로도 이동할 수 있어요',
  otherFolders: '다른 폴더',
  otherHint: '누르면 그 폴더에서 새 터미널 창으로 열려요',
  newElsewhereHint: (folder: string) => `${folder} 폴더에서 새 터미널 창으로 열려요`,
  roomsReloaded: '채팅방 목록을 새로 불러왔어요',
  // 파일 탭
  loadingFolder: '폴더를 불러오는 중…',
  addHelp: {
    win: { eg: 'C:\\Program Files\\Sublime Text\\sublime_text.exe 또는 subl', tip: "탐색기에서 파일을 Shift+우클릭 → '경로로 복사' 한 걸 붙여넣어도 돼요" },
    mac: { eg: 'Zed · Sublime Text (앱 이름) 또는 subl', tip: "Finder에서 Option+우클릭 → '경로 이름 복사' 한 걸 붙여넣어도 돼요" },
    linux: { eg: 'gedit · kate · subl (명령 이름)', tip: "터미널에서 'which 명령' 으로 경로를 확인할 수 있어요" },
  },
  openWith: '열 프로그램',
  addApp: '+ 프로그램 추가…',
  add: '추가',
  addPh: (eg: string) => `실행 파일 경로나 명령 (예: ${eg})`,
  addFail: '추가하지 못했어요',
  removeApp: (label: string) => `− ${label} 목록에서 빼기`,
  removed: (label: string) => `목록에서 뺐어요: ${label}`,
  filterInfo: (f: string, n: number) => `${f} 만 보는 중 · ${n}개 · ls 로 전부`,
  noMatch: '맞는 이름이 없어요',
  emptyFolder: '빈 폴더예요',
  moreAbove: (n: number) => `▲ 위에 ${n}개 더 (휠·↑ 로 올리기)`,
  moreBelow: (n: number) => `… ${n}개 더 (ls *.java 처럼 걸러 보기)`,
  // 활동 탭
  timeline: (min: number) => `타임라인 · 최근 ${min}분`,
  runningN: (n: number) => ` · ${n}개 실행 중`,
  noRecord: '아직 기록이 없어요. Claude가 일하면 여기에 막대로 쌓여요',
  mainLane: '메인',
  axisFrom: (min: number) => `-${min}분`,
  axisNow: '지금',
  legendRunning: ' 실행 중 ',
  legendDone: ' 끝남 ',
  legendRest: ' 실패 · ◆ 서브에이전트 $ 백그라운드 셸',
  requests: (n: number) => `요청별 기록 (${n})`,
  noRequests: '아직 보낸 요청이 없어요',
  inProgress: '진행 중',
  toolsN: (n: number) => `도구 ${n}`,
  filesN: (n: number) => `파일 ${n}`,
  failsN: (n: number) => `실패 ${n}`,
  continued: '(이어서 진행)',
  copied: '복사했어요',
  noTools: '도구를 쓰지 않았어요',
  collapse: '▴ 접기',
  showMore: (n: number) => `▾ 더 보기 (${n}개)`,
  reqHint: '요청을 누르면 쓴 도구가 펼쳐져요 · 명령·파일은 눌러서 복사',
  // 맨 위 헤더·지금 상황
  ask: '요청',
  now: '지금',
  todo: '할 일',
  idle: '대기 중',
  checkingFolder: '폴더 확인 중…',
  copyPath: '경로 복사',
  pathCopied: '경로를 복사했어요',
}

const EN: typeof KO = {
  // /context 이름 그대로
  categories: {},
  limits: { five_hour: '5-hour', seven_day: '7-day', spend_limit: 'Spend' },
  resetSoon: 'resets soon',
  resetIn: (when: string) => `resets in ${when}`,
  sec: (s: number) => `${s}s`,
  min: (m: number) => `${m}m`,
  hourMin: (h: number, m: number) => `${h}h ${m}m`,
  day: (d: number) => `${d}d`,
  underMin: '<1m',
  cache: (d: string) => `cache ${d}`,
  cacheExpired: 'cache expired',
  sideOpen: '◧ Close sidebar',
  sideClosed: '◧ Sidebar',
  paneTitle: 'Sidebar',
  sideDesc: 'Open/close the sidebar · /side <number> (or tab name) opens that tab with keyboard focus · /side ctx s|m|l sets the ctx bar length',
  sideHint: (n: number) => `[1-${n} | tab name | ctx s|m|l]`,
  roomDesc: 'Chat rooms: /room lists them, /room <name> switches, /room + <name> saves this chat',
  roomHint: '[name | + name]',
  cliOnly: 'The sidebar only works in the Claude Code CLI (terminal).',
  ctxNames: { s: 'short', m: 'medium', l: 'full width' },
  ctxNow: (cur: string, name: string) => `ctx bar length: ${cur} (${name}). Change it with /side ctx s · m · l.`,
  ctxSet: (want: string, name: string) => `ctx bar length set to ${want} (${name}).`,
  noTab: (arg: string, list: string) => `No tab named '${arg}'. ${list}`,
  noSpace: 'No room to show the sidebar. Make the terminal window wider.',
  tabOpened: (num: string, label: string) => `Sidebar tab ${num} ${label} (Tab to move · Enter to select · Esc back to the prompt)`,
  closed: 'Sidebar closed.',
  opened: (n: number) => `Sidebar opened. (Esc: back to the prompt, /side 1-${n} jumps to a tab)`,
  roomNeedName: 'Type a name to save. e.g. /room + login bug',
  roomSaved: (name: string) => `Saved this chat as '${name}'.`,
  roomNone: 'No saved rooms yet. Save one with /room + <name>.',
  nowTag: '(current)',
  roomListTitle: 'Rooms',
  roomEmptyHere: '(none in this folder)',
  roomOtherFolders: 'Other folders (open in a new window)',
  roomGoHint: 'Switch with /room <name>',
  noSuchRoom: (arg: string) => `No room named '${arg}'. See the list with /room.`,
  alreadyRoom: (name: string) => `You're already in '${name}'.`,
  openingElsewhere: (name: string, folder: string) => `'${name}' is in ${folder}, opening it in a new window…`,
  switching: (name: string) => `Switching to '${name}'…`,
  unknownBranch: '(unknown)',
  diffNewFile: '(new file: not tracked by git yet)',
  diffMore: (n: number) => `… ${n} more lines`,
  diffEmpty: '(no changes)',
  diffFail: "(couldn't read the diff)",
  fileCmds: 'cd folder · cd - · ls [*.java] · pwd · open [file|.] · touch file · mkdir folder',
  onlyThese: (cmds: string) => `Only these work here: ${cmds}`,
  folderOpenFail: "Couldn't open the folder",
  copiedText: (s: string) => `Copied: ${s}`,
  noPrev: 'No previous folder',
  needName: (cmd: string, eg: string) => `Type a name after ${cmd} (e.g. ${eg})`,
  noHome: "Couldn't find your home folder. Type the full path",
  exists: (s: string) => `Already exists: ${s}`,
  makeFail: (s: string) => `Couldn't create: ${s}`,
  made: (isFile: boolean, s: string) => `Created ${isFile ? 'file' : 'folder'}: ${s}`,
  notFound: (isOpen: boolean, s: string) => `No such ${isOpen ? 'file or folder' : 'folder'} (or no permission): ${s}`,
  noFolderApp: "Couldn't find an app to open the folder",
  notDir: (s: string) => `Not a folder: ${s} (open a file with open ${s} or by clicking it in the list)`,
  runFail: "Couldn't run it",
  cmdPlaceholder: 'cd folder · ls · help',
  openers: { code: 'VS Code', idea: 'IntelliJ', notepad: 'Notepad', ask: 'Ask every time', default: 'Default app' },
  progNotFound: (cmd: string) => `Program not found: ${cmd} (check the executable path or command name)`,
  openerAdded: (label: string) => `Added to Open with: ${label}`,
  pickApp: (name: string) => `Choose an app to open: ${name}`,
  openedWith: (label: string, name: string) => `Opened in ${label}: ${name}`,
  fellBack: (app: string, name: string) => `${app} not found, opened in a text editor: ${name}`,
  customMissing: (label: string) => `Couldn't find ${label} (moved or deleted? Remove it and add it again)`,
  openFailNamed: (name: string) => `Couldn't open: ${name}`,
  openFail: "Couldn't open it",
  roomSavedToast: (name: string) => `Saved this chat as '${name}'`,
  alreadyHere: "You're already in this chat",
  cantSwitch: "Can't switch right now. Try again when the current task is done",
  openedElsewhere: (name: string, folder: string) => `Opened '${name}' (${folder}) in a new window`,
  pasteCopied: (cmd: string) => `Paste this in a new terminal (copied): ${cmd}`,
  runInNew: (cmd: string) => `Run this in a new terminal: ${cmd}`,
  cantNew: "Can't start a new chat right now. Try again when the current task is done",
  newOpened: (folder: string, name: string) => `Opened new chat '${name}' in ${folder}`,
  newSavedPaste: (name: string, cmd: string) => `Saved '${name}'. Paste this in a new terminal (copied): ${cmd}`,
  newSavedRun: (name: string, cmd: string) => `Saved '${name}'. Run this in a new terminal: ${cmd}`,
  moveCurrent: "Can't move the chat that's open now. Move it from another chat",
  noSuchFolder: (p: string) => `No such folder: ${p}`,
  alreadyIn: (name: string, folder: string) => `'${name}' is already in ${folder}`,
  noTranscript: (name: string) => `Couldn't find the transcript for '${name}'`,
  pathTooLong: 'The folder path is too long to move to',
  copyFail: "Couldn't copy the transcript",
  moved: (name: string, folder: string) => `Moved '${name}' to ${folder} (the original folder keeps its copy)`,
  answerQuestion: 'Answer the question',
  thinking: 'Thinking',
  needApproval: (tool: string) => `Needs approval: ${tool}`,
  subagent: 'Subagent',
  ctxWarn: (p: number) => `Context ${p}% — consider compacting (Sidebar › Usage)`,
  loadingUsage: 'Loading usage…',
  context: 'Context',
  tokens: (a: string, b: string) => `${a} / ${b} tokens`,
  compactBtn: 'Compact (/compact)',
  compacting: 'Compacting the conversation…',
  cantCompact: "Can't compact right now. Try again when the current task is done",
  breakdown: 'Breakdown',
  perTurn: (n: number) => `Growth per turn (last ${n})`,
  lastTurn: (a: string, b: string) => `Last turn +${a} · max +${b}`,
  promptCache: 'Prompt cache',
  cacheBusy: 'Working · countdown starts when done',
  cacheFirst: 'Shown after the first reply',
  cacheLeft: (d: string) => `${d} left`,
  cacheExpiredLong: 'Expired · the next request re-reads the whole conversation, so it uses a bit more',
  cacheTtl: (n: number) => ` · TTL ${n}m`,
  costLimits: 'Cost · limits',
  sessionCost: (usd: string) => `Session cost  $${usd}`,
  noLimits: 'No limit info (shown on subscription plans)',
  refresh: 'Refresh',
  loadingGit: 'Loading Git status…',
  notRepo: 'This folder is not a Git repository.',
  loading: 'Loading…',
  more: (n: number) => `… ${n} more`,
  changedCount: (n: number) => `${n} changed · `,
  byClaude: ' edited by Claude',
  clean: 'Clean. No changed files ✓',
  newChat: 'New chat',
  newChatPh: 'New room name',
  create: 'Create',
  cancel: 'Cancel',
  moveTo: (name: string) => `Move '${name}' to (close it first if it's open in another window)`,
  hereFolder: '(current folder)',
  pathLabel: 'Path',
  pathPh: 'Another folder path',
  move: 'Move',
  nameLabel: 'Name',
  namePh: 'Name and save this chat',
  save: 'Save',
  newHereHint: 'Starts a new chat in this window (this one stays in /resume)',
  noRoomsHere: 'No saved rooms. Type a name above to save this chat.',
  roomCmdHint: 'You can also switch with /room <name>',
  otherFolders: 'Other folders',
  otherHint: 'Opens in a new terminal window in that folder',
  newElsewhereHint: (folder: string) => `Opens in a new terminal window in ${folder}`,
  roomsReloaded: 'Room list reloaded',
  loadingFolder: 'Loading folder…',
  addHelp: {
    win: { eg: 'C:\\Program Files\\Sublime Text\\sublime_text.exe or subl', tip: "You can also paste a path from Explorer: Shift+right-click a file → 'Copy as path'" },
    mac: { eg: 'Zed · Sublime Text (app name) or subl', tip: "You can also paste a path from Finder: Option+right-click → 'Copy as Pathname'" },
    linux: { eg: 'gedit · kate · subl (command name)', tip: "Run 'which <command>' in a terminal to find the path" },
  },
  openWith: 'Open with',
  addApp: '+ Add program…',
  add: 'Add',
  addPh: (eg: string) => `Executable path or command (e.g. ${eg})`,
  addFail: "Couldn't add it",
  removeApp: (label: string) => `− Remove ${label} from the list`,
  removed: (label: string) => `Removed from the list: ${label}`,
  filterInfo: (f: string, n: number) => `Showing ${f} only · ${n} · ls for all`,
  noMatch: 'No matching names',
  emptyFolder: 'Empty folder',
  moreAbove: (n: number) => `▲ ${n} more above (scroll or ↑)`,
  moreBelow: (n: number) => `… ${n} more (filter like ls *.java)`,
  timeline: (min: number) => `Timeline · last ${min}m`,
  runningN: (n: number) => ` · ${n} running`,
  noRecord: 'Nothing yet. Bars stack up here as Claude works',
  mainLane: 'Main',
  axisFrom: (min: number) => `-${min}m`,
  axisNow: 'now',
  legendRunning: ' running ',
  legendDone: ' done ',
  legendRest: ' failed · ◆ subagent $ background shell',
  requests: (n: number) => `Requests (${n})`,
  noRequests: 'No requests yet',
  inProgress: 'in progress',
  toolsN: (n: number) => `tools ${n}`,
  filesN: (n: number) => `files ${n}`,
  failsN: (n: number) => `failed ${n}`,
  continued: '(continued)',
  copied: 'Copied',
  noTools: 'No tools used',
  collapse: '▴ Collapse',
  showMore: (n: number) => `▾ Show more (${n})`,
  reqHint: 'Click a request to see its tools · click a command or file to copy it',
  ask: 'Ask',
  now: 'Now',
  todo: 'Todo',
  idle: 'Idle',
  checkingFolder: 'Checking folder…',
  copyPath: 'Copy path',
  pathCopied: 'Path copied',
}

const TEXT: Record<Lang, typeof KO> = { ko: KO, en: EN }
const T = () => TEXT[lang]

// ── 작은 도우미들 ──────────────────────────────────────────

const k = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n))
const bar = (ratio: number, width: number) => {
  const filled = Math.round(Math.max(0, Math.min(1, ratio)) * width)
  return '█'.repeat(filled) + '░'.repeat(width - filled)
}
// 평소(normal)는 팔레트의 밝은 게이지 색, 위험하면 주황·빨강
const levelColor = (percent: number, normal: string) =>
  percent >= DANGER_AT ? RED : percent >= WARN_AT ? ORANGE : normal
const limitColor = (percent: number, normal: string) =>
  percent >= LIMIT_DANGER_AT ? RED : percent >= LIMIT_WARN_AT ? ORANGE : normal
const SPARK = '▁▂▃▄▅▆▇█'
const spark = (values: number[]) => {
  const max = Math.max(1, ...values)
  return values.map(v => SPARK[Math.min(7, Math.floor((v / max) * 7.999))] ?? '▁').join('')
}
const untilText = (iso: string | null, now: number) => {
  if (!iso) return ''
  const ms = Date.parse(iso) - now
  if (!Number.isFinite(ms) || ms <= 0) return T().resetSoon
  const min = Math.round(ms / 60000)
  if (min < 60) return T().resetIn(T().min(min))
  const hours = Math.floor(min / 60)
  if (hours < 48) return T().resetIn(T().hourMin(hours, min % 60))
  return T().resetIn(T().day(Math.floor(hours / 24)))
}
const normPath = (p: string) => p.replace(/\\/g, '/')

// ── 활동·지금 상황 도우미 ──────────────────────────────────

const cut = (s: string, n: number) => {
  const one = s.replace(/\s+/g, ' ').trim()
  return one.length > n ? one.slice(0, n - 1) + '…' : one
}
const baseName = (p: string) => normPath(p).split('/').pop() || p

// 도구 호출 한 건을 한 줄로: 무엇을, 누르면 무엇을 복사할지
function describeTool(e: Record<string, unknown>): { label: string; copy?: string } {
  const str = (k: string) => (typeof e[k] === 'string' ? (e[k] as string) : '')
  switch (e.tool) {
    case 'Bash':
    case 'PowerShell':
      return { label: cut(str('description') || str('command'), 60), copy: str('command') || undefined }
    case 'Read':
    case 'Edit':
    case 'Write':
    case 'MultiEdit':
      return { label: baseName(str('file_path')), copy: str('file_path') || undefined }
    case 'NotebookEdit':
      return { label: baseName(str('notebook_path')), copy: str('notebook_path') || undefined }
    case 'Grep':
    case 'Glob':
      return { label: cut(str('pattern'), 50) }
    case 'Agent':
    case 'Task':
      return { label: cut(str('description') || str('prompt'), 50) }
    case 'WebFetch':
      return { label: cut(str('url').replace(/^https?:\/\//, ''), 50), copy: str('url') || undefined }
    case 'WebSearch':
      return { label: cut(str('query'), 50) }
    case 'Skill':
      return { label: str('skill') }
    default:
      return { label: '' }
  }
}

// 12초, 3분, 1시간 5분
const ago = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return T().sec(s)
  const m = Math.floor(s / 60)
  if (m < 60) return T().min(m)
  return T().hourMin(Math.floor(m / 60), m % 60)
}

// 캐시: 마지막 응답 후 남은 시간. null이면 표시 안 함(작업 중이거나 아직 응답 없음)
const cacheLeft = (n: Now, ttlMin: number, at: number) => {
  if (n.isBusy || n.lastReplyAt === null) return null
  return ttlMin * 60_000 - (at - n.lastReplyAt)
}
// 남은 시간만 (5분, 1분 미만)
const cacheDur = (leftMs: number) => (leftMs >= 60_000 ? T().min(Math.ceil(leftMs / 60_000)) : T().underMin)
const cacheText = (leftMs: number) => (leftMs > 0 ? T().cache(cacheDur(leftMs)) : T().cacheExpired)
// 지금도 흘러가는 시간(작업 경과 등): 화면이 1분마다 바뀌어서 분 단위로만
const agoLive = (ms: number) => (ms < 60_000 ? T().underMin : ago(ms))

// 터미널에서 차지하는 칸 수 (한글·한자·전각·이모지는 2칸)
const cellWidth = (str: string) => {
  let w = 0
  for (const ch of str) {
    const cp = ch.codePointAt(0) ?? 0
    w +=
      (cp >= 0x1100 && cp <= 0x115f) ||
      (cp >= 0x2e80 && cp <= 0xa4cf) ||
      (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe30 && cp <= 0xfe4f) ||
      (cp >= 0xff00 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6) ||
      (cp >= 0x1f300 && cp <= 0x1faff)
        ? 2
        : 1
  }
  return w
}

// n칸에 맞게 자르고 끝에 … (한글 2칸 계산)
const fitCells = (s: string, n: number) => {
  if (cellWidth(s) <= n) return s
  let out = ''
  for (const ch of s) {
    if (cellWidth(out + ch) > n - 1) break
    out += ch
  }
  return out + '…'
}

// 타임라인: 시간 구간들을 칸(cell)으로. 0 빈칸, 1 끝남, 2 실행 중, 3 실패
type LaneSpan = { start: number; end?: number; state: 1 | 2 | 3 }
function laneCells(spans: LaneSpan[], from: number, to: number, n: number): number[] {
  const cells = new Array<number>(n).fill(0)
  const step = (to - from) / n
  for (const sp of spans) {
    const end = sp.end ?? to
    if (end < from || sp.start > to) continue
    const a = Math.max(0, Math.floor((sp.start - from) / step))
    const b = Math.min(n - 1, Math.max(a, Math.ceil((end - from) / step) - 1))
    for (let i = a; i <= b; i++) cells[i] = Math.max(cells[i]!, sp.state)
  }
  return cells
}
// 같은 칸이 이어진 구간으로 묶음 (색 바꿀 때만 Text를 새로 씀)
function runsOf(cells: number[]): { state: number; len: number }[] {
  const out: { state: number; len: number }[] = []
  for (const c of cells) {
    const last = out[out.length - 1]
    if (last && last.state === c) last.len++
    else out.push({ state: c, len: 1 })
  }
  return out
}

// chat-theme이 공개한 팔레트 색 읽기. 그리는 중에 읽으면 테마를 바꿀 때 사이드바도 다시 그려짐
type Accent = { main: string; soft: string; gauge: string }
async function readAccent($: EngineInterface): Promise<Accent> {
  try {
    // chat-theme이 없어도 사이드바는 떠야 해서 의존성으로 묶지 않고 직접 읽음
    const { value } = (await $.state.get({ plugin: 'chat-theme', key: 'colors' } as any)) as {
      value?: { claude?: { title?: unknown; border?: unknown } }
    }
    const c = value?.claude
    if (typeof c?.title === 'string' && typeof c?.border === 'string') return accentOf(c.title, c.border)
  } catch {}
  return FALLBACK_ACCENT
}

// 프롬프트 위 ctx 막대: `ctx ▕████░░░░░░░░…░░░░▏ 6%`
// 길이는 줄 폭에 맞춰 늘고 줄어듦 (사이드바를 옆에 붙여 열면 그만큼 짧아짐)
// 평소엔 chat-theme의 Claude 색(찬 칸 title, 빈 칸 border), WARN_AT부터 노랑, DANGER_AT부터 빨강
const CTX_BAR_MIN = 10
const CTX_BAR_MAX = 200
// s·m은 고정 칸 수 (줄이 좁으면 그만큼 줄어듦), l은 줄 폭 끝까지
const CTX_SIZES: Record<CtxSize, number> = { s: 10, m: 30, l: CTX_BAR_MAX }
const isCtxSize = (v: unknown): v is CtxSize => v === 's' || v === 'm' || v === 'l'
// 막대 말고 한 줄에 같이 있는 것: "ctx ▕" 5 + "▏" 1 + " 100%" 5
const CTX_BAR_TEXT = 11
// 버튼 테두리·단축키 표시 몫 + 여유 (터미널 폭을 넘으면 줄이 꺾임)
const CTX_BUTTON_EXTRA = 6
const CTX_ROW_GAP = 2
function ctxBarWidth(bodyColumns: number, size: CtxSize) {
  // 버튼 글자가 바뀌어도 막대가 들썩이지 않게 긴 쪽 기준 (지금 언어로 그리는 글자로 잼)
  const button = Math.max(cellWidth(T().sideOpen), cellWidth(T().sideClosed)) + CTX_BUTTON_EXTRA
  const room = bodyColumns - button - CTX_ROW_GAP - CTX_BAR_TEXT
  return Math.max(CTX_BAR_MIN, Math.min(CTX_SIZES[size], room))
}
function ctxBarColors(percent: number, accent: Accent) {
  if (percent >= DANGER_AT) return { fill: RED, empty: accent.soft }
  if (percent >= WARN_AT) return { fill: YELLOW, empty: accent.soft }
  return { fill: accent.gauge, empty: accent.soft }
}
function ctxBar(Text: any, percent: number, accent: Accent, width: number) {
  const p = Math.max(0, Math.min(100, percent))
  // 1%라도 쓰면 한 칸은 보이게
  const filled = p > 0 ? Math.max(1, Math.round((p / 100) * width)) : 0
  const c = ctxBarColors(p, accent)
  return (
    <Text>
      <Text dimColor>ctx ▕</Text>
      <Text color={c.fill}>{'█'.repeat(filled)}</Text>
      <Text color={c.empty}>{'░'.repeat(width - filled)}</Text>
      <Text dimColor>▏</Text>
      <Text color={c.fill}> {p}%</Text>
    </Text>
  )
}

// ── 데이터 가져오기 ────────────────────────────────────────

async function refreshUsage($: EngineInterface) {
  const u = await $.session.usage({ breakdown: 'summary' })
  const snap: UsageSnap = {
    percent: u.context.percent ?? 0,
    tokens: u.context.tokens ?? 0,
    window: u.context.window,
    categories: (u.context.breakdown?.categories ?? [])
      .filter(c => c.kind === 'used' && c.tokens > 0)
      .map(c => ({ name: c.name, tokens: c.tokens })),
    costUsd: u.cost?.usd ?? null,
    limits: u.rateLimits.map(r => ({
      kind: r.kind,
      percentUsed: r.percentUsed,
      resetsAt: r.resetsAt ?? null,
    })),
  }
  await update($, usage, () => snap)
  return snap
}

async function refreshGit($: EngineInterface) {
  const top = await $.process.run(['git', 'rev-parse', '--show-toplevel']).catch(() => null)
  if (!top || top.exitCode !== 0) {
    await update($, git, () => ({ isRepo: false }) as GitInfo)
    return
  }
  const root = top.stdout.trim()
  const st = await $.process.run(['git', 'status', '--porcelain=v1', '-b'], { cwd: root })
  const lines = st.stdout.split(/\r?\n/).filter(Boolean)
  const head = lines[0]?.startsWith('## ') ? lines.shift()!.slice(3) : ''
  const branch = head.split('...')[0]?.replace(/^No commits yet on /, '') || T().unknownBranch
  const ahead = Number(/ahead (\d+)/.exec(head)?.[1] ?? 0)
  const behind = Number(/behind (\d+)/.exec(head)?.[1] ?? 0)
  const files: GitFile[] = lines.map(l => ({
    code: l.slice(0, 2),
    path: l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop()!,
  }))
  await update($, git, () => ({ isRepo: true, root, branch, ahead, behind, files }) as GitInfo)
}

async function loadDiff($: EngineInterface, path: string) {
  const info = await read($, git)
  if (!info || !info.isRepo) return
  const file = info.files.find(f => f.path === path)
  if (file?.code === '??') {
    await update($, diff, () => T().diffNewFile)
    return
  }
  const run = (args: string[]) =>
    $.process.run(['git', 'diff', '--no-color', ...args, '--', path], { cwd: info.root })
  let out = (await run([])).stdout
  if (!out.trim()) out = (await run(['--cached'])).stdout
  const all = out.split(/\r?\n/)
  const text =
    all.length > MAX_DIFF_LINES
      ? all.slice(0, MAX_DIFF_LINES).join('\n') + '\n' + T().diffMore(all.length - MAX_DIFF_LINES)
      : out
  await update($, diff, () => text || T().diffEmpty)
}

// ── 파일 탭: 폴더 목록. 파일을 누르면 확장자에 연결된 프로그램으로 엶 ────────

const isRootDir = (p: string) => /^([A-Za-z]:)?\/?$/.test(normPath(p))
const joinPath = (dir: string, name: string) => normPath(dir).replace(/\/+$/, '') + '/' + name
function parentOf(p: string) {
  const n = normPath(p).replace(/\/+$/, '')
  const i = n.lastIndexOf('/')
  if (i < 0) return n + '/'
  const up = n.slice(0, i)
  return up === '' ? '/' : /^[A-Za-z]:$/.test(up) ? up + '/' : up
}
const sizeText = (n: number) => (n < 1024 ? `${n}B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)}K` : `${(n / 1048576).toFixed(1)}M`)

async function refreshDir($: EngineInterface, dir?: string) {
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
const globRe = (pat: string) =>
  new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i')

// 경로 칸에 친 것 → 절대 경로: ~ 는 홈, 상대 경로는 지금 폴더 기준, . 과 .. 정리, 따옴표·역슬래시 허용
function resolveTyped(typed: string, dir: string, home: string) {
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
async function openFolder($: EngineInterface, p: string, isWin: boolean) {
  if (isWin) {
    // explorer 는 잘 열려도 종료 코드 1 을 돌려줌 → 결과는 보지 않음
    await $.process.run(['explorer.exe', p.replace(/\//g, '\\')], { timeoutMs: 15_000 }).catch(() => null)
    return true
  }
  const isMac = (await $.process.run(['uname'], { timeoutMs: 5_000 }).catch(() => null))?.stdout.trim() === 'Darwin'
  const r = await $.process.run([isMac ? 'open' : 'xdg-open', p], { timeoutMs: 15_000 }).catch(() => null)
  return r?.exitCode === 0
}

async function makeDir($: EngineInterface, p: string, isWin: boolean) {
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
async function runFileCmd($: EngineInterface, typed: string, surface?: RenderSurface) {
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
const OPENERS: Opener[] = ['code', 'idea', 'notepad', 'ask', 'default']

const isBuiltinOpener = (o: string): o is Opener => (OPENERS as string[]).includes(o)
const psQuote = (s: string) => s.replace(/'/g, "''")

// 직접 추가하려는 프로그램이 이 컴퓨터에 있는지 (실행 파일 경로이거나 PATH의 명령, 맥은 앱 이름도)
async function programExists($: EngineInterface, cmd: string) {
  if ((await $.env.get('OS')) === 'Windows_NT') {
    const script = `$c = '${psQuote(cmd)}'\nif ((Test-Path -LiteralPath $c -PathType Leaf) -or (Get-Command $c -ErrorAction SilentlyContinue)) { exit 0 } else { exit 5 }`
    const r = await $.process
      .run(['powershell.exe', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(script)], { timeoutMs: 15_000 })
      .catch(() => null)
    return r?.exitCode === 0
  }
  const sh = await $.process.run(['sh', '-c', 'command -v "$1" >/dev/null 2>&1 || [ -e "$1" ]', 'sh', cmd], { timeoutMs: 5_000 }).catch(() => null)
  if (sh?.exitCode === 0) return true
  const app = await $.process.run(['open', '-Ra', cmd], { timeoutMs: 5_000 }).catch(() => null)
  return app?.exitCode === 0
}

// '+ 프로그램 추가'에 친 경로·명령을 목록에 넣고 그걸로 고름
async function addOpener($: EngineInterface, typed: string) {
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

async function removeOpener($: EngineInterface, id: string) {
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
async function openExternal($: EngineInterface, path: string) {
  const custom = await read($, edCustom)
  const picked = await read($, edOpener)
  const mine = custom.find(c => c.id === picked)
  // 지워진 프로그램을 가리키고 있으면 VS Code 로
  const opener: Opener | 'custom' = mine ? 'custom' : isBuiltinOpener(picked) ? picked : 'code'
  const label = mine ? mine.label : T().openers[opener as Opener]
  const isWin = (await $.env.get('OS')) === 'Windows_NT'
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

// ── 채팅방 (이름 붙인 세션 사이 이동) ─────────────────────

const samePath = (a: string, b: string) =>
  normPath(a).replace(/\/+$/, '').toLowerCase() === normPath(b).replace(/\/+$/, '').toLowerCase()

async function refreshHere($: EngineInterface) {
  const id = await $.session.id()
  const cwd = await $.session.cwd()
  await update($, here, () => ({ id, cwd }))
}

async function loadRooms($: EngineInterface) {
  const saved = await $.store.get('rooms')
  if (Array.isArray(saved)) {
    const list = saved.filter(
      (r): r is Room =>
        typeof r?.name === 'string' && typeof r?.id === 'string' && typeof r?.cwd === 'string',
    )
    await update($, rooms, () => list)
  }
}

async function saveRooms($: EngineInterface, fn: (list: Room[]) => Room[]) {
  // 다른 창(세션)에서 저장한 것도 살리려고 저장소에서 다시 읽고 고침
  await loadRooms($)
  await update($, rooms, list => {
    const next = fn(list)
    void $.store.set('rooms', next)
    return next
  })
}

async function nameThisRoom($: EngineInterface, name: string) {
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
let pendingTitle: string | null = null

function setTitle($: EngineInterface, name: string) {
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

async function roomNameOf($: EngineInterface, sessionId: string) {
  const saved = await $.store.get('rooms')
  if (!Array.isArray(saved)) return null
  const room = saved.find((r: unknown) => (r as Room | null)?.id === sessionId) as Room | undefined
  return typeof room?.name === 'string' ? room.name : null
}

async function goToRoom($: EngineInterface, room: Room) {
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
let booted = false
let reloading = false
function ensureLoaded($: EngineInterface, cur: Here | null) {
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

const folderKey = (cwd: string) => normPath(cwd).replace(/\/+$/, '').toLowerCase()
const folderName = (cwd: string) => normPath(cwd).replace(/\/+$/, '').split('/').pop() || cwd

// flag: '--resume'(저장한 채팅 이어서) 또는 '--session-id'(그 ID로 새 채팅 시작)
type LaunchFlag = '--resume' | '--session-id'

function claudeCommand(cwd: string, flag: LaunchFlag, id: string, isWin: boolean) {
  return isWin ? `cd "${cwd}"; claude ${flag} ${id}` : `cd '${cwd.replace(/'/g, `'\\''`)}' && claude ${flag} ${id}`
}

function resumeCommand(room: Room, isWin: boolean) {
  return claudeCommand(room.cwd, '--resume', room.id, isWin)
}

// PowerShell 스크립트를 따옴표 문제 없이 넘기려고 UTF-16LE base64로 인코딩
function encodePowerShell(script: string) {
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
async function launchIn($: EngineInterface, cwd: string, flag: LaunchFlag, id: string) {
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
  const command = claudeCommand(cwd, flag, id, isWin)
  try {
    await $.ui.copy({ text: command })
    return { how: 'copied' as const, command }
  } catch {
    return { how: 'shown' as const, command }
  }
}

async function openElsewhere($: EngineInterface, room: Room) {
  const r = await launchIn($, room.cwd, '--resume', room.id)
  if (r.how === 'opened') $.ui.toast(T().openedElsewhere(room.name, folderName(room.cwd)))
  else if (r.how === 'copied') $.ui.toast(T().pasteCopied(r.command))
  else $.ui.toast(T().runInNew(r.command))
}

// ── 새 채팅방 만들기 ──────────────────────────────────────

// 새 채팅 ID (claude --session-id 에 넘길 UUID)
function newSessionId() {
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
let pendingNewRoom: { name: string; fromId: string } | null = null

async function newRoomHere($: EngineInterface, name: string) {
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
async function finishNewRoom($: EngineInterface, at: Here) {
  const p = pendingNewRoom
  if (!p || !at.id || at.id === p.fromId) return
  pendingNewRoom = null
  await update($, here, () => at)
  await nameThisRoom($, p.name)
}

// 다른 폴더: 정한 ID로 저장해 두고 그 폴더에서 새 창으로 시작 (새 창이 뜨면 이 이름이 제목이 됨)
async function newRoomElsewhere($: EngineInterface, cwd: string, name: string) {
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

const projectKey = (cwd: string) => normPath(cwd).replace(/\/+$/, '').replace(/[^a-zA-Z0-9]/g, '-')

async function projectsDir($: EngineInterface, isWin: boolean) {
  const conf = await $.env.get('CLAUDE_CONFIG_DIR')
  const home = (isWin ? await $.env.get('USERPROFILE') : undefined) ?? (await $.env.get('HOME')) ?? ''
  const base = conf ? normPath(conf) : home ? normPath(home).replace(/\/+$/, '') + '/.claude' : ''
  return base ? base.replace(/\/+$/, '') + '/projects' : ''
}

// 그 폴더의 기록이 들어갈 곳. 아주 긴 경로(200자 넘음)는 Claude Code가 뒤에 해시를 붙여서, 이미 있는 폴더에서 찾음
async function projectFolder($: EngineInterface, base: string, cwd: string) {
  const key = projectKey(cwd)
  if (key.length <= 200) return `${base}/${key}`
  const list = await $.fs.list(base).catch(() => [])
  const hit = list.filter(e => e.kind === 'dir' && e.name.startsWith(key.slice(0, 200) + '-'))
  return hit.length === 1 ? `${base}/${hit[0]!.name}` : null
}

const hasFile = async ($: EngineInterface, p: string) => (await $.fs.stat(p).catch(() => null))?.kind === 'file'

// 이 채팅의 기록이 있는 곳: 저장한 폴더 쪽을 먼저 보고, 없으면 모든 폴더에서 찾음
async function findTranscript($: EngineInterface, base: string, room: Room) {
  const guess = await projectFolder($, base, room.cwd)
  if (guess && (await hasFile($, `${guess}/${room.id}.jsonl`))) return guess
  for (const e of await $.fs.list(base).catch(() => [])) {
    if (e.kind === 'dir' && (await hasFile($, `${base}/${e.name}/${room.id}.jsonl`))) return `${base}/${e.name}`
  }
  return null
}

async function copyTranscript($: EngineInterface, from: string, to: string, id: string, isWin: boolean) {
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
async function moveRoom($: EngineInterface, room: Room, typed: string) {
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

async function startup($: EngineInterface, at?: Here) {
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
    lang = await readLang($)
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
  on('config.set', async ($, e, next) => {
    const r = await next(e)
    if (e.key === 'language' && !r.deny) {
      lang = langOf(e.value)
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
    pendingTitle = null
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
    // /side ctx s|m|l: 프롬프트 위 ctx 막대 길이
    const ctxArg = /^ctx(?:\s+(\S+))?$/i.exec(arg)
    if (ctxArg) {
      const want = (ctxArg[1] ?? '').toLowerCase()
      const names = T().ctxNames
      if (!isCtxSize(want)) {
        const cur = await read($, ctxSize)
        return { text: T().ctxNow(cur, names[cur]) }
      }
      await update($, ctxSize, () => want)
      await $.store.set('ctxSize', want)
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
    // CLI(터미널) 전용: 데스크톱 앱 · VS Code · 모바일에서는 버튼·ctx 막대를 그리지 않음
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
            onPress={() => refreshUsage($).catch(() => {})}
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
        <Button key="refresh-git" label={T().refresh} onPress={() => refreshGit($).catch(() => {})} />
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
      const fileList = info.files.length > 0 && (
        <Box flexDirection="column" {...(wide && sel ? { width: Math.max(30, Math.floor(width * 0.4)) } : {})}>
          {info.files.slice(0, wide ? 60 : 30).map((f, i) => (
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
              {byClaude(f.path) && <Text color={accent.main}>●</Text>}
            </Box>
          ))}
          {info.files.length > (wide ? 60 : 30) && (
            <Text dimColor>{T().more(info.files.length - (wide ? 60 : 30))}</Text>
          )}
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
          {info.files.length === 0 && <Text dimColor>{T().clean}</Text>}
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
            <Button key="ed-refresh" label={T().refresh} plain dimColor onPress={() => refreshDir($).catch(() => {})} />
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
      const openerUi = 'Select' in ui && (
        <Box flexDirection="column">
          <ui.Select
            key="ed-opener"
            label={T().openWith}
            value={pickedCustom || isBuiltinOpener(picked) ? picked : 'code'}
            options={[
              ...OPENERS.map(o => ({ value: o, label: T().openers[o] })),
              ...custom.map(c => ({ value: c.id, label: c.label })),
              { value: ADD, label: T().addApp },
            ]}
            onSelect={async (value: string) => {
              if (value === ADD) {
                await update($, edAdding, () => true)
                return
              }
              if (!isBuiltinOpener(value) && !custom.some(c => c.id === value)) return
              await update($, edAdding, () => false)
              await update($, edOpener, () => value)
              await $.store.set('edOpener', value)
            }}
          />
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
          <Button key="ed-refresh" label={T().refresh} plain dimColor onPress={() => refreshDir($).catch(() => {})} />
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
        <Box flexDirection="row" columnGap={2} flexWrap="wrap">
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
