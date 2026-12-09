**English** | [한국어](README.ko.md)

> **Legacy**: this mod is no longer updated. Since Claude Code v2.1.233 (August 2026), the to-do list tools are off by default on the newest models, so with default settings the gauge never shows. It works only if you turn the to-do tools on with the environment variable `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`.

# Hotchi Gauge (hotchi-gauge)

A mod that shows a gauge in the status line of **what percentage is done** while Claude makes a to-do list and works through it. Each cell fills in 8 steps, so the gauge rises smoothly even with many tasks.

<img src="../docs/hotchi-gauge.en.svg" alt="A 40% full gauge in the status line, and the gauge colors for each season while filling and when done" width="100%">

```
████▊         40%      ← in progress (Claude's seasonal color)
████████████  ✓ Done   ← all done (your seasonal color)
```

- Calculated as `completed / total` from the to-do list (`TodoWrite`, `TaskCreate`/`TaskUpdate`). Deleted tasks are removed from the total
- No to-do list, no gauge. It won't make up a percentage without something to base it on
- When everything is done, `✓ Done` stays until you send your next request
- To-do lists created by subagents are not counted
- If you have a `statusLine` setting, the gauge is appended to the right of its text; otherwise only the gauge is shown
- CLI (terminal) only. Nothing is drawn in the desktop app

The `✓ Done` label and command replies follow Claude Code's language setting (`/config` → Language): Korean when it is Korean, English otherwise.

## Install

At the Claude Code prompt in your terminal:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install hotchi-gauge@claude-code-mods
```

The first one (adding the marketplace) is needed only once per computer. If you've already added it, just run the second.

Press Enter on the `user` install scope. It works right away, no restart needed. Requires Claude Code v2.1.287 or later.

If you already use another mod, run `claude plugin marketplace update claude-code-mods` in your shell first. To update, run `claude plugin update hotchi-gauge@claude-code-mods`, then `/reload-plugins` ([details](../README.md#updating-if-you-already-use-them)).

## Seasonal colors

The colors use the same seasonal palettes as chat-theme. The gauge fills in Claude's color and switches to your color when everything is done.

| Season | While filling | When done |
|---|---|---|
| Spring (Mar–May) | cherry-blossom pink `#f7a8c4` | sprout green `#9fd67a` |
| Summer (Jun–Aug) | ocean blue `#3fa7e0` | sunflower yellow `#ffd23f` |
| Autumn (Sep–Nov) | fallen-leaf brown `#b5835a` | maple red `#d9453b` |
| Winter (Dec–Feb) | ice blue `#a8d8f0` | snow white `#e8eef2` |
| chat-theme `mono` | white `#f2f2f2` | gray `#9aa0a6` |

The background of the remaining cells is the same color muted toward the background (chat-theme's border color).

- With chat-theme, the gauge follows the picked palette's colors (Claude's color while filling, yours when done): Claude orange to sky blue on `default`, white to gray on `mono`. Changing it redraws the gauge right away
- Without chat-theme, the current season is picked by date

## Commands

- `/hotchi on | off`: turn on/off
- `/hotchi`: show the current setting

## If it doesn't show

- The gauge isn't drawn when the status line is narrower than 30 columns
- If Claude didn't make a to-do list for this request, there's no gauge. Multi-step tasks usually get one
- If the gauge colors look off, check that your terminal supports 24-bit color (truecolor)

Change the number of gauge cells with `WIDTH` and the colors with `SEASONS` in `hooks/register.tsx`.
