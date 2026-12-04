// custom-sidebar settings: thresholds, colors, widths. Edit these to taste.
// 사이드바 설정값: 경고 기준 · 색 · 폭. 여기 값을 바꾸면 됩니다.

// ════════════════════════════════════════════════════════════
//  Settings: edit only this part to change warning thresholds and colors.
//  설정: 여기만 고치면 경고 기준과 색이 바뀝니다
// ════════════════════════════════════════════════════════════

// Context gauge thresholds (%): below WARN_AT the palette color, from WARN_AT orange, from DANGER_AT red
// 컨텍스트 색 기준 (%): 이 미만 팔레트 색, 이상 주황, DANGER 이상 빨강
export const WARN_AT = 50
export const DANGER_AT = 70
// Status colors: warnings on the gauges, Git file status, ✓ ✗ on the Activity tab
// 상태 색 (게이지 경고, Git 상태 글자, 활동 탭 ✓ ✗). 데이터의 상태를 알리는 데만 씀
export const GREEN = '#7fb069'
export const ORANGE = '#ff8c1a'
export const RED = '#e5534b'
export const YELLOW = '#e0b84a'
// Accent color: current tab, folder icon, breakdown bars and graphs, files Claude edited.
// Follows the chat-theme palette when chat-theme is on, otherwise FALLBACK_ACCENT (Claude orange).
// 강조색: 현재 탭, 폴더 아이콘, 구성 막대·그래프, Claude가 고친 파일 표시.
// chat-theme mod가 켜져 있으면 /theme-chat 으로 고른 팔레트를 따라가고, 없으면 FALLBACK_ACCENT(Claude 주황)를 씀
// Gauges (context, limits) use the accent mixed GAUGE_LIGHTEN toward white, so they stand apart from the cache bar and graphs.
// gauge: 컨텍스트·한도 게이지의 평소 색 = 강조색을 흰색 쪽으로 GAUGE_LIGHTEN 만큼 섞은 밝은 색
// (같은 색이면 캐시 막대·그래프와 구분이 안 돼서). 위험할 때는 노랑·빨강
export const GAUGE_LIGHTEN = 0.35
export type Accent = { main: string; soft: string; gauge: string }
export const lighten = (hex: string, t: number) => {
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
export const accentOf = (main: string, soft: string): Accent => ({ main, soft, gauge: lighten(main, GAUGE_LIGHTEN) })
export const FALLBACK_ACCENT = accentOf('#d97757', '#7b4a3a')
// Plan limit gauge thresholds (%): separate, since 50% of a limit isn't alarming
// 요금제 한도 게이지 색 기준 (%): 한도는 50%가 위험하진 않아서 따로 둠
export const LIMIT_WARN_AT = 80
export const LIMIT_DANGER_AT = 90
// Starting prompt cache lifetime (minutes): 60 or 5. It adjusts itself as you use it
// 프롬프트 캐시 유지 시간 기본값(분): 60 또는 5. 실제와 다르면 쓰다 보면 저절로 맞춰짐
export const CACHE_TTL_MIN = 60
// Max entries shown in the Files tab
// 파일 탭 목록에 보일 최대 개수
export const ED_LIST_MAX = 80
// From this many columns the sidebar switches to two columns (Usage left | right, Changes file list | diff)
// 사이드바 폭이 이 칸 수 이상이면 두 칸 배치 (사용량 탭 좌우, 변경 탭 파일 목록 | diff)
export const WIDE_AT = 90
export const COL_GAP = 3
