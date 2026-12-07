// Values hotchi-gauge publishes for other mods (the sidebar's Settings tab reads isOn).
// 다른 mod에 공개하는 값 (사이드바 설정 탭이 isOn 을 읽음)

// On or off (/hotchi on|off). Since 0.5.0
// 켜짐/꺼짐 (/hotchi on|off). 0.5.0부터
export type HotchiIsOn = boolean

declare module 'claude-code' {
  interface PluginState {
    'hotchi-gauge': {
      isOn: HotchiIsOn
    }
  }
}
