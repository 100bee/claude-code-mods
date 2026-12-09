**English** | [한국어](README.ko.md)

# custom-sidebar

A sidebar mod that docks on the right of Claude Code. Context usage (a token-weather replacement), plan limits and cost, switching between named chat rooms, Git changes and diffs, what Claude did, and the files in your folder, all in one place.

<img src="../docs/custom-sidebar.en.svg" alt="A sidebar docked on the right: current folder, current task, context/cache/limit bars, and the ctx bar above the prompt" width="100%">

CLI (terminal) only. Nothing is drawn in the desktop app or VS Code.

UI text is in Korean or English. Pick the sidebar's language in the 6th tab, Settings; until you do, it follows Claude Code's language setting (`/config` → Language): Korean when it is Korean, English otherwise.

## Install

At the Claude Code prompt in your terminal:

```
/plugin marketplace add 100bee/claude-code-mods
```

```
/plugin install custom-sidebar@claude-code-mods
```

The first one (adding the marketplace) is needed only once per computer. If you've already added it, just run the second.

Press Enter on the `user` install scope. It works right away, no restart needed. Requires Claude Code v2.1.287 or later. The Changes tab needs git installed.

If you already use another mod, run `claude plugin marketplace update claude-code-mods` in your shell first. To update, run `claude plugin update custom-sidebar@claude-code-mods`, then `/reload-plugins` ([details](../README.md#updating-if-you-already-use-them)).

It merges what token-weather did, so if you were using token-weather, turn it off in `/plugin` › Installed.

## Open and close

- On a wide terminal (about 144 columns or more) it docks on the right by itself when a session starts
- `/side`: open/close
- The `◧ Sidebar` button above the prompt: open/close. Next to it is a context bar `ctx ▕█░░░░░░░░░…░░░░▏ 6%`.
  - Pick its length with `/side ctx s` (10 cells) · `m` (30, default) · `l` (to the end of the row); the choice is remembered.
  - On a narrow row it gets shorter, so it shrinks when the sidebar is docked beside it.
  - It uses a lighter tint of the chat-theme palette color normally, yellow from 50%, red from 70%
- `/side <number>` (or a tab name): opens that tab and moves focus into the sidebar. Inside, the number keys switch tabs and `Esc` returns to the prompt

## Top: current folder

The top line shows the folder Claude Code is open in, context usage (`ctx 42%`, visible on every tab) and a `Copy path` button; a dim line below shows the working path. The home folder is shortened to `~` (`C:\Users\me\.claude\skills` → `~/.claude/skills`), and if it's still long the start is cut so the end stays visible. `Copy path` copies the full, unshortened path.

## What's happening (under the header)

Shown at the top whichever tab you're on. Empty lines are skipped.

- `⚠ Needs approval: Bash` / `⚠ Answer the question`: when Claude is waiting on you (bold orange). It can stay until the approved command finishes. Where an organization's security settings block classic hooks, only the approval line is missing
- `Ask`: the last request you sent, on one line
- `Now`: what Claude is doing and for how long (`▸ Bash: run tests  12s`, `Thinking`), then `Idle` when done
- `Todo`: progress of Claude's to-do list (`■■□ 2/3 · fixing tests`)

## Prompt cache

After Claude replies, the conversation is kept on the server for a while (cached). Send your next message within that time and it's read straight from the cache, which is faster and uses less; send it later and the whole conversation is read again, which uses a bit more.

`cache 42m` in the top line is the time left. Under 1 minute it turns orange; after that it shows a dim `cache expired`. The Usage tab shows it as a bar too.

Claude Code doesn't report the cache lifetime, so it starts from `CACHE_TTL_MIN` (60 minutes by default) in `hooks/settings.ts`. It then adjusts itself between 60 and 5 minutes by checking whether a request sent after a break of more than 5 minutes hit the cache.

## Colors

- Each section title has a dim rule running to the edge
- The current tab is accent color + bold + underlined; the other tabs are dim
- The accent color **follows the chat-theme palette**. It is used for the current tab, the folder icon, the breakdown bars, the per-turn graph and the `●` on files Claude edited.
  - Switch with something like `/theme-chat winter` and the sidebar changes right away.
  - With chat-theme off it uses Claude orange
- The context and limit gauges and the `ctx 42%` text use a lighter tint of the accent color normally (35% toward white, `GAUGE_LIGHTEN`), so they stand apart from the cache bar and graphs. They turn orange or red only when it matters
- Green and red are otherwise only used for status (Git file status, ✓ ✗ on the Activity tab). Section titles are bold, no color

## When it's wide

Widen the sidebar and the layout follows.

- Bar graphs and rules stretch to the width (bars max out at 60 cells, since longer is hard to read)
- At 90 columns or more it switches to two columns:
  - Usage tab: left (context, breakdown) | right (per-turn growth, cost, limits).
  - Changes tab: click a file to get file list | diff side by side.
  - The file list grows from 30 to 60 entries
- Change the threshold with `WIDE_AT` in `hooks/settings.ts`

## Tabs

1. **Usage**
   - The context gauge, breakdown by category, a per-turn growth graph, session cost, and the 5-hour and 7-day limits with reset times.
   - Context is the palette color (lighter) under 50%, orange from 50%, red from 70% (with a warning and a `Compact (/compact)` button).
   - Limit gauges turn orange at 80% and red at 90%
2. **Rooms**: chats you saved under a name; click to switch (see below)
3. **Changes**: the branch with ahead/behind counts, the list of changed files with lines added and removed (● marks files Claude edited in this session), the diff of a clicked file, and the last 5 commits
   - `● Only Claude's edits`: show just the files Claude edited
   - `Ask for a commit message`: puts a commit message request in the prompt (no tokens until you send it; nothing is committed for you)
4. **Activity**: what Claude did in this conversation.
   - Timeline: one lane each for main Claude, subagents (◆) and background shells ($). A time bar shows when each ran: strong color running, dim done, red failed. The range picks itself from 5, 10, 15, 30 or 60 minutes
   - Requests: one line per request you sent (`✓ run the tests` / `2m · tools 14 · files 3 · failed 1`).
     - Click one to expand the tools used during it (up to 15). Click a command or file to copy it.
     - The latest 5 are shown, `Show more` goes up to 30
   - The history lives only in this session (cleared on restart), and is also cleared when `/clear` or `/resume` switches the conversation
5. **Files**: the files in the current folder (see below)
6. **Settings**: reply language, sidebar language, ctx bar length, palette, chat style, turning companion mods on and off (see below)

**Keyboard**
- Type `/side <number>` (or a tab name such as `/side rooms`) at the prompt to open that tab and move into the sidebar.
- Inside (terminal):
  - Number keys switch tabs.
  - `Tab`/`Shift+Tab` move, `Enter` selects, `↑↓` scroll, `Esc` returns to the prompt.
  - On the Files tab, `u` goes up a folder.
- `/side` alone opens/closes it.

Tab names work in either language: `/side files` and `/side 파일` both open the Files tab.

## Files

The files in the current folder. Click a file to open it.

- Click `▸ folder/` to go in and `▴ ..` (key `u`) to go up. Folders first, then files (size on the right)
- A `$` box fixed at the bottom of the sidebar (below the rule) takes short commands (`help` lists them).
  - On a long list, the wheel or `↑↓` scrolls only the list; the `$` box stays put.
  - When the sidebar shows small above the prompt, it sits at the end of the list instead.
  - `cd folder`: go there.
    - Relative paths (`src`, `..`, `cd..`), full paths (`C:\work`, `/home/me/work`), home (`~/projects`) and quoted paths all work.
    - `cd` alone goes to the working folder, `cd -` to the previous one
  - `ls` (or `dir`): reload the list.
    - `ls folder` goes to that folder.
    - With `*`/`?`, as in `ls *.java`, only matching names are shown (case-insensitive; plain `ls` clears it).
    - Options like `-la` are ignored
  - `pwd`: copy the current folder path
  - `open file`: open with the chosen app. `open` / `open folder` opens the folder in Explorer, Finder or your file manager
  - `touch file`: create an empty file, `mkdir folder`: create a folder (left alone if it already exists)
  - Irreversible commands like `rm`, and anything else, are not run
- Pick the app files open with from the `Open with` row of buttons at the top (remembered). `Open folder` opens the current folder in Explorer, Finder or your file manager
  - `VS Code` (default): via the `code` command. If it's missing, opens in Notepad and tells you
  - `IntelliJ`: the `idea64`/`idea` command.
    - Failing that, it looks in the JetBrains, Toolbox and `Program Files (Portable)` install folders.
    - If none is found, it opens in Notepad and tells you (macOS: `open -a "IntelliJ IDEA"`)
  - `Notepad` (TextEdit on macOS)
  - `Ask every time`: Windows' "Open with" dialog lets you pick each time (Windows only; not shown on macOS or Linux)
  - `Default app`: whatever app is associated with the extension (e.g. .html → Chrome)
  - `+ Add program…`: enter an executable path or command name (or an app name on macOS) to add it to the list.
    - It checks that it exists first and names it after the executable.
    - With it selected, use `− Remove … from the list`
  - Programs chosen in `Ask every time` can't be added automatically: Windows' "Open with" dialog doesn't say what was picked
- Long names are cut with `…` to fit on one line. Up to 80 entries are shown
- The list is re-read every time you open the tab (there's also a `Refresh` button)

## Rooms

Save the current chat under a name, then jump straight back to it with a button or a command. Saving also renames the chat next to the prompt and in the `/resume` list, and switching to a room shows that room's name.

- Type a name in sidebar tab 2 and press Enter: save the current chat
- Click `→ name` in the list: switch to that chat (`●` is the current chat)
- `/room`: list rooms
- `/room <name>`: switch (the first few letters are enough)
- `/room + <name>`: save the current chat

**Rooms in other folders**
- They are grouped by folder under "Other folders". Click `▸ folder (count)` to expand.
- Click `↗ name` to open a new terminal window in that folder that resumes the chat (Windows: Windows Terminal, or a PowerShell window if it's missing · macOS: Terminal.app · Linux: the first one found of the default terminal (x-terminal-emulator), gnome-terminal, konsole, xfce4-terminal, kitty, alacritty, wezterm, ghostty, xterm. Linux hasn't been fully checked on a real desktop, so if no window opens, please open an Issue).
  - A running Claude Code can't change its working folder, which is why it opens a new window.
  - Where no window can be opened (for example Linux over SSH, with no display), it copies a `cd ... && claude --resume ...` command for you to paste into a new terminal.
- `/room <name>` also finds rooms in other folders.

Rooms in the same folder switch right in this window. It won't switch while Claude is working, so click again when it's done.

**New room**
- Click `+` next to a folder name and type a name.
- For the current folder, it starts a new chat in this window and saves it under that name. This is the same as `/clear`; the old chat stays in `/resume`.
- For another folder, it picks a chat ID up front, saves it, and opens `claude --session-id <ID>` in a new terminal window in that folder. Where no window can be opened, it copies that command for you to paste into a new terminal.

**Move to another folder**
- Click `Move` next to a room to open a folder picker. Click the current folder or another room's folder, or paste a folder path into the `Path` box.
- It copies the transcript (under `~/.claude/projects/`) to that folder's side, so you can continue there and it appears in that folder's `/resume` list. The transcript in the original folder is kept.
- The chat that's open now can't be moved. If it's open in another window, close it there first.

## Settings tab

- **Reply language**: `한국어` · `English` · `+ Add language`. Changes `/config` → Language in Claude Code. Claude's answers switch from the next chat you start
  - Type a language such as `Français` in `+ Add language` to get a button for it and switch to it (up to 8 are kept). Remove one with `× Remove` while it is picked
  - A language you typed in `/config` yourself shows up as a button too
- **Sidebar language**: `한국어` · `English`. Picked apart from the reply language and kept for the next session. Until you pick one, it follows the reply language
- **ctx bar length**: `short` · `medium` · `full width`, for the ctx bar above the prompt. Same as `/side ctx s|m|l`
- **Palette**: shown only with chat-theme. A button does what `/theme-chat <palette>` does, and the current palette is highlighted. The list comes from chat-theme, so new palettes show up by themselves
- **Chat style**: shown with chat-theme 0.7.0 or later. `Box` · `Lines` do what `/theme-chat box|line` does, and the current one is highlighted
- **Companion mods**: only the ones installed among chat-theme · season-spinner · hotchi-gauge · the ducks. The buttons run each mod's `on` · `off` command. When it's on you see only `Turn off`, when it's off only `Turn on` (both for older versions that don't publish their state)
  - Off only stops drawing. To disable or remove a mod, use `/plugin`

## Settings

All settings are in one file, `hooks/settings.ts` (commented in English and Korean):
- `WARN_AT`, `DANGER_AT`: context orange/red thresholds (%); `ORANGE` etc.: colors
- `LIMIT_WARN_AT`, `LIMIT_DANGER_AT`: limit gauge thresholds (%)
- `GAUGE_LIGHTEN`: how much lighter than the accent the gauges are (0–1)
- `CACHE_TTL_MIN`, `WIDE_AT`: see above

Saving reloads it right away.

The code is split by job: `settings.ts` settings · `i18n.ts` UI text (Korean and English) · `common.tsx` helpers, colors, usage · `files.ts` Files tab · `rooms.ts` Rooms · `register.tsx` hooks and drawing.

## Tokens

Usage, rooms, Git and files all run on your own machine and use no tokens. Only the `Compact (/compact)` button sends a request to Claude.
