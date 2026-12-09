**English** | [한국어](README.ko.md)

> **Legacy**: this mod is no longer updated. It keeps working if you already use it, but for a new install we recommend [clawd-buddy](../clawd-buddy/README.md), which acts out what Claude is doing.

# waddle-duck-windows

[waddle-duck](../waddle-duck) for terminals on Windows. On Mac, use `waddle-duck`.

<img src="../docs/waddle-duck.en.svg" alt="A duck family in seasonal outfits walking above the prompt" width="100%">

A mod where, while Claude Code is working (from sending a prompt until the reply finishes), a mother duck and her ducklings waddle left to right in the band above the prompt, with this turn's elapsed time shown below them (`Quack quack… working 12s`). When the work is done, the ducks disappear. Output from other mods that use the same band (token-weather etc.) stays as is below the ducks.

## Install

At the Claude Code prompt in your terminal:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install waddle-duck-windows@claude-code-mods
```

The first one (adding the marketplace) is needed only once per computer. If you've already added it, just run the second.

Press Enter on the `user` install scope. It works right away, no restart needed. Requires Claude Code v2.1.287 or later.

If you already use another mod, run `claude plugin marketplace update claude-code-mods` in your shell first. To update, run `claude plugin update waddle-duck-windows@claude-code-mods`, then `/reload-plugins` ([details](../README.md#updating-if-you-already-use-them)).

## Size and ducklings

You can change these right from the Claude Code prompt, and your choice is kept for the next session.

- `/duck m`: medium duck (6 terminal lines + 1 ground line, default)
- `/duck l`: large duck (8 lines + 1 ground line, more detailed)
- `/duck 0` to `/duck 3`: number of ducklings (3 by default)
- `/duck off`, `/duck on`: turn the ducks off/on (kept for the next session)
- `/duck`: show the current settings

The caption and command replies follow Claude Code's language setting (`/config` → Language): Korean when it is Korean, English otherwise.

## Seasonal outfits (with chat-theme)

If you also use the [chat-theme](../chat-theme) mod, the outfits and ground change with the palette you pick with `/theme-chat`. With `/theme-chat auto`, the ducks change clothes on their own when the season changes.

| Palette | Mother | Ducklings | Ground · weather |
|---|---|---|---|
| `default` (or no chat-theme) | nothing | nothing | grass |
| `spring` | cherry blossom on the head, petals on the back | one petal each | grass with fallen petals · cherry-blossom petals drifting |
| `summer` | sunglasses, striped swim ring | swim ring | water ripples |
| `autumn` | beret, scarf | scarf | dirt path covered in fallen leaves |
| `winter` | bobble hat, scarf | knit hat | snowfield · falling snow |

In seasons with hats, the ducks get 1 line taller to fit the hat, and in summer the swim rings widen the gap between ducks a little.

## Tuning

In `hooks/register.tsx`:
- `TICK_MS`: walking speed (smaller is faster)
- `PALETTE`: duck colors
- `M`, `L`: per-size pixel shapes for the mother (`mom`) and ducklings (`baby`). `height` is the number of frame lines (even), `gap` is the space between ducks

## Notes

- In the terminal, the ducks are drawn with half-block characters (▀ ▄). If the ducks look squashed, set "ambiguous-width characters" to 1 column (narrow) in your terminal settings.
- The ducks only walk in the terminal (CLI). They aren't drawn in the desktop app, VS Code or mobile (the `/duck` command still works).
