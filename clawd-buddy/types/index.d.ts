// Values Clawd publishes for other mods (the sidebar's Settings tab reads isOn).
// 다른 mod에 공개하는 값 (사이드바 설정 탭이 isOn 을 읽음)

// On or off (/clawd on|off) · 켜짐/꺼짐
export type ClawdIsOn = boolean

declare module 'claude-code' {
  interface PluginState {
    'clawd-buddy': {
      isOn: ClawdIsOn
    }
  }
}
