**English** | [한국어](README.ko.md)

# chat-theme

A mod that wraps your messages and Claude's replies in a **colored title line and border** so the conversation reads like a chat. Message content (Markdown, code blocks, tables) is left exactly as Claude Code draws it; only the outside is wrapped.

<img src="../docs/chat-theme.en.svg" alt="A conversation with your messages in sky-blue boxes and Claude's replies in orange boxes, plus the five palettes" width="100%">

CLI (terminal) only. In the desktop app, messages are not wrapped and stay as the app draws them.

UI text (the `You` title, command replies) follows Claude Code's language setting (`/config` → Language): Korean when it is Korean, English otherwise.

## Install

At the Claude Code prompt in your terminal:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install chat-theme@claude-code-mods
```

The first one (adding the marketplace) is needed only once per computer. If you've already added it, just run the second.

Press Enter on the `user` install scope. It works right away, no restart needed. Requires Claude Code v2.1.287 or later.

If you already use another mod, run `claude plugin marketplace update claude-code-mods` in your shell first. To update, run `claude plugin update chat-theme@claude-code-mods`, then `/reload-plugins` ([details](../README.md#updating-if-you-already-use-them)).

The other mods (sidebar, season spinner, hotchi gauge, duck) follow the palette you pick here.

## Look

The border is drawn in a muted color and only the title in a strong color + bold, so the box stays calm while who's speaking is obvious at a glance.

The default (box) is a rounded box with the title on the first line inside it.

```
╭──────────────────────────────────────╮    ← You (default: sky blue)
│ You                                  │
│ Can you check the login API error?   │
╰──────────────────────────────────────╯
╭──────────────────────────────────────╮    ← Claude (default: orange, Claude's color)
│ Claude                               │
│ AuthService.java line 42 is …        │
╰──────────────────────────────────────╯
```

The line style only draws a rule above and below.

```
╭─ Claude ─────────────────────────
AuthService.java line 42 is missing the token expiry check.
╰──────────────────────────────────
```

## Commands

`/theme` already exists in Claude Code, so this mod uses `/theme-chat`.

- `/theme-chat default`: you sky blue / Claude orange (default)
- `/theme-chat spring | summer | autumn | winter`: seasonal palettes (picking one locks that season)
- `/theme-chat mono`: monochrome. You gray / Claude white
- `/theme-chat auto`: the palette for the current season, by date. Spring Mar–May, summer Jun–Aug, autumn Sep–Nov, winter Dec–Feb
- `/theme-chat box`: wrap in a rounded box (default)
- `/theme-chat line`: wrap with colored rules above and below only. The message width doesn't shrink, and copied text doesn't pick up border characters
- `/theme-chat on | off`: turn on/off
- `/theme-chat`: show the current settings

When you change the palette or turn the theme on/off, the color of the lines above and below the input box also changes, via Claude Code's `/color`. `/color` only accepts a fixed set of named colors, so each palette is mapped to the closest one: default → `orange`, spring → `pink`, summer → `blue`, autumn, winter and mono → default color, off → default color. `/color` only applies to the current conversation, so it is set again when a new conversation starts (autumn, winter and mono are left alone). Switching style (box/line) does not touch the line color. If you change the color yourself with `/color` mid-conversation, it goes back to the palette color when you pick a palette again or start a new conversation.

| Palette | You | Claude |
|---|---|---|
| default | sky blue `#5ec8f2` | orange (Claude's color) `#d97757` |
| spring | sprout green `#9fd67a` | cherry-blossom pink `#f7a8c4` |
| summer | sunflower yellow `#ffd23f` | ocean blue `#3fa7e0` |
| autumn | maple red `#d9453b` | fallen-leaf brown `#b5835a` |
| winter | snow white `#e8eef2` | ice blue `#a8d8f0` |
| mono | gray `#9aa0a6` | white `#f2f2f2` |

The seasonal colors were chosen so they don't overlap. Winter's snow white can look faint in terminals with a light background.

## If it doesn't show

If Box or Text receives even one prop it doesn't accept, Claude Code skips that hook entirely and draws the message in its original form. The reason often only shows up in the debug log (`claude --debug`). This is why the early 0.2.0 code, which passed `borderTop={false}` to Box, showed no theme at all, and why the box wasn't drawn when `width` and `paddingX` were added. The mod now uses only `flexDirection`, `borderStyle` and `borderColor`, which were actually drawn in 0.1. Tests (`claude plugin test`) don't catch these rejections, so check on the real screen.

- If box doesn't work, switch to `/theme-chat line`. It passes only `flexDirection` to Box.
- If line ends wrap onto the next line, increase `GUTTER` in `hooks/register.tsx` by 1–2.

You can change the colors in `PALETTES` in `hooks/register.tsx`.

## Changes

### 0.5.0

- Also publishes a `signature` color for other mods (maple red in autumn, Claude's color otherwise). The spinner and gauge now follow the published colors instead of palette names, so a new palette only needs a change in chat-theme

### 0.4.0

- New monochrome palette `mono` (you gray / Claude white, default prompt lines). The sidebar, spinner and gauge follow it too

### 0.3.0

- Follows Claude Code's language setting (`/config` → Language): Korean or English (in English the message title `나` becomes `You`)

### 0.2.3

- The lines above and below the input box now change color with the palette (`/color`)

### 0.2.2

- Typing a space after `/theme-chat` shows the accepted values as a dimmed hint

### 0.2.1

- No wrapping in the desktop app (terminal only)

### 0.2.0

- box style: the same box as 0.1 (putting the title in the top border was reverted because Box doesn't accept `borderTop`; inner padding `paddingX` and width `width` were also removed because the box wasn't drawn on the real screen)
- Separate title and border colors per palette (the border is the same color muted toward the background)
- Palettes reorganized into default (formerly ocean, the default) + the four seasons (spring, summer, autumn, winter) + `auto` (current season). sunset, forest, mono, catppuccin, dracula and nord were removed because their colors overlapped. If you were using one, it switches to default
- The chosen palette colors are published so other mods (sidebar etc.) can read them (`chat-theme.colors`)
- Fixed a Korean width bug: the Korean title "나" was counted as 1 column, so the top rule in line style came out one column too long
- Line style rule length: drawn up to window width − `GUTTER` (2 columns by default), and cut off when the sidebar leaves less room. The old line style maxed out at 60 columns
