// Values Clawd publishes for other mods (the sidebar's Settings tab reads them and shows buttons).
// 다른 mod에 공개하는 값 (사이드바 설정 탭이 읽고 버튼으로 보여 줌)

// On or off (/clawd on|off) · 켜짐/꺼짐
export type ClawdIsOn = boolean
// How Clawd follows the chat-theme palette (/clawd style) · 꾸미기 방식
// outfit: seasonal clothes · 옷 입히기, tint: body color only · 색 입히기, full: both · 풀코디, plain: original orange · 원래대로
export type ClawdStyle = 'outfit' | 'tint' | 'full' | 'plain'

declare module 'claude-code' {
  interface PluginState {
    'clawd-buddy': {
      isOn: ClawdIsOn
      style: ClawdStyle
      // Winter easter eggs · 겨울 이스터에그: /shave on|off (beardless Santa · 수염 깎은 산타), /rudolph on|off (Rudolph · 루돌프)
      shave: boolean
      rudolph: boolean
    }
  }
}
