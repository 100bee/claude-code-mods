**English** | [한국어](README.ko.md)

# clawd-buddy

While Claude Code works, Clawd (the orange character from the welcome screen) acts out what Claude is doing right now, above the prompt. Beside it: what Claude is doing, the tools used this turn and the latest ones. When subagents run, each gets a little Clawd of its own. Everything leaves when the turn ends.

Clawd is Claude Code's character. This is a fan mod, not made by Anthropic.

<img src="../docs/clawd-buddy.en.svg" alt="Above the prompt, Clawd types at a monitor; beside it the current action, this turn's tool counts and the latest tools, and below them two subagents. Under that, all eight actions" width="100%">

## Install

At the Claude Code prompt in your terminal:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install clawd-buddy@claude-code-mods
```

The first one (adding the marketplace) is needed only once per computer. If you've already added it, just run the second.

Press Enter on the `user` install scope. It works right away, no restart needed. Requires Claude Code v2.1.287 or later.

If you already use another mod, run `claude plugin marketplace update claude-code-mods` in your shell first. To update, run `claude plugin update clawd-buddy@claude-code-mods`, then `/reload-plugins` ([details](../README.md#updating-if-you-already-use-them)).

## What Clawd does

| Claude is | Clawd |
|---|---|
| thinking | looks up, dots fill a thought bubble |
| Grep · Glob · WebSearch | sweeps a magnifying glass |
| Read · WebFetch | reads a book, turning a page now and then |
| Edit · Write | hammers a plank |
| Bash · PowerShell | types at a monitor |
| writing the answer | lines fill a speech bubble |
| Agent (subagent) | waves |
| any other tool | walks in place |

Clawd blinks now and then. The big Clawd follows the main conversation's tools; what subagents do shows in the agent row.

## The board beside Clawd

```
Running  npm test · 19s · ↓ 917 tokens
This turn  read 1 · edit 1 · run 1 · agent 2
Recent     Bash npm test · Edit session.ts · Read session.ts · …
```

- **Line 1**: what Claude is doing and on what (a file, a command, a search), how long the turn has run, tokens received
- **Line 2**: tools used this turn (search · read · edit · run · agent · other)
- **Line 3**: the latest tools, newest first

Tokens are exact for finished replies and estimated from characters while a reply streams, so they can differ a little from the built-in spinner.

## Subagents

When the main conversation starts subagents, each one gets a little walking Clawd with its type, description and what it is doing now. A finished agent stays for 4 seconds as a grey Clawd with `✓ done`, then leaves. If they don't all fit, the row shows as many as fit and counts the rest, like `+2`.

## macOS and Windows

Clawd picks how to draw from the operating system.

| Drawing | Default on | How |
|---|---|---|
| `blocks` | Windows · Linux | half-block characters (▀ ▄), two pixels per cell: small and detailed |
| `spaces` | macOS | two background-colored spaces per pixel: the same shape whatever the line spacing or ambiguous-width setting |

If Clawd looks squashed or striped, switch to the other one. `/clawd auto` goes back to choosing by the system.

## Size

| Size | `blocks` | `spaces` |
|---|---|---|
| `s` small Clawd | 17 columns x 3 rows | 34 x 6 (macOS default) |
| `m` medium Clawd, more detail | 30 x 5 (Windows default) | 60 x 10 |

- Until you pick a size, Clawd uses the one of similar height for the drawing in use
- The board sits beside Clawd and adds no rows
- The agent row goes beside Clawd when there is room, and under it otherwise (size `s`): 2 rows with `blocks`, 4 with `spaces`
- In a narrow window the board moves under Clawd

## Commands

Your choices stay for the next session.

- `/clawd on`, `/clawd off`: turn on, off
- `/clawd s`, `/clawd m`: size
- `/clawd blocks`, `/clawd spaces`, `/clawd auto`: drawing
- `/clawd`: show the current settings

## With waddle-duck

Both draw in the same place above the prompt. When both are on, Clawd shows one line asking you to turn one off, and the ducks keep walking.

```
Clawd and the ducks are both on. Keep one: /clawd off or /duck off
```

`/clawd on` and `/duck on` show the same notice when the other one is on.

## Tuning

- `hooks/register.tsx`: `FRAME_MS` (how long each frame stays), `BLINK_EVERY` (how often Clawd blinks), `AGENT_LINGER_MS` (how long a finished agent stays), `ACTION_OF` (which tool plays which action)
- `hooks/sprites.ts`: `COLORS` and the pixel art for each size

## Notes

- Terminal (CLI) only. The desktop app, VS Code and mobile draw nothing (the `/clawd` command still works).
- Text follows Claude Code's language setting (`/config` → Language): Korean or English.
- Uses no tokens. Everything runs on your computer.
