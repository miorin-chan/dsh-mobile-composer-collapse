# Collapse composer

[简体中文](README.zh.md)

Collapse the message field in an active conversation into a compact one-line capsule preview of the native input card.
Tap the preview to expand the field again; tap the transparent mask behind it to collapse it.
Both directions animate, and the draft, attachments, and editor stay intact while collapsed.
The bottom status strip (usage and context readings) is not part of the message field and stays visible.

Enabling the plugin is the only condition.
It does not check whether the device is a phone, tablet, or touch screen.
The blank new-session home keeps its native centered composer.

Requires DeepSeek Harness 0.3.0-rc.4 or newer.

Run `pnpm install` in the source checkout to build it.
In **Plugins** > **Add plugin**, choose this directory or use `install_bundle` for it.
The bundle appears as **Collapse composer**.
Disable it in **Plugins** to restore the native composer.

## Use

1. Open a conversation that already has a message.
2. The composer starts as a single-line input preview showing only the placeholder.
   Tap it to expand the composer, show the mask, and focus the message editor.
3. Tap the mask, or the empty composer margin, to collapse it again.
   Press `Escape` while editing to collapse from the keyboard.

The preview keeps the native input card's width, alignment, surface, shadow, and placeholder text,
compressed into a 40px capsule with a 14px single-line placeholder and an upward chevron cue for expanding.
It omits the toolbar row of buttons.
When the soft keyboard opens, the transcript viewport and composer move up together above it,
so the composer stays visible without covering the last message.
The mask sits below the composer's stacking level, covers the viewport, and is invisible.
Wheel and touch scrolling still work while the composer is expanded; clicking messages, navigation,
or other controls behind the mask collapses the composer instead of activating them.
Controls inside the composer and the bottom status strip keep working.
The status strip stays visible while the composer is collapsed; clicking its controls keeps their native behavior,
while clicking its empty space collapses the composer.
Collapsed controls leave the tab order, the preview and status strip remain reachable,
and the last message clears the collapsed preview.

The composer only applies to the active main conversation.
The blank new-session home and embedded side conversations keep their native composer.

[Project documentation](docs/README.md)
