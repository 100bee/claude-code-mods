// 스피너 색을 고르는 계절 (chat-theme 팔레트 이름과 같음)
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

declare module 'claude-code' {
  interface PluginState {
    'season-spinner': {
      // 켜짐/꺼짐 (/season-spinner on|off). 저장소에도 둬서 다음 세션에도 유지
      isOn: boolean
      // 작업 중에 0.1초마다 1씩 오르는 값: 띠 위치와 별표 모양을 정함
      tick: number
    }
  }
}
