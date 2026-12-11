# LibreSprite MCP

Lets Claude draw pixel-art character sprites as LibreSprite files (`.ase`): layers, animation frames and
named animations (tags). Claude sees a preview after every change. You can open any sprite in LibreSprite to
touch it up by hand; after you save, Claude carries on from your version. Exports sprite sheets + JSON for Godot.

It runs on **your PC**, next to LibreSprite. Claude Desktop or Claude Code start it for you.

## Install (Windows)

1. Install **Python 3.10+** from python.org (tick "Add python.exe to PATH").
2. Copy this folder somewhere permanent, e.g. `C:\Tools\libresprite-mcp`.
3. In that folder, open a terminal and run:

   ```
   py -m pip install -r requirements.txt
   ```

4. Find two paths:
   - **Sprites folder**: where the art should live. Pointing it inside your Godot project (e.g.
     `C:\Dev\Dullsville\assets\characters`) means exports land straight in Godot. Every file the server
     reads or writes stays inside this folder.
   - **LibreSprite**: the full path to `libresprite.exe` (right-click its shortcut → *Open file location*).
5. Hook it up (pick the one you use):

   **Claude Code**:

   ```
   claude mcp add libresprite -e LIBRESPRITE_MCP_ROOT="C:\Dev\Dullsville\assets\characters" -e LIBRESPRITE_PATH="C:\Program Files\LibreSprite\libresprite.exe" -- py C:\Tools\libresprite-mcp\server.py
   ```

   **Claude Desktop**: Settings → Developer → *Edit Config*, and add (use `\\` in paths):

   ```json
   {
     "mcpServers": {
       "libresprite": {
         "command": "py",
         "args": ["C:\\Tools\\libresprite-mcp\\server.py"],
         "env": {
           "LIBRESPRITE_MCP_ROOT": "C:\\Dev\\Dullsville\\assets\\characters",
           "LIBRESPRITE_PATH": "C:\\Program Files\\LibreSprite\\libresprite.exe"
         }
       }
     }
   }
   ```

   Then restart Claude Desktop. (If `py` isn't found, use the full path to `python.exe` instead.)

6. Check: ask Claude *"make a 16x16 test sprite with a red circle and show me"*.

## What Claude can do

| Tool | What it does |
| --- | --- |
| `new_sprite` | New empty sprite: size, frames, layer names (bottom first), frame duration |
| `draw` | Draws on one layer of one frame and shows a preview. Ops: `rows` (ASCII art, best for characters), `pixels`, `rect`, `line`, `ellipse`, `fill` (bucket), `replace` (recolour), `outline`, `shift`, `flip`, `clear`; colour `"none"` erases |
| `preview` | Image of chosen frames side by side (optionally one layer, with a pixel grid) |
| `add_frames`, `delete_frames`, `copy_frame` | Build animations; `copy_frame` can mirror (`flip_x`) and nudge (`dx`, `dy`) |
| `add_layer`, `delete_layer`, `set_layer` | Layers: add, delete, rename, hide, opacity |
| `set_tag`, `remove_tag`, `set_frame_duration` | Named animations (e.g. `walk_down` frames 0-3) and timing |
| `import_png` | Brings a PNG or a sprite sheet (cut into frames) into a sprite |
| `export_sheet` | Sprite sheet PNG + JSON (frame rectangles, durations, tags), optionally one PNG per frame |
| `open_in_libresprite` | Opens the sprite in LibreSprite for hand editing |
| `libresprite_export` | The same export, done by LibreSprite's own command line |
| `sprite_info`, `list_sprites` | What's there |

Good ways to ask: *"Make Todd's walk cycle: 32x32, 4 directions × 4 frames, tags walk_down / walk_left /
walk_right / walk_up; mirror right from left. Show me each direction before moving on."* Or: *"Make three
townsperson variants of npc_base.ase by recolouring the coat and hair."*

## In Godot

Use the exported PNG. In its Import settings, nothing special is needed, but set the project's default
texture filter to **Nearest** (Project Settings → Rendering → Textures) or set `texture_filter` to Nearest on
the `Sprite3D` / `AnimatedSprite3D`, so pixels stay sharp. The JSON lists each frame's rectangle and the
animation tags, for building a `SpriteFrames` resource (or for an Aseprite-JSON importer plugin).

## Good to know

- Don't let Claude draw on a sprite that has **unsaved** changes open in LibreSprite: save first, then ask.
  After Claude changes a sprite that's open in LibreSprite, close and reopen it there to see the change.
- The server keeps layers, groups, frames, durations, tags and the palette. If a file has slices or user data
  (set up in LibreSprite), those are dropped when Claude rewrites it.
- Files: `server.py` (the tools), `aseformat.py` (reads/writes `.ase`), `requirements.txt`.

## Tested

The file format follows LibreSprite's own loader (`src/app/file/ase_format.cpp`). Files the server writes
read back identically, and an independent `.ase` reader (the `ase-parser` npm package) gives the same size,
frames, durations, layers, tags and pixels. The tools were exercised over a real MCP connection. **Not yet
tested here:** opening the files in LibreSprite itself and reading files LibreSprite saved (LibreSprite
couldn't be installed in the test machine), so try one round trip on your PC first.
