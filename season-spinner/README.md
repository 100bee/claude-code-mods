**English** | [한국어](README.ko.md)

# Season Spinner (season-spinner)

A mod that sends a band of seasonal color rippling left to right across the asterisk and word of the spinner line shown while Claude works (`✻ Enchanting… (14s · ↓ 620 tokens)`).

<img src="../docs/season-spinner.en.svg" alt="The spinner line while working: a seasonal color band passes over the word, and the time and tokens in parentheses are in seasonal colors too. Spring, summer, autumn and winter compared" width="100%">

```
✻ Enchanting… (14s · ↓ 620 tokens · thought for 3s)
    ^^^ the seasonal color band moves one character at a time; the other characters are in a muted seasonal color
```

- Draws its own single line in place of the original spinner line. The asterisk, the word and the parenthesized `(5s · ↓ 369 tokens · thought for 3s)` are all in seasonal colors, with numbers in the strong color and the rest muted
- Time and thinking time are measured by the mod itself. Tokens are the real count for finished responses and an estimate from character count for the response being streamed, so they may differ from the original spinner by a few
- It only animates (every 0.1s) while Claude is working; nothing runs while idle
- It takes 1 line, same as the original spinner
- CLI (terminal) only. The desktop app keeps the original spinner

## Install

At the Claude Code prompt in your terminal:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install season-spinner@claude-code-mods
```

The first one (adding the marketplace) is needed only once per computer. If you've already added it, just run the second.

Press Enter on the `user` install scope. It works right away, no restart needed. Requires Claude Code v2.1.287 or later.

If you already use another mod, run `claude plugin marketplace update claude-code-mods` in your shell first. To update, run `claude plugin update season-spinner@claude-code-mods`, then `/reload-plugins` ([details](../README.md#updating-if-you-already-use-them)).

## Seasonal colors

If you've picked a seasonal palette in chat-theme (fixed like `/theme-chat spring`, or `auto`), the spinner follows that season, and changing it updates the spinner color right away. With the `default` palette it uses Claude orange (the same color as the prompt line `/color orange` and the sidebar accent); without chat-theme, the current season is picked by date.

| Season | Band color |
|---|---|
| Spring (Mar–May) | cherry-blossom pink `#f7a8c4` |
| Summer (Jun–Aug) | ocean blue `#3fa7e0` |
| Autumn (Sep–Nov) | maple red `#d9453b` |
| Winter (Dec–Feb) | ice blue `#a8d8f0` |
| chat-theme `default` | Claude orange `#d97757` |
| chat-theme `mono` | white `#f2f2f2` |

## Commands

- `/season-spinner on | off`: turn on/off (kept for the next session)
- `/season-spinner`: show the current setting and season, e.g. `Season spinner: on · autumn colors now. /season-spinner on · off`

Command replies follow Claude Code's language setting (`/config` → Language): Korean when it is Korean, English otherwise.

## If it doesn't show

- If the colors look off, check that your terminal supports 24-bit color (truecolor)
- Change the band speed with `FRAME_MS`, the band width with `BAND`, and the colors with `SEASONS` in `hooks/register.tsx`
