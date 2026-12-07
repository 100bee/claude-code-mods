// Values the ducks publish for other mods (the sidebar's Settings tab reads isOn).
// 다른 mod에 공개하는 값 (사이드바 설정 탭이 isOn 을 읽음)

// On or off (/duck on|off). Since 0.5.0
// 켜짐/꺼짐 (/duck on|off). 0.5.0부터
export type DuckIsOn = boolean

declare module 'claude-code' {
  interface PluginState {
    'waddle-duck-windows': {
      isOn: DuckIsOn
    }
  }
}
