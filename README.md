<div align="center">

# claude-code-mods

**Mods that reshape Claude Code to fit your hands**

Sidebar · chat theme · seasonal spinner · progress gauge · a duck family that walks while Claude works

**English** | [한국어](README.ko.md)

[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-D97757?style=flat-square&logo=anthropic&logoColor=white)](#install)
[![mods](https://img.shields.io/badge/mods-6-2563EB?style=flat-square)](#at-a-glance)
[![GitHub stars](https://img.shields.io/github/stars/100bee/claude-code-mods?style=flat-square&color=111827)](https://github.com/100bee/claude-code-mods/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/100bee/claude-code-mods?style=flat-square&color=111827)](https://github.com/100bee/claude-code-mods/commits/main)

</div>

## At a glance

| mod | What it does | Command | Follows chat-theme |
|---|---|---|:---:|
| [**chat-theme**](#chat-theme) | Wraps your messages and Claude's replies in colored boxes, like a chat app | `/theme-chat` | source |
| [**custom-sidebar**](#custom-sidebar) | A right-hand sidebar: context, limits and cost, cache, chat rooms, Git changes, activity, files | `/side` `/room` | ✓ |
| [**season-spinner**](#season-spinner) | A band of seasonal color sweeps across the "working…" spinner | `/season-spinner` | ✓ |
| [**hotchi-gauge**](#hotchi-gauge) | Shows to-do progress as a seasonal gauge in the status line | `/hotchi` | ✓ |
| [**waddle-duck**](#waddle-duck) | A pixel duck family waddles above the prompt while Claude works (separate macOS and Windows builds) | `/duck` | ✓ |

All mods are **Claude Code CLI (terminal) only**. In the desktop app, VS Code and mobile they draw nothing and leave the screen as it is.

**Language:** the mods' text (command replies, buttons, labels) follows Claude Code's language setting (`/config` → Language): Korean when it is set to Korean, English otherwise.

## Install

You need Claude Code **CLI v2.1.287 or later**. Pick your case:

| I'm… | Go to |
|---|---|
| installing for the first time | [First-time install](#first-time-install) |
| already using some mods (update · add a new mod) | [Already using mods](#already-using-mods) |

### First-time install

Paste only the ones you want into the **Claude Code prompt**:

```
/plugin install chat-theme --marketplace 100bee/claude-code-mods
/plugin install custom-sidebar --marketplace 100bee/claude-code-mods
/plugin install season-spinner --marketplace 100bee/claude-code-mods
/plugin install hotchi-gauge --marketplace 100bee/claude-code-mods
```

For the duck, install **only one**, matching your OS:

```
/plugin install waddle-duck --marketplace 100bee/claude-code-mods          # macOS
/plugin install waddle-duck-windows --marketplace 100bee/claude-code-mods  # Windows
```

1. The first time, answer `y` to `Add marketplace?`
2. For the install scope, press Enter on `user` at the top (enabled in every project)
3. Done when you see `Installed … Plugin is now active.` It works right away, no restart needed

<details>
<summary>Install from the shell</summary>

You can also install straight from a shell without opening Claude Code:

```sh
claude plugin install chat-theme --marketplace 100bee/claude-code-mods
```

</details>

### Already using mods

Your local copy of the mod list does not refresh by itself. Whatever you want to do, **start with step 1**.

**1. Refresh the mod list** (in a shell)

```sh
claude plugin marketplace update claude-code-mods
```

**2-A. Update mods you already have** (in a shell, only the ones you installed)

```sh
claude plugin update chat-theme@claude-code-mods
claude plugin update custom-sidebar@claude-code-mods
```

**2-B. Add a newly released mod** (in the Claude Code prompt)

```
/plugin install season-spinner --marketplace 100bee/claude-code-mods
```

**3. Apply:** run `/reload-plugins` in Claude Code, or restart it.

<details>
<summary>Update every installed mod at once</summary>

macOS (Terminal):

```sh
claude plugin marketplace update claude-code-mods
for m in chat-theme custom-sidebar season-spinner hotchi-gauge waddle-duck; do claude plugin update "$m@claude-code-mods"; done
```

Windows (PowerShell):

```powershell
claude plugin marketplace update claude-code-mods
"chat-theme","custom-sidebar","season-spinner","hotchi-gauge","waddle-duck-windows" | % { claude plugin update "$_@claude-code-mods" }
```

Remove the mods you haven't installed from the list.

</details>

## One chat-theme recolors everything

chat-theme is the **color source** for the other mods. Pick a palette such as `/theme-chat spring` and every mod you installed alongside it switches to those colors immediately. With `/theme-chat auto` it changes by itself when the season changes.

| mod | What follows chat-theme | Without chat-theme, or on `default` |
|---|---|---|
| custom-sidebar | Accent color (tabs, bars, graphs), context and limit gauges (a lighter tint of it), the ctx bar above the prompt | Claude orange |
| season-spinner | Spinner star · word band · numbers in the parentheses | Claude orange on `default`; current season by date without chat-theme |
| hotchi-gauge | Gauge colors (Claude's color while filling, yours when done) | Current season by date |
| waddle-duck | The ducks' outfits, ground and weather (spring blossoms, summer swim ring, autumn scarf, winter beanie) | No outfit + grass |

| Palette | You | Claude | Prompt rules (`/color`) |
|---|---|---|---|
| `default` | Sky blue | Orange (Claude's color) | `orange` |
| `spring` | Fresh green | Cherry-blossom pink | `pink` |
| `summer` | Sunflower yellow | Ocean blue | `blue` |
| `autumn` | Maple red | Fallen-leaf brown | default |
| `winter` | Snow white | Ice blue | default |
| `mono` | Gray | White | default |

The lines above and below the prompt are recolored through Claude Code's own `/color` command, which only takes named colors, so each palette uses the closest one.

Every mod also works on its own without chat-theme; it just uses the colors in the right-hand column above.

---

## The mods

### chat-theme

<img src="docs/chat-theme.en.svg" alt="Your messages in a sky-blue box, Claude's replies in an orange box, and the five palettes" width="100%">

The message content (Markdown, code blocks, tables) is left exactly as Claude Code draws it; only the outside is wrapped. `/theme` already exists in Claude Code, so the command is `/theme-chat`.

| Command | What it does |
|---|---|
| `/theme-chat default` · `spring` · `summer` · `autumn` · `winter` · `mono` | Pick a palette (default `default`) |
| `/theme-chat auto` | Seasonal palette by date |
| `/theme-chat box` · `line` | Rounded box (default) / top and bottom rules only |
| `/theme-chat on` · `off` | Turn on · off |
| `/theme-chat` | Show current settings |

More: [chat-theme/README.md](chat-theme/README.md)

### custom-sidebar

<img src="docs/custom-sidebar.en.svg" alt="A sidebar docked on the right: current folder, current task, context/cache/limit bars, and the ctx bar above the prompt" width="100%">

On a wide terminal (about 144 columns or more) it docks on the right by itself when a session starts. It has five tabs: Usage · Rooms · Changes · Activity · Files.

| To… | Do |
|---|---|
| Open · close | `/side`, or the `◧ Sidebar` button above the prompt |
| Switch tabs | `/side <number>` or a tab name such as `/side files`. Inside the sidebar use the number keys; `Esc` returns to the prompt |
| Set the ctx bar length above the prompt | `/side ctx s` (10 cells) · `m` (30, default) · `l` (to the end of the row). Yellow at 50%, red at 70% |
| Save the current chat under a name | `/room + login bug`, or type it in the Rooms tab |
| Jump to a saved chat | `/room login` (the first few letters are enough) |

It replaces the token-weather plugin, so if you were using token-weather, turn it off in `/plugin` › Installed. The Git tab needs git installed.

More: [custom-sidebar/README.md](custom-sidebar/README.md)

### season-spinner

<img src="docs/season-spinner.en.svg" alt="The working spinner line: a band of seasonal color sweeps over the star and the word, with time and tokens in seasonal colors too; spring, summer, autumn and winter compared" width="100%">

Redraws the working spinner line (`✻ Enchanting… (14s · ↓ 620 tokens · thought for 3s)`) in seasonal colors. A band of seasonal color moves left to right across the word; the numbers in the parentheses are bold and the rest is soft. It takes one line, same as the original spinner.

| Command | What it does |
|---|---|
| `/season-spinner on` · `off` | Turn on · off (off brings back the original spinner) |
| `/season-spinner` | Show the current setting and season |

More: [season-spinner/README.md](season-spinner/README.md)

### hotchi-gauge

<img src="docs/hotchi-gauge.en.svg" alt="A 40% autumn-colored gauge in the status line under a to-do list, and the gauge colors while filling and when done for each season" width="100%">

While Claude works through a to-do list, the status line shows how much is done. Each cell fills in 8 steps so it rises smoothly; when everything is done, `✓ Done` stays until your next request. Nothing is drawn when there is no to-do list.

| Command | What it does |
|---|---|
| `/hotchi on` · `off` | Turn on · off |
| `/hotchi` | Show current settings |

More: [hotchi-gauge/README.md](hotchi-gauge/README.md)

### waddle-duck

<img src="docs/waddle-duck.en.svg" alt="The duck family in each season: cherry blossoms and drifting petals in spring, sunglasses and a striped swim ring on waves in summer, a beret and scarf on a path of leaves in autumn, a beanie and scarf in falling snow in winter" width="100%">

From the moment you send a prompt until the reply is done, a mother duck and her ducklings waddle across above the prompt, with the elapsed time underneath. They leave when the work is done.

| | macOS: `waddle-duck` | Windows: `waddle-duck-windows` |
|---|---|---|
| Drawn with | Two colored spaces per pixel | Half blocks (▀ ▄), 2 pixels per row |
| Size `m` · `l` (+ ground) | 12 · 16 rows (+2) | 6 · 8 rows (+1) |

| Command | What it does |
|---|---|
| `/duck m` · `l` | Duck size (default `m`) |
| `/duck 0` – `/duck 3` | Number of ducklings (default 3) |
| `/duck on` · `off` | Turn on · off |
| `/duck` | Show current settings |

More: [waddle-duck/README.md](waddle-duck/README.md) · [waddle-duck-windows/README.md](waddle-duck-windows/README.md)

---

## Turn off · remove

```sh
claude plugin disable chat-theme@claude-code-mods    # turn off for now (enable turns it back on)
claude plugin uninstall chat-theme@claude-code-mods  # remove
```

Inside Claude Code you can also toggle them in `/plugin` → **Installed**. Mods with a command can also be turned off from inside, like `/theme-chat off`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Marketplace 'claude-code-mods' not found` | The marketplace isn't added yet. Run `claude plugin marketplace add 100bee/claude-code-mods`, then try again |
| `not found` when installing a new mod | Your mod list is old and doesn't have the new mod. Run `claude plugin marketplace update claude-code-mods` in a shell, then try again |
| Nothing shows in the desktop app or VS Code | All mods are CLI (terminal) only |
| Installed but nothing shows | Run `/reload-plugins` in Claude Code or restart it. Check that you're on v2.1.287 or later |
| Colors look off | Check that your terminal supports 24-bit color (truecolor). macOS's built-in Terminal.app doesn't; iTerm2, Ghostty, WezTerm and VS Code's terminal do |
| Text is in Korean (or English) | It follows `/config` → Language in Claude Code |
| Installed `waddle-duck` on Windows earlier | `waddle-duck` is the macOS build. Switch as below and pick your `/duck` settings again |

```sh
claude plugin uninstall waddle-duck@claude-code-mods
claude plugin install waddle-duck-windows --marketplace 100bee/claude-code-mods
```

## Adding a new mod (for developers)

This repo is a marketplace, so a new mod is one folder plus one line in the list.

1. A `<mod name>/` folder with `.claude-plugin/plugin.json`, `hooks/hooks.json`, `hooks/register.tsx`
2. Add `{ "name": "<mod name>", "source": "./<mod name>" }` to `plugins` in [`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json)
3. Check: `claude plugin validate .` and `claude plugin test <mod name>`
4. Commit and push → anyone can `/plugin install <mod name> --marketplace 100bee/claude-code-mods`

If you change an existing mod, bump `version` in its `plugin.json`. People who installed it get it with `claude plugin update`.
