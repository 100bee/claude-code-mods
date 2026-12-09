// Pixel art for Clawd. One character = one square pixel, '.' = transparent.
// Clawd 픽셀 그림. 글자 하나 = 정사각 픽셀 하나, '.' = 투명

export type Size = 's' | 'm'
export type Action = 'think' | 'search' | 'read' | 'edit' | 'bash' | 'write' | 'agent' | 'walk'
type Eyes = 'center' | 'up' | 'down' | 'right' | 'upRight' | 'downRight' | 'blink' | 'blinkRight'
type Pt = [number, number]
type Frame = { eyes: Eyes; arm: boolean; legs?: 0 | 1 | 2; prop: string[] }
type Art = {
  width: number
  height: number
  // 소품을 얹기 시작하는 열 (이 열부터 prop 문자열이 겹쳐짐)
  propX: number
  body: string[]
  rightArm: Pt[]
  eyes: Record<Eyes, [number[], number[]]>
  legLift: Record<1 | 2, Pt[]>
  actions: Record<Action, Frame[]>
}

// Colors (0xRRGGBB) · 색
export const COLORS: Record<string, number> = {
  C: 0xd97757, // Clawd
  K: 0x1a1a1a, // 눈
  W: 0xf4f4f4, // 종이·말풍선
  k: 0x8a8f98, // 글줄
  M: 0xa9b0b8, // 망치 머리
  N: 0xb5835a, // 나무 손잡이·책 등
  P: 0x8a6440, // 판자 윗면
  p: 0x6a4a2c, // 판자 아랫면
  s: 0xffe27a, // 불꽃
  L: 0x8a8f98, // 모니터 테두리
  E: 0x1f2a33, // 화면
  t: 0x7fe07f, // 화면 글자
  l: 0x5a5e66, // 키보드
  B: 0xd9453b, // 책 표지
  O: 0xe0b84a, // 돋보기 테
  I: 0xa8d8f0, // 돋보기 알
  G: 0x5f5f5f, // 일을 끝낸 에이전트
}

const set = (rows: string[], pts: Pt[], ch: string) => {
  const g = rows.map(r => r.split(''))
  for (const [x, y] of pts) g[y]![x] = ch
  return g.map(r => r.join(''))
}
const run = (row: number, from: number, count: number): Pt[] =>
  Array.from({ length: count }, (_, i) => [from + i, row] as Pt)

// ── m: 시작 화면 로고(▐▛███▜▌)를 2배로. 장면 30 x 10, 터미널 30칸 x 5줄 ──────
function mediumArt(): Art {
  const W = 30
  const H = 10
  const PX = 15
  const empty = Array<string>(H).fill('.'.repeat(W - PX))
  const prop = (rows: Record<number, string>) => empty.map((r, i) => rows[i] ?? r)

  const bubble = prop({
    0: '.......WWWWWWW.',
    1: '......WWWWWWWWW',
    2: '......WWWWWWWWW',
    3: '.....W.WWWWWWW.',
    4: '...W...........',
  })
  const dots = (n: number) => set(bubble, [8, 10, 12].slice(0, n).flatMap(x => [[x, 1], [x, 2]] as Pt[]), 'k')

  const bookA = prop({
    3: '....WWWW.WWWW..',
    4: '...WkkkWNWkkkW.',
    5: '...WWWWWNWWWWW.',
    6: 'CCCWkkWWNWkkkW.',
    7: 'CCCWWWWWNWWWWW.',
    8: '...BBBBBBBBBBB.',
  })
  const bookFlip = prop({
    1: '.........WWW...',
    2: '.........WWW...',
    3: '....WWWW.WWWW..',
    4: '...WkkkWNWWWWW.',
    5: '...WWWWWNWWWWW.',
    6: 'CCCWkkWWNWWWWW.',
    7: 'CCCWWWWWNWWWWW.',
    8: '...BBBBBBBBBBB.',
  })
  const bookC = prop({
    3: '....WWWW.WWWW..',
    4: '...WkkWWNWkkkW.',
    5: '...WWWWWNWWWWW.',
    6: 'CCCWkkkWNWkkWW.',
    7: 'CCCWWWWWNWWWWW.',
    8: '...BBBBBBBBBBB.',
  })

  const plank = { 8: '.....PPPPPPPPPP', 9: '.....pppppppppp' }
  const hammerUp = prop({
    0: '...MMM.........',
    1: '...MMM.........',
    2: '....N..........',
    3: '....N..........',
    4: 'CCCCN..........',
    5: 'CCCC...........',
    ...plank,
  })
  const hammerDown = prop({
    3: '...........s...',
    4: 'CCCC....MM.....',
    5: 'CCCCNNNNMM..s..',
    6: '........MM.....',
    7: '......s.MM.....',
    ...plank,
  })

  const term = (cursor: boolean, armUp: boolean) =>
    prop({
      0: '.....LLLLLLLLLL',
      1: '.....LEEEEEEEEL',
      2: '.....LEtEEEEEEL',
      3: '.....LEEtEEEEEL',
      4: cursor ? '.....LEtEttEEEL' : '.....LEtEEEEEEL',
      5: armUp ? 'CCC..LLLLLLLLLL' : '.....LLLLLLLLLL',
      6: 'CCC......LL....',
      7: armUp ? '...lLlLlLlLlL..' : 'CCClLlLlLlLlL..',
    })

  const glassNear = prop({
    0: '......OOOO.....',
    1: '.....OIWIIO....',
    2: '.....OIIIIO....',
    3: '.....OIIIIO....',
    4: '.....OIIIIO....',
    5: 'CC..N.OOOO.....',
    6: 'CCCN...........',
  })
  const glassFar = prop({
    0: '.........OOOO..',
    1: '........OIWIIO.',
    2: '........OIIIIO.',
    3: '........OIIIIO.',
    4: '........OIIIIO.',
    5: 'CCCCC..N.OOOO..',
    6: 'CCCCCCN........',
  })

  const speechBase = prop({
    0: '.....WWWWWWWWW.',
    1: '....WWWWWWWWWWW',
    2: '....WWWWWWWWWWW',
    3: '....WWWWWWWWWWW',
    4: '....WWWWWWWWWWW',
    5: '....WWWWWWWWWW.',
    6: '...W...........',
  })
  const speech = (a: number, b: number) => set(speechBase, [...run(2, 6, a), ...run(4, 6, b)], 'k')

  // 하위 에이전트에게 맡기는 중: 손을 흔듦 (에이전트는 정보판 아래 줄에 작은 Clawd로 따로 나옴)
  const wave = (armHigh: boolean) => {
    const rows: Record<number, string> = {}
    const arm = 'CC.............'
    if (armHigh) rows[0] = rows[1] = arm
    else rows[2] = rows[3] = arm
    return prop(rows)
  }

  return {
    width: W,
    height: H,
    propX: PX,
    body: [
      '...CCCCCCCCCCCC...',
      '...CCCCCCCCCCCC...',
      '...CCCCCCCCCCCC...',
      '...CCCCCCCCCCCC...',
      '.CCCCCCCCCCCCCC...',
      '.CCCCCCCCCCCCCC...',
      '...CCCCCCCCCCCC...',
      '...CCCCCCCCCCCC...',
      '....C.C....C.C....',
      '....C.C....C.C....',
    ],
    rightArm: [[15, 4], [16, 4], [15, 5], [16, 5]],
    eyes: {
      center: [[5, 12], [2, 3]],
      up: [[5, 12], [1, 2]],
      down: [[5, 12], [3, 4]],
      right: [[6, 13], [2, 3]],
      upRight: [[6, 13], [1, 2]],
      downRight: [[6, 13], [3, 4]],
      blink: [[5, 12], [3]],
      blinkRight: [[6, 13], [3]],
    },
    legLift: { 1: [[4, 9], [11, 9]], 2: [[6, 9], [13, 9]] },
    actions: {
      think: [0, 1, 2, 3, 3].map(n => ({ eyes: 'upRight', arm: true, prop: dots(n) })),
      search: [
        { eyes: 'upRight', arm: false, prop: glassNear },
        { eyes: 'upRight', arm: false, prop: glassNear },
        { eyes: 'right', arm: false, prop: glassFar },
        { eyes: 'right', arm: false, prop: glassFar },
      ],
      read: [
        { eyes: 'downRight', arm: false, prop: bookA },
        { eyes: 'down', arm: false, prop: bookA },
        { eyes: 'downRight', arm: false, prop: bookA },
        { eyes: 'down', arm: false, prop: bookFlip },
        { eyes: 'downRight', arm: false, prop: bookC },
        { eyes: 'down', arm: false, prop: bookC },
      ],
      edit: [
        { eyes: 'right', arm: false, prop: hammerUp },
        { eyes: 'right', arm: false, prop: hammerUp },
        { eyes: 'right', arm: false, prop: hammerUp },
        { eyes: 'blinkRight', arm: false, prop: hammerDown },
        { eyes: 'blinkRight', arm: false, prop: hammerDown },
      ],
      bash: [
        { eyes: 'right', arm: false, prop: term(true, false) },
        { eyes: 'right', arm: false, prop: term(true, true) },
        { eyes: 'right', arm: false, prop: term(false, false) },
        { eyes: 'right', arm: false, prop: term(false, true) },
      ],
      write: [[3, 0], [6, 0], [7, 2], [7, 5], [7, 5]].map(([a, b]) => ({
        eyes: 'right',
        arm: true,
        prop: speech(a!, b!),
      })),
      agent: [
        { eyes: 'right', arm: false, prop: wave(false) },
        { eyes: 'right', arm: false, prop: wave(true) },
      ],
      walk: ([0, 1, 0, 2] as const).map(legs => ({ eyes: 'center', arm: true, legs, prop: prop({}) })),
    },
  }
}

// ── s: 작은 Clawd. 장면 17 x 6, 터미널 17칸 x 3줄 ─────────────────────────
function smallArt(): Art {
  const W = 17
  const H = 6
  const PX = 7
  const empty = Array<string>(H).fill('.'.repeat(W - PX))
  const prop = (rows: Record<number, string>) => empty.map((r, i) => rows[i] ?? r)

  const bubble = prop({
    0: '....WWWWW.',
    1: '...WWWWWWW',
    2: '....WWWWW.',
    3: '..W.......',
  })
  const dots = (n: number) => set(bubble, [4, 6, 8].slice(0, n).map(x => [x, 1] as Pt), 'k')

  const bookA = prop({
    1: '...WW.WW..',
    2: '..WkkNkkW.',
    3: 'CCWWWNWWW.',
    4: '..BBBBBBB.',
  })
  const bookFlip = prop({
    0: '......WW..',
    1: '...WW.WW..',
    2: '..WkkNWWW.',
    3: 'CCWWWNWWW.',
    4: '..BBBBBBB.',
  })
  const bookC = prop({
    1: '...WW.WW..',
    2: '..WWkNkWW.',
    3: 'CCWkWNWkW.',
    4: '..BBBBBBB.',
  })

  const hammerUp = prop({
    0: '.MMM......',
    1: '..N.......',
    2: '..N.......',
    3: 'CCN.......',
    5: '...PPPPPPP',
  })
  const hammerDown = prop({
    1: '........s.',
    2: '......MM.s',
    3: 'CCNNNNMM..',
    4: '....s.MM..',
    5: '...PPPPPPP',
  })

  const term = (cursor: boolean, armUp: boolean) =>
    prop({
      0: '....LLLLLL',
      1: '....LtEEEL',
      2: cursor ? '....LEttEL' : '....LEEEEL',
      3: armUp ? 'CC..LLLLLL' : '....LLLLLL',
      4: armUp ? '......LL..' : 'CC....LL..',
      5: '..lLlLlLl.',
    })

  const glassNear = prop({
    0: '....OO....',
    1: '...OWIO...',
    2: '...OIIO...',
    3: 'CCN.OO....',
  })
  const glassFar = prop({
    0: '.......OO.',
    1: '......OWIO',
    2: '......OIIO',
    3: 'CCCCCN.OO.',
  })

  const speechBase = prop({
    0: '....WWWWW.',
    1: '...WWWWWWW',
    2: '...WWWWWWW',
    3: '...WWWWWWW',
    4: '...WWWWWW.',
    5: '..W.......',
  })
  const speech = (a: number, b: number) => set(speechBase, [...run(1, 4, a), ...run(3, 4, b)], 'k')

  const wave = (armHigh: boolean) => prop({ [armHigh ? 1 : 2]: 'C.........' })

  return {
    width: W,
    height: H,
    propX: PX,
    body: [
      '........',
      '.CCCCCC.',
      '.CCCCCC.',
      'CCCCCCC.',
      '.CCCCCC.',
      '..C..C..',
    ],
    rightArm: [[7, 3]],
    eyes: {
      center: [[2, 5], [2]],
      up: [[2, 5], [1]],
      down: [[2, 5], [3]],
      right: [[3, 6], [2]],
      upRight: [[3, 6], [1]],
      downRight: [[3, 6], [3]],
      // 눈이 한 픽셀이라 감으면 그냥 안 그림
      blink: [[], []],
      blinkRight: [[], []],
    },
    legLift: { 1: [[2, 5]], 2: [[5, 5]] },
    actions: {
      think: [0, 1, 2, 3, 3].map(n => ({ eyes: 'upRight', arm: true, prop: dots(n) })),
      search: [
        { eyes: 'upRight', arm: false, prop: glassNear },
        { eyes: 'upRight', arm: false, prop: glassNear },
        { eyes: 'right', arm: false, prop: glassFar },
        { eyes: 'right', arm: false, prop: glassFar },
      ],
      read: [
        { eyes: 'downRight', arm: false, prop: bookA },
        { eyes: 'down', arm: false, prop: bookA },
        { eyes: 'downRight', arm: false, prop: bookA },
        { eyes: 'down', arm: false, prop: bookFlip },
        { eyes: 'downRight', arm: false, prop: bookC },
        { eyes: 'down', arm: false, prop: bookC },
      ],
      edit: [
        { eyes: 'right', arm: false, prop: hammerUp },
        { eyes: 'right', arm: false, prop: hammerUp },
        { eyes: 'right', arm: false, prop: hammerUp },
        { eyes: 'blinkRight', arm: false, prop: hammerDown },
        { eyes: 'blinkRight', arm: false, prop: hammerDown },
      ],
      bash: [
        { eyes: 'right', arm: false, prop: term(true, false) },
        { eyes: 'right', arm: false, prop: term(true, true) },
        { eyes: 'right', arm: false, prop: term(false, false) },
        { eyes: 'right', arm: false, prop: term(false, true) },
      ],
      write: [[2, 0], [4, 0], [5, 2], [5, 4], [5, 4]].map(([a, b]) => ({
        eyes: 'right',
        arm: true,
        prop: speech(a!, b!),
      })),
      agent: [
        { eyes: 'right', arm: false, prop: wave(false) },
        { eyes: 'right', arm: false, prop: wave(true) },
      ],
      walk: ([0, 1, 0, 2] as const).map(legs => ({ eyes: 'center', arm: true, legs, prop: prop({}) })),
    },
  }
}

// ── 에이전트 줄의 작은 Clawd: 6 x 4 (터미널 6칸 x 2줄) ──────────────────
// 걸을 때 다리가 번갈아 나오고, 가끔 눈을 깜빡임. 끝나면 회색(G)
export function miniAt(tick: number, done: boolean, blink: boolean): string[] {
  const legs = done || tick % 4 < 2 ? '.C..C.' : 'C....C'
  const face = done || blink ? 'CCCCCC' : 'CKCCKC'
  const rows = ['.CCCC.', face, '.CCCC.', legs]
  return done ? rows.map(r => r.replace(/C/g, 'G')) : rows
}

const ARTS: Record<Size, Art> = { s: smallArt(), m: mediumArt() }

function compose(art: Art, f: Frame): string[] {
  const g = art.body.map(r => (r + '.'.repeat(art.width - r.length)).split(''))
  if (f.arm) for (const [x, y] of art.rightArm) g[y]![x] = 'C'
  if (f.legs) for (const [x, y] of art.legLift[f.legs]) g[y]![x] = '.'
  const [xs, ys] = art.eyes[f.eyes]
  for (const x of xs) for (const y of ys) g[y]![x] = 'K'
  f.prop.forEach((row, y) => {
    if (row.length !== art.width - art.propX) throw new Error(`prop row ${y}: ${row.length}`)
    row.split('').forEach((ch, i) => {
      if (ch !== '.') g[y]![art.propX + i] = ch
    })
  })
  return g.map(r => r.join(''))
}

// 미리 합쳐 둔 프레임: [크기][동작] → { 보통, 깜빡임 }
type Built = { frames: string[][]; blinks: string[][] }
const blinkOf = (e: Eyes): Eyes => (e.startsWith('blink') ? e : /right/i.test(e) ? 'blinkRight' : 'blink')
const BUILT = Object.fromEntries(
  (Object.keys(ARTS) as Size[]).map(size => {
    const art = ARTS[size]
    const byAction = Object.fromEntries(
      (Object.keys(art.actions) as Action[]).map(a => [
        a,
        {
          frames: art.actions[a].map(f => compose(art, f)),
          blinks: art.actions[a].map(f => compose(art, { ...f, eyes: blinkOf(f.eyes) })),
        },
      ]),
    ) as Record<Action, Built>
    return [size, byAction]
  }),
) as Record<Size, Record<Action, Built>>

export const sceneSize = (size: Size) => ({ width: ARTS[size].width, height: ARTS[size].height })
export const frameCount = (size: Size, action: Action) => BUILT[size][action].frames.length

// tick번째 프레임 (blink면 눈 감은 그림)
export function sceneAt(size: Size, action: Action, tick: number, blink: boolean): string[] {
  const b = BUILT[size][action]
  const i = tick % b.frames.length
  return (blink ? b.blinks : b.frames)[i]!
}
