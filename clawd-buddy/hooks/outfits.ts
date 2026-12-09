// Clawd's seasonal look: follows the chat-theme palette (outfits, body color, weather).
// Clawd 계절 모습: chat-theme 팔레트를 따라 옷을 입히고 몸 색을 바꾸고 날씨를 뿌림.
// sceneAt()이 준 그림(글자 하나 = 픽셀 하나, '.' = 빈칸) 위에 덧그림

import type { Size } from './sprites'

export type Theme = 'default' | 'spring' | 'summer' | 'autumn' | 'winter' | 'mono'
export const isTheme = (v: unknown): v is Theme =>
  v === 'default' || v === 'spring' || v === 'summer' || v === 'autumn' || v === 'winter' || v === 'mono'

// How Clawd follows the palette (/clawd style) · 꾸미는 방식
// outfit: orange Clawd in seasonal clothes · 주황 Clawd에 계절 옷 (기본값)
// tint:   no clothes, body in the palette color · 옷 없이 몸 색만 팔레트 대표색
// full:   both, clothes recolored so they don't vanish into the body · 둘 다 (몸 색과 겹치는 옷은 다른 색으로)
// plain:  always the original orange Clawd · 테마를 따라가지 않는 원래 주황 Clawd
export type Style = 'outfit' | 'tint' | 'full' | 'plain'
export const STYLES: Style[] = ['outfit', 'tint', 'full', 'plain']
export const isStyle = (v: unknown): v is Style => v === 'outfit' || v === 'tint' || v === 'full' || v === 'plain'

// Winter extras (winter palette only) · 겨울 이스터에그 (겨울 팔레트에서만)
// santa: Santa hat + red nose + beard · 산타 모자 + 루돌프 코 + 턱수염 (기본)
// shaved: /shave on, Santa without the beard · 수염 깎은 산타
// rudolph: /rudolph on, same reindeer in every style · 루돌프 (어느 방식이든 같은 루돌프 색)
export type WinterLook = 'santa' | 'shaved' | 'rudolph'

// 옷 색 (sprites.ts COLORS에 없는 글자만 씀)
export const OUTFIT_COLORS: Record<string, number> = {
  A: 0xf7a8c4, // 벚꽃잎
  Q: 0xfbd3e1, // 연한 벚꽃잎
  D: 0xc2577f, // 벚꽃 꽃심
  V: 0x9fd67a, // 잎 (봄 팔레트 새싹 연두)
  Y: 0x262626, // 선글라스
  T: 0x3fa7e0, // 튜브 파랑
  R: 0xd9453b, // 가을 목도리, 빨간 낙엽, 산타 모자
  U: 0xe0902a, // 주황 낙엽
  S: 0xe8eef2, // 모자 털, 턱수염, 눈
  J: 0x4a3324, // 베레모
  X: 0xffd23f, // 노란 종, 별
  n: 0xff3b30, // 루돌프 코 (밝을 때)
  o: 0xb3261e, // 루돌프 코 (어두울 때)
  i: 0xb9c3cc, // 털 · 수염 그림자
  q: 0x7a2a2a, // 입
  r: 0xa8322b, // 산타 모자 그늘
  g: 0xb8860b, // 종 그늘
  v: 0xe8d3a8, // 루돌프 뿔 (크림색, 갈색 몸과 안 겹침)
  F: 0x7a1622, // 루돌프 목줄 (진홍, 코 빨강보다 어둡게)
  z: 0xc8664e, // 루돌프 코 빛 번짐 (갈색 몸에 은은하게)
}

// Rudolph's body (any style) · 루돌프 몸 색 (방식과 상관없이)
export const RUDOLPH_BODY = 0x9c6b45

// tint · full: which chat-theme color becomes the body. Default is the signature color;
// summer uses the "You" color (sunflower yellow) so the blue tube still shows.
// tint · full에서 몸 색으로 쓰는 chat-theme 색: 기본은 대표색, 여름은 나 색(해바라기 노랑)
export const BODY_ROLE: Partial<Record<Theme, 'user'>> = { summer: 'user' }

// full: 몸이 팔레트 색이 되면 같은 색 옷이 몸에 묻힘 → 옷은 그 팔레트의 다른 색으로
const FULL_SWAP: Partial<Record<Theme, Record<string, string>>> = {
  spring: { A: 'W' }, // 벚꽃 분홍 몸 → 흰 벚꽃 (꽃심 진분홍, 잎 연두)
  autumn: { R: 'N' }, // 단풍 빨강 몸 → 낙엽 갈색 · 겨자 줄무늬 목도리 (베레모는 진갈색 그대로)
}

type Dot = [x: number, y: number, color: string]
const run = (x0: number, x1: number, y: number, color: string | ((x: number) => string)): Dot[] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y, typeof color === 'string' ? color : color(x0 + i)] as Dot)

// 크기마다: 위에 더할 빈 줄 수(모자 자리), 덧그릴 점(y는 몸 맨 윗줄이 0)
type Outfit = { headroom: number; dots: Dot[] }
const OUTFITS: Record<Size, Partial<Record<Theme, Outfit>>> = {
  m: {
    spring: {
      headroom: 2,
      // 머리 위 벚꽃 한 송이와 잎
      dots: [[11, -2, 'A'], [10, -1, 'A'], [11, -1, 'D'], [12, -1, 'A'], [11, 0, 'A'], [9, -1, 'V'], [8, 0, 'V'], [13, -2, 'Q']],
    },
    summer: {
      headroom: 0,
      dots: [
        // 선글라스
        ...run(4, 7, 2, 'Y'), ...run(4, 7, 3, 'Y'), ...run(10, 13, 2, 'Y'), ...run(10, 13, 3, 'Y'), ...run(8, 9, 2, 'Y'),
        [5, 2, 'W'], [11, 2, 'W'],
        // 줄무늬 튜브
        ...run(1, 16, 6, x => ((x >> 1) % 2 ? 'W' : 'T')), ...run(1, 16, 7, x => ((x >> 1) % 2 ? 'W' : 'T')),
      ],
    },
    autumn: {
      headroom: 2,
      dots: [
        // 비스듬한 베레모
        [10, -2, 'J'], ...run(5, 13, -1, 'J'), ...run(2, 13, 0, 'J'),
        // 목도리
        ...run(3, 14, 4, x => (x % 4 === 1 ? 'O' : 'R')), [4, 5, 'R'], [4, 6, 'R'], [5, 5, 'O'],
      ],
    },
    winter: {
      headroom: 2,
      dots: [
        // 산타 모자: 꼭대기가 오른쪽으로 처지며 그늘이 지고, 테두리는 머리 폭의 복슬한 흰 털
        ...run(5, 10, -2, 'R'), ...run(11, 12, -2, 'r'),
        ...run(4, 11, -1, 'R'), ...run(12, 15, -1, 'r'),
        // 방울 (머리 오른쪽 밖, 처진 끝에 매달림)
        [16, -1, 'S'], [17, -1, 'S'], [16, 0, 'S'], [17, 0, 'i'],
        ...run(3, 14, 0, x => (x % 4 === 3 ? 'i' : 'S')),
      ],
    },
  },
  s: {
    // s는 그림 맨 윗줄이 비어 있어서 모자 자리를 더하지 않음 (y 0 = 그 빈 줄)
    spring: { headroom: 0, dots: [[5, 0, 'A'], [4, 1, 'A'], [5, 1, 'D'], [6, 1, 'A'], [3, 1, 'V']] },
    summer: {
      headroom: 0,
      dots: [...run(1, 6, 2, 'Y'), [2, 2, 'W'], ...run(0, 7, 4, x => (x % 2 ? 'W' : 'T'))],
    },
    autumn: { headroom: 0, dots: [...run(2, 5, 0, 'J'), ...run(0, 5, 1, 'J')] },
    winter: { headroom: 0, dots: [...run(2, 4, 0, 'R'), [5, 0, 'r'], [6, 0, 'r'], [7, 0, 'S'], ...run(1, 6, 1, x => (x === 4 ? 'i' : 'S'))] },
  },
}

// 루돌프: 크림색 뿔, 진홍 목줄에 매달린 금색 종 (m), 몸 아래 작은 종 (s)
const RUDOLPH: Record<Size, Outfit> = {
  m: {
    headroom: 2,
    dots: [
      // 뿔: 가지 두 개가 하나로 모여 머리에 붙음, 좌우 대칭
      [2, -2, 'v'], [4, -2, 'v'], [3, -1, 'v'], [4, -1, 'v'], [5, -1, 'v'],
      [15, -2, 'v'], [13, -2, 'v'], [14, -1, 'v'], [13, -1, 'v'], [12, -1, 'v'],
      // 목줄: 코와 한 줄 띄움
      ...run(3, 14, 5, 'F'),
      // 종: 위가 좁고 아래가 넓으며, 아래 테와 오른쪽은 그늘, 몸 밖으로 추가 매달림
      [8, 6, 'X'], [9, 6, 'X'], [7, 7, 'X'], [8, 7, 'X'], [9, 7, 'X'], [10, 7, 'g'],
      [7, 8, 'g'], [8, 8, 'g'], [9, 8, 'g'], [10, 8, 'g'], [9, 9, 'g'],
    ],
  },
  s: { headroom: 0, dots: [[1, 0, 'v'], [2, 0, 'v'], [5, 0, 'v'], [6, 0, 'v'], [3, 4, 'X'], [4, 4, 'g'], [4, 5, 'g']] },
}

// 날씨: 벚꽃잎 · 낙엽 · 눈이 빈칸으로만 떨어짐 (Clawd와 소품은 가리지 않음)
const WEATHER: Partial<Record<Theme, { colors: string[]; slow: number }>> = {
  spring: { colors: ['A', 'Q'], slow: 3 },
  autumn: { colors: ['R', 'U', 'O'], slow: 2 },
  winter: { colors: ['S', 'W'], slow: 4 },
}

// tick: 전체 시간(동작이 바뀌어도 날씨가 끊기지 않게)
export function dress(grid: string[], size: Size, theme: Theme, tick: number, style: Style, look: WinterLook = 'santa'): string[] {
  if (style === 'plain') return grid
  const isRudolph = theme === 'winter' && look === 'rudolph'
  // 루돌프는 방식과 상관없이 같은 모습
  if (style === 'tint' && !isRudolph) return grid
  const swap = style === 'full' && !isRudolph ? (FULL_SWAP[theme] ?? {}) : {}
  const outfit = isRudolph ? RUDOLPH[size] : OUTFITS[size][theme]
  const width = grid[0]!.length
  const head = outfit?.headroom ?? 0
  const rows = [...Array.from({ length: head }, () => '.'.repeat(width)), ...grid].map(r => [...r])
  for (const [x, y, c0] of outfit?.dots ?? []) {
    const c = swap[c0] ?? c0
    const row = rows[y + head]
    if (!row || x < 0 || x >= width) continue
    // 튜브는 소품을 가리지 않음
    if (theme === 'summer' && (c0 === 'T' || (c0 === 'W' && y >= 4)) && row[x] !== '.' && row[x] !== 'C') continue
    // 겨울: 위를 보는 눈은 가리지 않고, 머리 밖 방울은 들어 올린 팔 · 소품을 가리지 않음
    if (theme === 'winter' && (row[x] === 'K' || (y >= 0 && row[x] !== '.' && x > (size === 'm' ? 14 : 6)))) continue
    row[x] = c
  }
  if (theme === 'winter') {
    // 수염 먼저, 코는 그 위에
    if (look === 'santa') beard(rows, size, head)
    nose(rows, size, head, tick, isRudolph)
  }
  if (isRudolph) twinkle(rows, size, tick)
  else {
    const w = WEATHER[theme]
    if (w) {
      const height = rows.length
      const count = size === 'm' ? 7 : 4
      for (let i = 0; i < count; i++) {
        const fall = Math.floor(tick / (w.slow + (i % 2))) + i * 5
        const y = fall % height
        const sway = Math.floor(fall / 3 + i) % 2
        const x = (i * 13 + 4 + sway) % width
        if (rows[y]![x] === '.') rows[y]![x] = w.colors[i % w.colors.length]!
      }
    }
  }
  return rows.map(r => r.join(''))
}

// 얼굴: 몸 안의 두 눈(K)을 찾아 코 자리를 구함. 눈을 따라 코 · 콧수염 · 입이 같이 움직임
// nx: 코 왼쪽 칸(코는 2칸), ny: 코 줄 (m은 눈 아랫줄, s는 눈 아래 줄). 눈을 감아 안 보이면 가운데
function faceOf(rows: string[][], size: Size, head: number) {
  const bodyWidth = size === 'm' ? 18 : 8
  const eyes: [number, number][] = []
  for (let y = head; y < head + 6 && y < rows.length; y++)
    for (let x = 0; x < bodyWidth; x++) if (rows[y]![x] === 'K') eyes.push([x, y])
  if (eyes.length < 2) return { nx: size === 'm' ? 8 : 3, ny: head + 3 }
  const xs = eyes.map(e => e[0])
  return {
    nx: Math.floor((Math.min(...xs) + Math.max(...xs)) / 2),
    ny: Math.max(...eyes.map(e => e[1])) + (size === 'm' ? 0 : 1),
  }
}

// 산타 턱수염: 코 밑 콧수염(양끝이 턱수염보다 튀어나와 말림), 그 밑 입, 아래로 좁아지며 몸 밖까지 내려옴(끝은 뾰족).
// 눈 옆에는 그리지 않음 (모자와 겹쳐 보임). 코 자리를 기준으로 그려서 눈 · 코를 따라 움직임
function beard(rows: string[][], size: Size, head: number) {
  const { nx, ny } = faceOf(rows, size, head)
  const put = (x: number, y: number, c: string) => {
    const now = rows[y]?.[x]
    if (now === 'C' || now === '.' || now === 'S' || now === 'i' || now === 'W') rows[y]![x] = c
  }
  const line = (y: number, x0: number, x1: number, color: (x: number) => string) => {
    for (let x = x0; x <= x1; x++) put(x, y, color(x))
  }
  const mouth = (x: number) => x === nx || x === nx + 1
  if (size === 'm') {
    line(ny + 1, nx - 3, nx + 4, () => 'W')
    line(ny + 2, nx - 4, nx + 5, x => (x === nx - 4 || x === nx + 5 ? 'W' : x === nx - 3 || x === nx + 4 ? 'i' : mouth(x) ? 'q' : 'S'))
    line(ny + 3, nx - 3, nx + 4, x => (x === nx - 1 || x === nx + 2 ? 'i' : 'S'))
    line(ny + 4, nx - 2, nx + 3, x => (x === nx - 2 || x === nx + 3 ? 'i' : 'S'))
    line(ny + 5, nx - 1, nx + 2, x => (x === nx - 1 || x === nx + 2 ? 'i' : 'S'))
  } else {
    line(ny, nx - 1, nx + 2, () => 'W')
    line(ny + 1, nx - 2, nx + 3, x => (mouth(x) ? 'q' : x === nx - 2 || x === nx + 3 ? 'i' : 'S'))
    line(ny + 2, nx - 1, nx + 2, x => (x % 2 ? 'S' : 'i'))
  }
}

// 빨간 코: 눈 사이 코 자리에서 0.8초마다 반짝. 루돌프는 밝을 때 양옆으로 빛이 번짐
function nose(rows: string[][], size: Size, head: number, tick: number, glow: boolean) {
  const { nx, ny } = faceOf(rows, size, head)
  const bright = tick % 8 < 4
  for (const x of [nx, nx + 1]) if (rows[ny]?.[x] !== undefined && rows[ny]![x] !== '.') rows[ny]![x] = bright ? 'n' : 'o'
  if (glow && bright) for (const x of [nx - 1, nx + 2]) if (rows[ny]?.[x] === 'C') rows[ny]![x] = 'z'
}

// 루돌프: 눈 대신 밤하늘에 별이 하나씩 반짝임 (빈칸에만, 금색 → 흰색 → 꺼짐)
function twinkle(rows: string[][], size: Size, tick: number) {
  const height = rows.length
  const width = rows[0]!.length
  const count = size === 'm' ? 7 : 4
  for (let i = 0; i < count; i++) {
    const x = (i * 11 + 5) % width
    const y = (i * 5 + 1) % height
    const phase = (tick + i * 5) % 14
    if (phase < 4 && rows[y]![x] === '.') rows[y]![x] = phase < 2 ? 'X' : 'W'
  }
}

// 에이전트 줄의 작은 Clawd는 옷을 입지 않음 (몸 색만 큰 Clawd를 따라감). 일을 마치면 회색
export function dressMini(grid: string[], done: boolean): string[] {
  return done ? grid.map(r => r.replace(/[^.]/g, 'G')) : grid
}
