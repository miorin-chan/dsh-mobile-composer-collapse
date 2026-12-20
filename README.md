# Collapse composer

[简体中文](README.zh.md)

Collapse the message field in an active conversation into the lower-left round button.
Tap the button to expand the field again; tap the transparent mask behind it to collapse it.
Both directions animate, and the draft, attachments, and editor stay intact while collapsed.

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
2. The composer starts as the lower-left circular button.
   Tap it to expand the composer and show the mask.
3. Tap the mask, or the empty composer margin, to collapse it again.

The button matches the native 32px add button in size and placement.
The mask sits below the composer's stacking level, covers the viewport, and is invisible.
Keyboard focus and pointer input stay out of the collapsed composer.

[Project documentation](docs/README.md)
