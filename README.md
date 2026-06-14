# AI File Tracker

Automatically switches the active editor to whichever file is being modified and scrolls to the exact line — designed for use with AI coding assistants (Kiro, Copilot, Cursor, etc.).

## What it does

When an AI (or anyone) edits a file, this extension:
1. **Switches** the active editor tab to that file
2. **Scrolls** to the modified line automatically
3. **Highlights** the changed line with a yellow flash for 2 seconds
4. Shows a **status bar indicator** so you always know if tracking is active

## Usage

Just install the extension — tracking starts automatically on startup.

- **Status bar**: Click `$(eye) AI Tracker: ON` at the bottom right to toggle on/off
- **Command Palette**: Run `AI File Tracker: Toggle Auto-Track`

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `aiFileTracker.enabled` | `true` | Enable/disable tracking |
| `aiFileTracker.debounceDelay` | `300` | Delay (ms) before switching, to avoid rapid flickering |
| `aiFileTracker.highlightLine` | `true` | Flash-highlight the modified line |
| `aiFileTracker.scrollBehavior` | `center` | `center` or `top` — where to position the line on screen |

## Tips

- Set `debounceDelay` to `0` for instant switching, or higher (e.g. `500`) if you find it too jumpy
- Disable temporarily when you need to read/review a file while AI is editing elsewhere
- Works great with Kiro, GitHub Copilot, Cursor, and any AI that edits files directly
