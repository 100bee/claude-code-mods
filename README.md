# claude-code-mods — a Claude Code sidebar for context, cost and cache at a glance

> However long the chat gets, see how full the context is and where cost, limits and the prompt cache stand, right next to your terminal. One palette sets the colors for all of it.

**English** | [한국어](README.ko.md)

<img src="docs/hero.png" alt="A Claude Code terminal with a sidebar on the right showing context, breakdown, cache, cost and limits, and the chat on the left wrapped in palette-colored boxes" width="100%">

[Quick install](#quick-install) · [Details](#details) · [FAQ](#faq)

## Quick install

You need Claude Code CLI v2.1.287 or later. Check with `claude --version` in your shell; if it's older, run `claude update` first.

### Install or update (one line for both)

Paste the line for your shell into your shell (terminal). It's the same line for a first install, for updates and for newly released mods:

- refreshes the list
- installs any missing mods (custom-sidebar · chat-theme · season-spinner · clawd-buddy; the legacy ducks and hotchi-gauge are left out)
- updates every installed mod to the latest version

Windows (Command Prompt, cmd):

```bat
claude plugin marketplace add 100bee/claude-code-mods & claude plugin marketplace update claude-code-mods & (for %p in (custom-sidebar chat-theme season-spinner clawd-buddy) do @claude plugin install %p@claude-code-mods) & for /f "tokens=2" %p in ('claude plugin list ^| findstr /c:"@claude-code-mods"') do @claude plugin update %p
```

Windows (PowerShell):

```powershell
claude plugin marketplace add 100bee/claude-code-mods; claude plugin marketplace update claude-code-mods; 'custom-sidebar','chat-theme','season-spinner','clawd-buddy' | % { claude plugin install "$_@claude-code-mods" }; claude plugin list | Select-String -AllMatches '[\w-]+@claude-code-mods' | % { $_.Matches.Value } | Sort-Object -Unique | % { claude plugin update $_ }
```

macOS (Terminal):

```sh
claude plugin marketplace add 100bee/claude-code-mods; claude plugin marketplace update claude-code-mods; for p in custom-sidebar chat-theme season-spinner clawd-buddy; do claude plugin install "$p@claude-code-mods"; done; for p in $(claude plugin list | grep -o '[a-z0-9-]*@claude-code-mods' | sort -u); do claude plugin update "$p"; done
```

**First time?** Start Claude Code.

```
claude
```

The text is in English unless Claude Code's language is Korean ([Language](#language)).

**Updating?** Run `/reload-plugins` in Claude Code (or restart).

To use only the mods you pick (so a mod you removed doesn't come back), see [Installing one by one](#installing-one-by-one) and [Updating one at a time](#updating-one-at-a-time).

---

## Details

- [What is claude-code-mods?](#what-is-claude-code-mods)
- [What's included](#whats-included)
- [The palette structure](#how-it-works-the-palette-structure)
- [Installing one by one](#installing-one-by-one) · [Language](#language)
- [The mods in detail](#the-mods-in-detail)
- [Legacy mods](#legacy-mods)
- [FAQ](#faq)
- [Repository layout](#repository-layout) · [Make your own](#make-your-own-for-developers) · [Contributing](#contributing)

---

## What is claude-code-mods?

Mods for the Claude Code CLI (terminal). At the core are **custom-sidebar**, which shows your session's status, and the **chat-theme palettes**, which set the colors; add as many of the progress indicators as you like. Each mod works right away, no restart needed.

- **Status at a glance**: context usage and breakdown, session cost, 5-hour and 7-day limits, and time left on the prompt cache, all in the sidebar. Past 70% context you get a warning and a `/compact` button
- **Your workflow in one place**: switch between named chats, Git changes and diffs, what Claude did, and the files in your folder
- **One palette for every color**: pick a palette in chat-theme and the sidebar and the other mods follow. A new palette only needs a change in chat-theme
- **No tokens spent**: every mod runs on your own machine
- **English and Korean**: the text follows Claude Code's language setting

Claude Code can change its screen and behavior through plugins. This repository is a **marketplace** that collects such plugins (called **mods** here). Add the marketplace once, and you can install and update its mods by name.

### Why

- In a long chat it's hard to tell how full the context is, or when to `/compact`
- Checking cost, plan limits and when the prompt cache runs out takes a separate look every time
- Moving between projects, it's easy to lose track of which chat was for what
- The screen fills up with text and your questions blend into Claude's answers

### Highlights

| Feature | What it means |
|---|---|
| Status dashboard | Context, cost, limits and cache in one sidebar. Palette colors normally, orange or red only when it matters |
| Palette structure | chat-theme publishes the picked colors, and the other mods follow those colors rather than palette names. Adding a palette needs no change in the other mods |
| Pick and choose | Each mod installs on its own. The sidebar alone is fine |
| Instant | After installing or updating, one `/reload-plugins` is enough, no restart |
| Respects the original | Message content, Markdown and code blocks are left exactly as Claude Code draws them |
| Terminal only | Nothing changes in the desktop app, VS Code or mobile |

---

## What's included

**Core**

| mod | What it does | Command |
|---|---|---|
| [**custom-sidebar**](#custom-sidebar) | A sidebar on the right: context · limits · cost, prompt cache, rooms, Git changes, activity, files, settings | `/side` `/room` |
| [**chat-theme**](#chat-theme) | Sets the palette (the color source) and wraps your messages and Claude's replies in colored boxes | `/theme-chat` |

**Progress indicators (optional)**: they appear only while Claude works and leave when it's done.

| mod | What it does | Command |
|---|---|---|
| [**season-spinner**](#season-spinner) | The working spinner in palette colors, with time and token counts highlighted | `/season-spinner` |
| [**clawd-buddy**](#clawd-buddy) | Clawd acts out what Claude is doing above the prompt, beside the current tool, this turn's tool counts and a little Clawd per subagent. Dresses for the season with the palette (one mod for macOS and Windows) | `/clawd` |

New here? Start with the **two core mods**. The ducks (waddle-duck) and hotchi-gauge are now [legacy](#legacy-mods) and no longer updated.

---

## How it works: the palette structure

chat-theme is the **color source**. When you pick a palette with `/theme-chat`, chat-theme publishes its colors, and the other mods you installed read them and redraw right away. With `/theme-chat auto` it follows the season by date.

| Palette | You | Claude | Prompt lines (`/color`) |
|---|---|---|---|
| `default` | Sky blue | Orange (Claude's color) | `orange` |
| `spring` | Fresh green | Cherry-blossom pink | `pink` |
| `summer` | Sunflower yellow | Ocean blue | `blue` |
| `autumn` | Maple red | Fallen-leaf brown | default |
| `winter` | Snow white | Ice blue | default |
| `mono` | Gray | White | default |

| mod | What follows chat-theme | Without chat-theme |
|---|---|---|
| custom-sidebar | Accent color (tabs, bars, graphs), context and limit gauges (a lighter tint), the ctx bar above the prompt | Claude orange |
| season-spinner | Spinner star · word band · numbers in the parentheses (the palette's signature color) | Current season by date |
| clawd-buddy | Clawd's outfit, body color and weather (spring blossom, summer sunglasses, autumn beret, winter Santa; by style), board text color | The original orange Clawd |

> The lines above and below the prompt are recolored through Claude Code's own `/color`, which only takes named colors, so each palette uses the closest one.

To make a new palette, add it to chat-theme only. See [Make your own](#make-your-own-for-developers).

---

## Installing one by one

Instead of the one-line command in [Quick install](#quick-install), pick the mods you want from inside Claude Code.

**What you need**
- Claude Code CLI v2.1.287 or later. Check with `claude --version` in your shell; if it's older, run `claude update`
- A terminal with 24-bit color (truecolor): Windows Terminal, iTerm2, Ghostty, WezTerm, the VS Code terminal. The built-in macOS Terminal.app may show the colors differently
- Checked on Windows and macOS. Linux hasn't been fully checked, so please open an Issue if something doesn't work

### 1. Add the marketplace (once)

Start Claude Code and paste this at the prompt.

```
/plugin marketplace add 100bee/claude-code-mods
```

### 2. Install mods

Paste the ones you want at the prompt, one at a time. When asked for the install scope, press Enter on **`user`** at the top. They work right away, no restart.

Core (recommended first):

```
/plugin install custom-sidebar@claude-code-mods
```

```
/plugin install chat-theme@claude-code-mods
```

Progress indicators (pick any):

```
/plugin install season-spinner@claude-code-mods
```

```
/plugin install clawd-buddy@claude-code-mods
```

The text is in English unless Claude Code's language is Korean ([Language](#language)).

### 3. Try it

On a wide terminal (about 144 columns or more) the sidebar opens on the right by itself; otherwise open it with `/side`. The **Usage** tab shows context, cache, cost and limits.

Then switch the palette:

```
/theme-chat spring
```

The sidebar accent, the message boxes and any progress indicators you installed all switch to the spring palette. To go back: `/theme-chat default`.

### Updating one at a time

The marketplace list you downloaded doesn't refresh by itself. To update without the one-line command:

**1. Refresh the list**

```
claude plugin marketplace update claude-code-mods
```

**2. Update each mod you use** (change the name for each)

```
claude plugin update custom-sidebar@claude-code-mods
```

**3. In Claude Code, run `/reload-plugins`** (or restart)

To add a newly released mod, refresh the list first (`claude plugin marketplace update claude-code-mods`), then `/plugin install`.

### Language

The mods follow Claude Code's language setting: Korean when it is set to Korean, English when it is empty or anything else.

**With the sidebar**: use its 6th tab, **Settings**.

- **Sidebar language**: only the sidebar's text. Claude's reply language stays as it is (when it's empty, Claude answers in the language you write in)
- **Reply language**: the same as `/config` below. All mods switch, and Claude answers in it from the next chat you start

**Without the sidebar**:

**1. Open the settings at the prompt**

```
/config
```

**2. Pick Language**, type `English` or `한국어`, then Enter

**3. If it doesn't change right away**, run `/reload-plugins` (or restart)

The mods switch right away; Claude's answers switch from the next session you start. To set it in a file, put `"language": "English"` in `~/.claude/settings.json`.

---

## The mods in detail

### custom-sidebar

<img src="docs/custom-sidebar.en.svg" alt="A sidebar docked on the right: current folder, current task, context/cache/limit bars, and the ctx bar above the prompt" width="100%">

On a wide terminal (about 144 columns or more) it docks on the right by itself when a session starts. It has six tabs: Usage · Rooms · Changes · Activity · Files · Settings.

Click a tab to see what it looks like and what it does.

<details>
<summary><b>1. Usage</b>: context · breakdown · cache · cost · limits</summary>

<img src="docs/sidebar-usage.en.svg" alt="Usage tab: context bar, breakdown, growth per turn, prompt cache, session cost, 5-hour and 7-day limits" width="440">

- **Context**: how full it is. Palette color normally, orange from 50%, red from 70% with a `Compact (/compact)` button
- **Breakdown**: how much the system prompt, system tools, memory files and messages each take
- **Growth per turn**: how much each request added to the context
- **Prompt cache**: time left to send the next request cheaply from the cache. The lifetime (60 or 5 minutes) adjusts itself as you go
- **Cost · limits**: this session's cost, and the 5-hour and 7-day limits with time to reset (subscription plans)

</details>

<details>
<summary><b>2. Rooms</b>: switch between named chats</summary>

<img src="docs/sidebar-rooms.en.svg" alt="Rooms tab: rooms in the current folder and rooms in other folders" width="440">

- Type a name and press Enter to save the current chat under it (same as `/room + name`)
- Click `→ name` to switch to that chat; `●` is the current one
- Rooms in other folders are grouped by folder; click one to resume it in a new terminal window there (Windows, macOS, Linux; where no window can be opened, it copies the command to run)
- `Move` moves a chat to another folder, `+` starts a new room

</details>

<details>
<summary><b>3. Changes</b>: Git changes and diffs</summary>

<img src="docs/sidebar-changes.en.svg" alt="Changes tab: branch and changed files, with the diff of the clicked file" width="440">

- The branch and how many commits it is ahead of or behind the remote
- Changed files with lines added and removed for each (`+12 −3`); `●` marks files Claude edited in this session
- `● Only Claude's edits`: show just the files Claude edited (click again for all)
- `Ask for a commit message`: puts "write a commit message for these changes" in the prompt. No tokens are spent until you send it, and nothing is committed for you
- Click a file to see its diff below (or beside it when the sidebar is wide); the last 5 commits are listed at the bottom
- Needs git installed

</details>

<details>
<summary><b>4. Activity</b>: what Claude did</summary>

<img src="docs/sidebar-activity.en.svg" alt="Activity tab: timeline and per-request history" width="440">

- **Timeline**: time bars for when main Claude, subagents (◆) and background shells ($) ran
- **Requests**: for each request you sent, the time taken and the number of tools, files and failures
- Click a request to see its tools; click a command or file to copy it

</details>

<details>
<summary><b>5. Files</b>: open files in the current folder</summary>

<img src="docs/sidebar-files.en.svg" alt="Files tab: folder listing and the $ command box" width="440">

- Click a folder to go in, `▴ ..` to go up. Click a file to open it in the app you picked (VS Code, IntelliJ, Notepad, …)
- Pick the app from the row of buttons at the top. `Open folder` opens the current folder in Explorer (Finder on macOS)
- Short commands in the `$` box at the bottom: `cd` · `ls` · `open` · `touch` · `mkdir` (`help` lists them)
- Irreversible commands like `rm` are never run

</details>

<details>
<summary><b>6. Settings</b>: languages · ctx bar length · palette · chat style · Clawd style · companion mods</summary>

<img src="docs/sidebar-settings.en.svg" alt="Settings tab: reply language, sidebar language, ctx bar length, palette, chat style, companion mods on and off" width="440">

- **Reply language**: `한국어` · `English` · `+ Add language`. Changes `/config` → Language; Claude's answers switch from the next chat you start
- **Sidebar language**: `한국어` · `English`, picked apart from the reply language
- **ctx bar length**: `short` · `medium` · `full width` (same as `/side ctx`)
- **Palette**: with chat-theme, pick a palette with a button (same as `/theme-chat`)
- **Chat style**: with chat-theme, `Box` · `Lines` (same as `/theme-chat box|line`)
- **Clawd style**: with clawd-buddy, `Outfit` · `Tint` · `Full` · `Plain` buttons. On the winter palette, the `Shave` and `Rudolph` easter eggs toggle here too
- **Companion mods**: only installed ones are listed; turn them on and off with a button

</details>

| To… | Do |
|---|---|
| Open · close | `/side`, or the `◧ Sidebar` button above the prompt |
| Switch tabs | `/side <number>` or a tab name such as `/side files`. Inside the sidebar use the number keys; `Esc` returns to the prompt |
| Set the ctx bar length above the prompt | `/side ctx s` (10 cells) · `m` (30, default) · `l` (to the end of the row). Yellow at 50%, red at 70% |
| Save the current chat under a name | `/room + login bug`, or type it in the Rooms tab |
| Jump to a saved chat | `/room login` (the first few letters are enough) |

It replaces the token-weather plugin, so if you were using token-weather, turn it off in `/plugin` › Installed. The Changes tab needs git installed.

More: [custom-sidebar/README.md](custom-sidebar/README.md)

### chat-theme

<img src="docs/chat-theme.en.svg" alt="Your messages in a sky-blue box, Claude's replies in an orange box, and the six palettes" width="100%">

The message content (Markdown, code blocks, tables) is left exactly as Claude Code draws it; only the outside is wrapped. `/theme` already exists in Claude Code, so the command is `/theme-chat`.

| Command | What it does |
|---|---|
| `/theme-chat default` · `spring` · `summer` · `autumn` · `winter` · `mono` | Pick a palette (default `default`) |
| `/theme-chat auto` | Seasonal palette by date |
| `/theme-chat box` · `line` | Rounded box (default) / top and bottom rules only |
| `/theme-chat on` · `off` | Turn on · off |
| `/theme-chat` | Show current settings |

More: [chat-theme/README.md](chat-theme/README.md)

### season-spinner

<img src="docs/season-spinner.en.svg" alt="The working spinner line: a band of color sweeps over the star and the word, with time and tokens colored too; the palettes compared" width="100%">

Redraws the working spinner line (`✻ Enchanting… (14s · ↓ 620 tokens · thought for 3s)`) in the palette's color. A band of color moves left to right across the word; the numbers in the parentheses are bold and the rest is soft. It takes one line, same as the original spinner.

| Command | What it does |
|---|---|
| `/season-spinner on` · `off` | Turn on · off (off brings back the original spinner) |
| `/season-spinner` | Show the current setting and color |

More: [season-spinner/README.md](season-spinner/README.md)

### clawd-buddy

<img src="docs/clawd-buddy.en.svg" alt="Above the prompt, Clawd types at a monitor; beside it the current action, this turn's tool counts and the latest tools, and below them two subagents. Under that, all eight actions" width="100%">

While Claude works, Clawd, the orange character from the welcome screen, acts out what Claude is doing above the prompt: it reads a book for Read, hammers for Edit and types at a monitor for Bash. Beside it are the current tool and its target, this turn's tool counts and the latest tools, and each subagent gets a little Clawd of its own. One mod covers both systems: half blocks on Windows, colored spaces on macOS. A fan mod, not made by Anthropic.

<img src="docs/clawd-buddy-seasons.en.svg" alt="Clawd on each palette: default orange, spring blossom, summer sunglasses and swim ring, autumn beret and scarf, winter Santa hat with a beard and Rudolph nose, mono. Below, the four styles and the two winter easter eggs" width="100%">

Clawd follows the chat-theme palette into a seasonal look. Pick clothes only (Outfit), body color only (Tint), both (Full) or the original orange (Plain); winter has two easter eggs.

| Command | What it does |
|---|---|
| `/clawd blocks` · `spaces` · `auto` | Drawing (default `auto`, by operating system) |
| `/clawd style outfit` · `tint` · `full` · `plain` | Style: Outfit (default) · Tint · Full · Plain |
| `/shave on` · `off` | Winter easter egg: Santa without the beard |
| `/rudolph on` · `off` | Winter easter egg: turn into Rudolph (the same Rudolph in every style) |
| `/clawd on` · `off` | Turn on · off |
| `/clawd` | Show current settings |

With the legacy ducks also on, Clawd shows a line asking you to keep one.

More: [clawd-buddy/README.md](clawd-buddy/README.md)

---

## Legacy mods

These are no longer updated. They keep working if you already use them, but they are not part of the [Quick install](#quick-install) line. Instead of the ducks, we recommend [clawd-buddy](#clawd-buddy).

### waddle-duck (ducks)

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

Install only the one for your operating system.

macOS:

```
/plugin install waddle-duck@claude-code-mods
```

Windows:

```
/plugin install waddle-duck-windows@claude-code-mods
```

On Windows with the macOS `waddle-duck` installed earlier, remove it from your shell, install the Windows one and pick your `/duck` settings again.

```sh
claude plugin uninstall waddle-duck@claude-code-mods
```

```sh
claude plugin install waddle-duck-windows@claude-code-mods
```

### hotchi-gauge

<img src="docs/hotchi-gauge.en.svg" alt="A 40% gauge in the status line under a to-do list, and the gauge colors while filling and when done for each season" width="100%">

Since Claude Code v2.1.233 (August 2026), the tools Claude uses to keep a to-do list are off by default on the newest models. So with default settings this gauge never shows; it works only if you turn the to-do tools on with the environment variable `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`.

While Claude works through a to-do list, the status line shows how much is done. Each cell fills in 8 steps so it rises smoothly; when everything is done, `✓ Done` stays until your next request. Nothing is drawn when there is no to-do list.

| Command | What it does |
|---|---|
| `/hotchi on` · `off` | Turn on · off |
| `/hotchi` | Show current settings |

More: [hotchi-gauge/README.md](hotchi-gauge/README.md)

Install:

```
/plugin install hotchi-gauge@claude-code-mods
```

---

## FAQ

**Q. Does it use tokens?**
No. Usage, rooms, Git and the file list are all read on your machine. Only the sidebar's `Compact (/compact)` button sends a request to Claude.

**Q. Can I install just one?**
Yes. Every mod works on its own. Without chat-theme, each uses its own default colors (Claude orange for the sidebar, the current season by date for the spinner).

**Q. Nothing shows in the desktop app or VS Code.**
All mods are for the Claude Code **CLI (terminal) only**. Everywhere else the original screen is left alone.

**Q. I installed it but nothing changed.**
Run `/reload-plugins` in Claude Code, or restart it. Check that `claude --version` is v2.1.287 or later.

**Q. I get `Marketplace 'claude-code-mods' not found`.**
The marketplace isn't added yet. Run `/plugin marketplace add 100bee/claude-code-mods` from [step 1](#1-add-the-marketplace-once) first.

**Q. Installing a new mod says `not found`.**
Your downloaded list is older than the mod. Run `claude plugin marketplace update claude-code-mods` in your shell, then install again.

**Q. The colors look wrong.**
Check that your terminal supports 24-bit color (truecolor). The built-in macOS Terminal.app doesn't; iTerm2, Ghostty, WezTerm and the VS Code terminal do.

**Q. The text is in Korean (or English).**
It follows `/config` → Language in Claude Code: Korean when it is set to Korean, English when it is empty or anything else. See [Language](#language) to change it.

**Q. I pressed Refresh in the sidebar and the numbers didn't change.**
Context, cost and limit figures only change when Claude gets a response. Pressed while Claude is idle, they're the same, so you get a "Usage unchanged" notice. The sidebar refreshes by itself after every reply.

**Q. How do I turn one off or remove it?**
Toggle it in `/plugin` → **Installed**, or use the shell. Mods with a command can also be turned off from inside, like `/theme-chat off`.

Turn off for now (enable to turn back on):

```sh
claude plugin disable chat-theme@claude-code-mods
```

Remove:

```sh
claude plugin uninstall chat-theme@claude-code-mods
```

---

## Repository layout

```
claude-code-mods/
├── .claude-plugin/marketplace.json   # the marketplace list (mod names and folders)
├── .github/ISSUE_TEMPLATE/           # issue forms (bug · translation · idea)
├── chat-theme/                       # one mod = one folder
│   ├── .claude-plugin/plugin.json    #   name · version · description
│   ├── hooks/register.tsx            #   the mod's code (named in hooks.json)
│   ├── types/index.d.ts              #   the shape of values shared with other mods
│   └── README.md · README.ko.md      #   docs (English · Korean)
├── custom-sidebar/
│   └── hooks/                        # settings.ts · i18n.ts (text) · files.ts · rooms.ts · register.tsx
├── season-spinner/  clawd-buddy/
├── waddle-duck/  waddle-duck-windows/  hotchi-gauge/  # legacy (no longer updated)
├── docs/                             # README images
└── LICENSE                           # MIT
```

---

## Make your own (for developers)

This repository is a marketplace, so a new mod is one folder plus one line in the list.

1. A `<mod name>/` folder with `.claude-plugin/plugin.json`, `hooks/hooks.json`, `hooks/register.tsx`
2. Add `{ "name": "<mod name>", "source": "./<mod name>" }` to `plugins` in [`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json)
3. Check: `claude plugin validate .` and `claude plugin test <mod name>`
4. Commit and push → anyone can `/plugin install <mod name>@claude-code-mods`

If you change an existing mod, bump `version` in its `plugin.json`. People who installed it get it with `claude plugin update`.

When the sidebar's screens change, `python docs/tools/sidebar-shots/make.py` regenerates the tab images in the README (`docs/sidebar-*.svg`): it draws the real sidebar in a test and turns that into images.

**Adding a palette:** add it to `PALETTES` and `PROMPT_COLOR` in `chat-theme/hooks/register.tsx`, and that's it. chat-theme publishes the picked palette's colors (you · Claude · signature, see [`chat-theme/types/index.d.ts`](chat-theme/types/index.d.ts)), and the sidebar and spinner follow those colors rather than palette names, so they need no change. Only Clawd's outfits (and the legacy ducks') are drawn per palette; on a new palette they go without one. Clawd's body color (Tint · Full) and text color still follow a new palette.

**A new mod that follows chat-theme:** read `$.state.get({ plugin: 'chat-theme', key: 'colors' })` and use the `claude` · `user` · `signature` colors instead of the palette name. To work without chat-theme, fall back to your own colors when the read fails or is empty.

---

## Contributing

All kinds of help are welcome, big or small. Just open an [issue](https://github.com/100bee/claude-code-mods/issues/new/choose) for anything; no coding needed. New issues offer **bug report · translation · idea** forms with the fields laid out for you.

| What | What to put in the issue |
|---|---|
| Translations | The language and your translation. A part of a README or a few lines from a mod is fine |
| Bug reports | What you did and what happened, your OS · terminal · `claude --version`, and a screenshot if you can |
| Code advice · reviews | Which part of which file, and what you'd change |
| Ideas | New palette colors, new mods, features you'd like |
| Typos · unclear wording | Which sentence in which document |

**You get credited.** When I put in a translation or code you sent through an issue, the commit lists you as a co-author (`Co-authored-by`), so it shows in the repository's history and on your GitHub profile.

**Fix it yourself (no git needed):** open the file on GitHub, click the pencil (Edit) button, make your change and click **Propose changes**; GitHub opens a pull request for you. For a README translation, create a new file `README.<lang>.md` (e.g. `README.ja.md`) from a copy of `README.md`. When changing code, please make sure `claude plugin validate .` and `claude plugin test <mod name>` pass.

Translations and code you send are published under the same MIT license as this repository.

---

## License

[MIT](LICENSE). Anyone may use, change and redistribute it freely, including for work or for sale. Just keep the copyright notice and license text with it. It comes with no warranty.
