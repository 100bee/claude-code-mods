export type ChatThemeTone = { title: string; border: string }

// The colors of the palette picked with /theme-chat, published for other mods.
// Use the roles below instead of matching on `palette`: then a new palette only needs a change in chat-theme.
// 지금 고른 팔레트의 색. 다른 mod는 팔레트 이름 대신 아래 역할을 쓴다 (새 팔레트는 chat-theme만 고치면 됨).
export type ChatThemeColors = {
  // Palette name ('default', 'spring', …). Only for things drawn per palette, like the ducks' outfits.
  palette: string
  // Your messages: title = strong color, border = the same color dimmed toward the background
  user: ChatThemeTone
  // Claude's messages; also the accent color (sidebar tabs, gauges filling up)
  claude: ChatThemeTone
  // The palette's one signature color, for mods that use a single color (the spinner). Since 0.5.0
  signature?: ChatThemeTone
}

declare module 'claude-code' {
  interface PluginState {
    'chat-theme': {
      colors: ChatThemeColors
      // On or off (/theme-chat on|off). Since 0.6.0
      // 켜짐/꺼짐 (/theme-chat on|off). 0.6.0부터
      isOn: boolean
      // Chat style (/theme-chat box|line). Since 0.7.0
      // 대화 모양 (/theme-chat box|line). 0.7.0부터
      style: 'box' | 'line'
    }
  }
}
