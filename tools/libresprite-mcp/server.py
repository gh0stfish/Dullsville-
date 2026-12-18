"""LibreSprite MCP server: lets Claude draw pixel-art sprites as .ase files.

Claude draws with the tools below (pixels, shapes, ASCII-art rows, flood
fill, outlines, recolours), sees a preview image after each change, builds
animation frames and tags, and exports sprite sheets for Godot. Every sprite
is a real .ase file: open it in LibreSprite (open_in_libresprite) to touch it
up by hand, save, and Claude can carry on from your version.

Run it (Claude Desktop / Claude Code start it for you, see README.md):
    python server.py

Settings (environment variables):
    LIBRESPRITE_MCP_ROOT   folder the sprites live in; every path is inside it
                           (default: a "sprites" folder next to this file)
    LIBRESPRITE_PATH       the LibreSprite program, for open_in_libresprite and
                           libresprite_export (default: "libresprite" on PATH)
"""

import io
import json
import os
import subprocess
from collections import deque
from pathlib import Path

from mcp.server.fastmcp import FastMCP, Image as McpImage
from PIL import Image, ImageDraw

from aseformat import DIRECTIONS, Layer, Sprite, Tag

ROOT = Path(os.environ.get("LIBRESPRITE_MCP_ROOT", Path(__file__).parent / "sprites")).resolve()
LIBRESPRITE = os.environ.get("LIBRESPRITE_PATH", "libresprite")
MAX_PREVIEW = 1024          # longest side of a preview image, in pixels

mcp = FastMCP("libresprite")


# --- Files ----------------------------------------------------------------

def resolve(path):
    """A path inside ROOT. Why: so the server can't be asked to write anywhere
    else on your computer."""
    full = (ROOT / path).resolve()
    if full != ROOT and ROOT not in full.parents:
        raise ValueError(f"{path!r} is outside the sprites folder ({ROOT}).")
    return full


def load(path):
    full = resolve(path)
    if not full.exists():
        raise ValueError(f"{path!r} doesn't exist yet. Make it with new_sprite.")
    return Sprite.load(full)


def save(sprite, path):
    full = resolve(path)
    full.parent.mkdir(parents=True, exist_ok=True)
    sprite.save(full)


def summary(sprite, path):
    layers = ", ".join(f"{i}:{l.name}" + ("" if l.kind == 0 else " (group)") + ("" if l.visible else " (hidden)")
                       for i, l in enumerate(sprite.layers))
    tags = ", ".join(f"{t.name} {t.start}-{t.end}" for t in sprite.tags) or "none"
    return (f"{path}: {sprite.width}x{sprite.height}, {sprite.frame_count} frame(s) "
            f"[{', '.join(str(d) for d in sprite.durations)} ms], layers (bottom first) {layers}; tags {tags}")


# --- Colours --------------------------------------------------------------

def parse_color(value):
    """'#rgb', '#rrggbb', '#rrggbbaa', or 'none' (transparent: erases)."""
    if value is None or str(value).lower() in ("none", "transparent", "clear"):
        return (0, 0, 0, 0)
    text = str(value).lstrip("#")
    if len(text) == 3:
        text = "".join(c * 2 for c in text)
    if len(text) == 6:
        text += "ff"
    if len(text) != 8:
        raise ValueError(f"Can't read colour {value!r}: use '#rrggbb', '#rrggbbaa' or 'none'.")
    return tuple(int(text[i:i + 2], 16) for i in (0, 2, 4, 6))


# --- Drawing operations ------------------------------------------------------

def flood_fill(image, x, y, new):
    """Fills the area of one colour that touches (x, y), like the bucket tool."""
    px = image.load()
    w, h = image.size
    old = px[x, y]
    if old == new:
        return
    queue = deque([(x, y)])
    while queue:
        cx, cy = queue.popleft()
        if 0 <= cx < w and 0 <= cy < h and px[cx, cy] == old:
            px[cx, cy] = new
            queue.extend(((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)))


def outline(image, rgba, diagonal=False):
    """A 1-pixel line around everything drawn (on the empty pixels touching it)."""
    px = image.load()
    w, h = image.size
    steps = [(1, 0), (-1, 0), (0, 1), (0, -1)]
    if diagonal:
        steps += [(1, 1), (1, -1), (-1, 1), (-1, -1)]
    edge = [(x, y) for y in range(h) for x in range(w)
            if px[x, y][3] == 0 and any(0 <= x + dx < w and 0 <= y + dy < h and px[x + dx, y + dy][3] > 0
                                        for dx, dy in steps)]
    for x, y in edge:
        px[x, y] = rgba


def apply(image, op):
    """Runs one drawing operation on a cel image. See the draw tool for the list."""
    kind = op.get("op")
    draw = ImageDraw.Draw(image)
    if kind == "pixels":
        rgba = parse_color(op.get("color"))
        px = image.load()
        for x, y in op["points"]:
            if 0 <= x < image.width and 0 <= y < image.height:
                px[x, y] = rgba
    elif kind == "rows":
        # ASCII art: one string per row; each character is looked up in "key".
        # "." and " " leave the pixel alone; map a character to "none" to erase.
        key = {ch: parse_color(c) for ch, c in op["key"].items()}
        x0, y0 = op.get("x", 0), op.get("y", 0)
        px = image.load()
        for dy, row in enumerate(op["rows"]):
            for dx, ch in enumerate(row):
                if ch in ". ":
                    continue
                if ch not in key:
                    raise ValueError(f"Character {ch!r} (row {dy}) isn't in the key.")
                x, y = x0 + dx, y0 + dy
                if 0 <= x < image.width and 0 <= y < image.height:
                    px[x, y] = key[ch]
    elif kind == "rect":
        x, y, w, h = op["x"], op["y"], op["w"], op["h"]
        box = [x, y, x + w - 1, y + h - 1]
        if op.get("fill", True):
            draw.rectangle(box, fill=parse_color(op.get("color")))
        else:
            draw.rectangle(box, outline=parse_color(op.get("color")))
    elif kind == "line":
        draw.line([tuple(op["from"]), tuple(op["to"])], fill=parse_color(op.get("color")), width=1)
    elif kind == "ellipse":
        x, y, w, h = op["x"], op["y"], op["w"], op["h"]
        box = [x, y, x + w - 1, y + h - 1]
        if op.get("fill", True):
            draw.ellipse(box, fill=parse_color(op.get("color")))
        else:
            draw.ellipse(box, outline=parse_color(op.get("color")))
    elif kind == "fill":
        flood_fill(image, op["x"], op["y"], parse_color(op.get("color")))
    elif kind == "replace":
        old, new = parse_color(op["from"]), parse_color(op["to"])
        image.putdata([new if p == old else p for p in image.getdata()])
    elif kind == "outline":
        outline(image, parse_color(op.get("color", "#000000")), op.get("diagonal", False))
    elif kind == "shift":
        moved = Image.new("RGBA", image.size, (0, 0, 0, 0))
        moved.paste(image, (op.get("dx", 0), op.get("dy", 0)))
        image.paste(moved, (0, 0))
    elif kind == "flip":
        flipped = image.transpose(Image.FLIP_LEFT_RIGHT if op.get("axis", "x") == "x" else Image.FLIP_TOP_BOTTOM)
        image.paste(flipped, (0, 0))
    elif kind == "clear":
        image.paste((0, 0, 0, 0), (0, 0, image.width, image.height))
    else:
        raise ValueError(f"Unknown op {kind!r}. Ops: pixels, rows, rect, line, ellipse, fill, replace, outline, shift, flip, clear.")


# --- Previews -----------------------------------------------------------------

def checkerboard(w, h, cell):
    """The grey squares behind transparent pixels, so empty areas show."""
    board = Image.new("RGBA", (w, h), (204, 204, 204, 255))
    draw = ImageDraw.Draw(board)
    for y in range(0, h, cell):
        for x in range((y // cell) % 2 * cell, w, cell * 2):
            draw.rectangle([x, y, x + cell - 1, y + cell - 1], fill=(240, 240, 240, 255))
    return board


def png(image):
    buffer = io.BytesIO()
    image.save(buffer, "PNG")
    return McpImage(data=buffer.getvalue(), format="png")


def render(sprite, frames, scale, layer=None, grid=False):
    gap = 2
    strip_w = len(frames) * sprite.width + (len(frames) - 1) * gap
    scale = max(1, min(scale, MAX_PREVIEW // max(strip_w, sprite.height, 1)))
    w, h = strip_w * scale, sprite.height * scale
    out = Image.new("RGBA", (w, h), (60, 60, 70, 255))
    for i, frame in enumerate(frames):
        x = i * (sprite.width + gap) * scale
        art = sprite.flatten(frame, layer).resize((sprite.width * scale, sprite.height * scale), Image.NEAREST)
        cell = checkerboard(art.width, art.height, max(scale * 2, 4))
        cell.alpha_composite(art)
        if grid and scale >= 4:     # a faint line between pixels, to count them
            draw = ImageDraw.Draw(cell)
            for gx in range(0, cell.width, scale):
                draw.line([(gx, 0), (gx, cell.height)], fill=(0, 0, 0, 40))
            for gy in range(0, cell.height, scale):
                draw.line([(0, gy), (cell.width, gy)], fill=(0, 0, 0, 40))
        out.paste(cell, (x, 0))
    return out


# --- Tools ------------------------------------------------------------------

@mcp.tool()
def new_sprite(path: str, width: int, height: int, frames: int = 1, layers: list[str] | None = None,
               frame_ms: int = 100, overwrite: bool = False) -> str:
    """Creates an empty sprite (.ase) with transparent pixels.

    path: file name inside the sprites folder, e.g. "todd/todd_walk.ase".
    layers: layer names, bottom first, e.g. ["body", "clothes", "hair"]. Default: one layer.
    frame_ms: how long each frame shows, in milliseconds.
    """
    full = resolve(path)
    if full.exists() and not overwrite:
        raise ValueError(f"{path!r} already exists. Pass overwrite=true to replace it.")
    if not (1 <= width <= 1024 and 1 <= height <= 1024 and 1 <= frames <= 256):
        raise ValueError("Width and height must be 1-1024, frames 1-256.")
    sprite = Sprite.new(width, height, frames, tuple(layers or ["Layer 1"]), frame_ms)
    save(sprite, path)
    return "Created " + summary(sprite, path)


@mcp.tool()
def sprite_info(path: str) -> str:
    """Size, frames (with durations), layers and animation tags of a sprite."""
    return summary(load(path), path)


@mcp.tool()
def list_sprites(folder: str = "") -> str:
    """The .ase/.aseprite/.png files in the sprites folder (or a folder inside it)."""
    base = resolve(folder)
    if not base.exists():
        return f"{base} doesn't exist yet."
    files = sorted(p.relative_to(ROOT).as_posix() for p in base.rglob("*")
                   if p.suffix.lower() in (".ase", ".aseprite", ".png"))
    return "\n".join(files) or "No sprites yet."


@mcp.tool()
def draw(path: str, ops: list[dict], frame: int = 0, layer: str | int = 0, preview: bool = True):
    """Draws on one layer of one frame, then saves. Returns a preview of that frame.

    ops: a list of operations, done in order. Coordinates are pixels, (0, 0) is
    the top-left. Colours are "#rrggbb", "#rrggbbaa" or "none" (erase).
      {"op": "rows", "x": 0, "y": 0, "rows": ["..aa..", ".abba."], "key": {"a": "#2b2b3a", "b": "#f1c8a0"}}
            ASCII art, best for characters. "." or " " leaves a pixel as it is.
      {"op": "pixels", "color": "#ff0000", "points": [[3, 4], [4, 4]]}
      {"op": "rect", "x": 2, "y": 2, "w": 4, "h": 3, "color": "#000", "fill": true}
      {"op": "line", "from": [0, 0], "to": [7, 3], "color": "#000"}
      {"op": "ellipse", "x": 0, "y": 0, "w": 8, "h": 6, "color": "#000", "fill": false}
      {"op": "fill", "x": 5, "y": 5, "color": "#00ff00"}        bucket fill
      {"op": "replace", "from": "#ff0000", "to": "#0000ff"}      recolour (e.g. NPC variants)
      {"op": "outline", "color": "#1a1a1a", "diagonal": false}   1px outline around the drawing
      {"op": "shift", "dx": 0, "dy": -1}                          move everything (walk bob)
      {"op": "flip", "axis": "x"}                                 mirror ("x" = left/right)
      {"op": "clear"}                                             erase the whole cel
    layer: a layer name or number (0 = bottom).
    """
    sprite = load(path)
    index = sprite.layer_index(layer)
    image = sprite.cel(index, frame)
    for op in ops:
        apply(image, op)
    save(sprite, path)
    if preview:
        return [f"Drew {len(ops)} op(s) on layer {sprite.layers[index].name!r}, frame {frame}.",
                png(render(sprite, [frame], 12, grid=True))]
    return f"Drew {len(ops)} op(s) on layer {sprite.layers[index].name!r}, frame {frame}."


@mcp.tool()
def preview(path: str, frames: list[int] | None = None, scale: int = 8, layer: str | int | None = None,
            grid: bool = False):
    """Shows the sprite as an image: chosen frames side by side (default: all).

    layer: show only this layer (default: all visible layers together).
    grid: draw faint lines between pixels, to help count them.
    """
    sprite = load(path)
    chosen = frames if frames is not None else list(range(sprite.frame_count))
    for f in chosen:
        if not 0 <= f < sprite.frame_count:
            raise ValueError(f"Frame {f} doesn't exist (there are {sprite.frame_count}).")
    only = None if layer is None else sprite.layer_index(layer)
    return [summary(sprite, path), png(render(sprite, chosen, scale, only, grid))]


@mcp.tool()
def add_frames(path: str, count: int = 1, copy_from: int | None = None, at: int | None = None) -> str:
    """Adds frames. copy_from: copy that frame's pictures (all layers) into the
    new ones, as a starting point. at: insert before this frame (default: at the end).
    Animation tags after the insertion point move along with their frames."""
    sprite = load(path)
    at = sprite.frame_count if at is None else at
    if not 0 <= at <= sprite.frame_count:
        raise ValueError(f"'at' must be 0-{sprite.frame_count}.")
    # Move later frames along to make room.
    moved = {}
    for (layer, frame), image in sprite.cels.items():
        moved[(layer, frame + count if frame >= at else frame)] = image
    source = None if copy_from is None else (copy_from + count if copy_from >= at else copy_from)
    sprite.cels = moved
    duration = sprite.durations[min(at, sprite.frame_count - 1)] if sprite.durations else 100
    sprite.durations[at:at] = [duration] * count
    if source is not None:
        for layer in range(len(sprite.layers)):
            if (layer, source) in sprite.cels:
                for f in range(at, at + count):
                    sprite.cels[(layer, f)] = sprite.cels[(layer, source)].copy()
    for tag in sprite.tags:
        if tag.start >= at:
            tag.start += count
        if tag.end >= at:
            tag.end += count
    save(sprite, path)
    return summary(sprite, path)


@mcp.tool()
def delete_frames(path: str, first: int, last: int | None = None) -> str:
    """Deletes frames first..last (included). Tags are adjusted; a tag left with no frames is removed."""
    sprite = load(path)
    last = first if last is None else last
    if not (0 <= first <= last < sprite.frame_count) or last - first + 1 >= sprite.frame_count:
        raise ValueError("Bad frame range (and a sprite must keep at least one frame).")
    gone = last - first + 1
    sprite.cels = {(l, f if f < first else f - gone): img for (l, f), img in sprite.cels.items()
                   if not first <= f <= last}
    del sprite.durations[first:last + 1]
    kept = []
    for tag in sprite.tags:
        start = tag.start if tag.start < first else max(first, tag.start - gone)
        end = tag.end if tag.end < first else max(first - 1, tag.end - gone)
        if end >= start:
            tag.start, tag.end = start, end
            kept.append(tag)
    sprite.tags = kept
    save(sprite, path)
    return summary(sprite, path)


@mcp.tool()
def copy_frame(path: str, source: int, target: int, layers: list[str | int] | None = None,
               flip_x: bool = False, dx: int = 0, dy: int = 0, preview: bool = True):
    """Copies one frame's pictures onto another frame (replacing what was there).

    layers: only these layers (default: all). flip_x: mirror left/right (e.g.
    walk_left from walk_right). dx, dy: move the copy, e.g. dy=-1 for a bob.
    """
    sprite = load(path)
    indexes = [sprite.layer_index(l) for l in layers] if layers else \
        [i for i, l in enumerate(sprite.layers) if l.kind == 0]
    for index in indexes:
        image = sprite.cel(index, source).copy()
        if flip_x:
            image = image.transpose(Image.FLIP_LEFT_RIGHT)
        if dx or dy:
            moved = Image.new("RGBA", image.size, (0, 0, 0, 0))
            moved.paste(image, (dx, dy))
            image = moved
        sprite.cel(index, target)              # checks the frame exists
        sprite.cels[(index, target)] = image
    save(sprite, path)
    message = f"Copied frame {source} to {target}" + (" (mirrored)" if flip_x else "") + "."
    return [message, png(render(sprite, [source, target], 10))] if preview else message


@mcp.tool()
def add_layer(path: str, name: str, above: str | int | None = None) -> str:
    """Adds an empty layer, on top (default) or just above another layer."""
    sprite = load(path)
    position = len(sprite.layers) if above is None else sprite.layer_index(above) + 1
    # Cels are stored by layer number: move the ones above along.
    sprite.cels = {(l + 1 if l >= position else l, f): img for (l, f), img in sprite.cels.items()}
    sprite.layers.insert(position, Layer(name))
    save(sprite, path)
    return summary(sprite, path)


@mcp.tool()
def delete_layer(path: str, layer: str | int) -> str:
    """Deletes a layer and everything drawn on it."""
    sprite = load(path)
    index = sprite.layer_index(layer)
    if sum(1 for l in sprite.layers if l.kind == 0) <= 1:
        raise ValueError("A sprite must keep at least one layer.")
    sprite.cels = {(l - 1 if l > index else l, f): img for (l, f), img in sprite.cels.items() if l != index}
    del sprite.layers[index]
    save(sprite, path)
    return summary(sprite, path)


@mcp.tool()
def set_layer(path: str, layer: str | int, rename: str | None = None, visible: bool | None = None,
              opacity: int | None = None) -> str:
    """Renames a layer, shows/hides it, or sets its opacity (0-255)."""
    sprite = load(path)
    target = sprite.layers[sprite.layer_index(layer)]
    if rename:
        target.name = rename
    if visible is not None:
        target.flags = target.flags | 1 if visible else target.flags & ~1
    if opacity is not None:
        target.opacity = max(0, min(255, opacity))
    save(sprite, path)
    return summary(sprite, path)


@mcp.tool()
def set_tag(path: str, name: str, first: int, last: int, direction: str = "forward",
            color: str = "#4a90d9") -> str:
    """Names an animation: frames first..last, e.g. "walk_down" 0-3. Replaces a
    tag with the same name. direction: forward, reverse or pingpong. Godot
    and LibreSprite both use these names for animations."""
    sprite = load(path)
    if not 0 <= first <= last < sprite.frame_count:
        raise ValueError(f"Frames must be within 0-{sprite.frame_count - 1}.")
    if direction not in DIRECTIONS:
        raise ValueError(f"direction must be one of {list(DIRECTIONS)}.")
    sprite.tags = [t for t in sprite.tags if t.name != name]
    sprite.tags.append(Tag(name, first, last, direction, parse_color(color)[:3]))
    sprite.tags.sort(key=lambda t: t.start)
    save(sprite, path)
    return summary(sprite, path)


@mcp.tool()
def remove_tag(path: str, name: str) -> str:
    """Removes an animation tag (the frames stay)."""
    sprite = load(path)
    sprite.tags = [t for t in sprite.tags if t.name != name]
    save(sprite, path)
    return summary(sprite, path)


@mcp.tool()
def set_frame_duration(path: str, ms: int, frames: list[int] | None = None) -> str:
    """Sets how long frames show, in milliseconds (default: all frames)."""
    sprite = load(path)
    for f in (frames if frames is not None else range(sprite.frame_count)):
        sprite.durations[f] = max(1, ms)
    save(sprite, path)
    return summary(sprite, path)


@mcp.tool()
def import_png(path: str, png_path: str, frame: int = 0, layer: str | int = 0, x: int = 0, y: int = 0,
               frame_width: int | None = None, frame_height: int | None = None):
    """Pastes a PNG (inside the sprites folder) onto a layer.

    With frame_width/frame_height, the PNG is treated as a sprite sheet: its
    cells (left to right, top to bottom) go into frames frame, frame+1, ...
    (frames are added if needed). Handy for bringing in older art.
    """
    sprite = load(path)
    index = sprite.layer_index(layer)
    sheet = Image.open(resolve(png_path)).convert("RGBA")
    if frame_width and frame_height:
        cells = [sheet.crop((cx, cy, cx + frame_width, cy + frame_height))
                 for cy in range(0, sheet.height - frame_height + 1, frame_height)
                 for cx in range(0, sheet.width - frame_width + 1, frame_width)]
    else:
        cells = [sheet]
    while sprite.frame_count < frame + len(cells):
        sprite.durations.append(sprite.durations[-1])
    for i, cell in enumerate(cells):
        sprite.cel(index, frame + i).alpha_composite(cell, (x, y))
    save(sprite, path)
    return [f"Imported {len(cells)} picture(s) into frames {frame}-{frame + len(cells) - 1}.",
            png(render(sprite, list(range(frame, frame + len(cells))), 8))]


@mcp.tool()
def export_sheet(path: str, out_png: str, columns: int = 0, scale: int = 1, padding: int = 0,
                 split_frames: bool = False) -> str:
    """Exports a sprite sheet PNG plus a .json file (frame rectangles, durations
    and animation tags) next to it, for Godot.

    columns: frames per row (0 = all in one row). scale: whole-number upscale
    (keep 1 for Godot; let the game scale with nearest-neighbour filtering).
    split_frames: also save each frame as its own PNG (name_000.png, ...).
    """
    sprite = load(path)
    n = sprite.frame_count
    columns = columns or n
    rows = (n + columns - 1) // columns
    fw, fh = sprite.width * scale, sprite.height * scale
    sheet = Image.new("RGBA", (columns * (fw + padding) - padding, rows * (fh + padding) - padding), (0, 0, 0, 0))
    out = resolve(out_png)
    out.parent.mkdir(parents=True, exist_ok=True)
    frames = []
    for f in range(n):
        art = sprite.flatten(f).resize((fw, fh), Image.NEAREST)
        x, y = (f % columns) * (fw + padding), (f // columns) * (fh + padding)
        sheet.paste(art, (x, y))
        frames.append({"frame": {"x": x, "y": y, "w": fw, "h": fh}, "duration": sprite.durations[f]})
        if split_frames:
            art.save(out.with_name(f"{out.stem}_{f:03d}.png"))
    sheet.save(out)
    # The same layout as LibreSprite's "--data" JSON (json-array), so Godot
    # importers that understand Aseprite/LibreSprite JSON can read it.
    data = {
        "frames": frames,
        "meta": {
            "app": "libresprite-mcp", "image": out.name, "format": "RGBA8888",
            "size": {"w": sheet.width, "h": sheet.height}, "scale": str(scale),
            "frameTags": [{"name": t.name, "from": t.start, "to": t.end, "direction": t.direction}
                          for t in sprite.tags],
        },
    }
    out.with_suffix(".json").write_text(json.dumps(data, indent=2))
    return (f"Saved {out.relative_to(ROOT).as_posix()} ({sheet.width}x{sheet.height}, {n} frames, "
            f"{columns} per row) and {out.with_suffix('.json').name}.")


@mcp.tool()
def open_in_libresprite(path: str) -> str:
    """Opens the sprite in LibreSprite, so you can edit it by hand. After you
    save there, Claude's next tool call reads your version. (Don't let Claude
    draw while the file has unsaved changes in LibreSprite.)"""
    full = resolve(path)
    if not full.exists():
        raise ValueError(f"{path!r} doesn't exist.")
    try:
        subprocess.Popen([LIBRESPRITE, str(full)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except FileNotFoundError:
        raise ValueError(f"Couldn't start LibreSprite ({LIBRESPRITE!r}). Set LIBRESPRITE_PATH to the "
                         "full path of the program (see README.md).")
    return f"Opened {path} in LibreSprite."


@mcp.tool()
def libresprite_export(path: str, out_png: str, sheet_type: str = "horizontal", scale: int = 1) -> str:
    """Exports a sprite sheet with LibreSprite itself (its command line, no
    window), plus LibreSprite's .json data. Use this if you want LibreSprite's
    own output; export_sheet does the same without needing LibreSprite.
    sheet_type: horizontal, vertical, rows, columns or packed."""
    full, out = resolve(path), resolve(out_png)
    out.parent.mkdir(parents=True, exist_ok=True)
    args = [LIBRESPRITE, "--batch"]
    if scale != 1:
        args += ["--scale", str(scale)]
    args += [str(full), "--sheet", str(out), "--sheet-type", sheet_type,
             "--data", str(out.with_suffix(".json")), "--format", "json-array", "--list-tags"]
    try:
        result = subprocess.run(args, capture_output=True, text=True, timeout=120)
    except FileNotFoundError:
        raise ValueError(f"Couldn't start LibreSprite ({LIBRESPRITE!r}). Set LIBRESPRITE_PATH (see README.md).")
    if result.returncode != 0 or not out.exists():
        raise ValueError(f"LibreSprite failed (exit {result.returncode}): {result.stderr or result.stdout}")
    return f"LibreSprite saved {out.relative_to(ROOT).as_posix()} and {out.with_suffix('.json').name}."


if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    mcp.run()
