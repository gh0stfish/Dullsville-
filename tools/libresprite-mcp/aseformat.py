"""Read and write .ase / .aseprite files, the format LibreSprite saves in.

Why our own reader/writer: the MCP server draws with Pillow and saves the
result as a real .ase file, so you can open it in LibreSprite and keep
working (layers, frames and animation tags all survive). And when you save
it again in LibreSprite, the server can read your changes back.

Format reference: LibreSprite's src/app/file/ase_format.cpp (the same layout
as Aseprite's documented .ase format). Supported: RGBA, grayscale and indexed
sprites; layers and layer groups; raw, linked and compressed cels; frame
durations; animation tags; the palette. NOT kept when the server rewrites a
file: slices, user data and colour profiles (rarely used for game sprites).

    sprite = Sprite.new(32, 32)          # one layer, one frame
    sprite.cel(0, 0)                     # the Pillow RGBA image for layer 0, frame 0
    sprite.save("todd.ase")
    sprite = Sprite.load("todd.ase")
"""

import struct
import zlib
from dataclasses import dataclass, field

from PIL import Image

FILE_MAGIC = 0xA5E0
FRAME_MAGIC = 0xF1FA
CHUNK_OLD_PALETTE = 0x0004
CHUNK_OLD_PALETTE2 = 0x0011
CHUNK_LAYER = 0x2004
CHUNK_CEL = 0x2005
CHUNK_TAGS = 0x2018
CHUNK_PALETTE = 0x2019
CEL_RAW, CEL_LINKED, CEL_COMPRESSED = 0, 1, 2
LAYER_VISIBLE, LAYER_EDITABLE, LAYER_BACKGROUND = 1, 2, 8
FLAG_LAYER_OPACITY = 1          # header flag: layer opacity values are valid
DIRECTIONS = {"forward": 0, "reverse": 1, "pingpong": 2}


@dataclass
class Layer:
    name: str
    kind: int = 0          # 0 = normal (image) layer, 1 = group (folder)
    level: int = 0         # how deeply nested inside groups (0 = top level)
    flags: int = LAYER_VISIBLE | LAYER_EDITABLE
    opacity: int = 255
    blend: int = 0         # 0 = normal

    @property
    def visible(self):
        return bool(self.flags & LAYER_VISIBLE)


@dataclass
class Tag:
    name: str
    start: int             # first frame (counted from 0)
    end: int               # last frame (included)
    direction: str = "forward"
    color: tuple = (0, 0, 0)


@dataclass
class Sprite:
    width: int
    height: int
    layers: list = field(default_factory=list)      # bottom layer first, like LibreSprite stores them
    durations: list = field(default_factory=list)   # milliseconds per frame
    cels: dict = field(default_factory=dict)        # (layer index, frame) -> full-size RGBA Image
    tags: list = field(default_factory=list)
    palette: list = field(default_factory=list)     # [(r, g, b, a), ...]

    # --- Building and querying --------------------------------------------

    @classmethod
    def new(cls, width, height, frames=1, layer_names=("Layer 1",), frame_ms=100):
        sprite = cls(width, height)
        sprite.layers = [Layer(name) for name in layer_names]
        sprite.durations = [frame_ms] * frames
        return sprite

    @property
    def frame_count(self):
        return len(self.durations)

    def layer_index(self, name_or_index):
        """A layer by name or number. Groups can't be drawn on."""
        if isinstance(name_or_index, int):
            index = name_or_index
        else:
            matches = [i for i, layer in enumerate(self.layers) if layer.name == name_or_index]
            if not matches:
                raise ValueError(f"No layer called {name_or_index!r}. Layers: {[l.name for l in self.layers]}")
            index = matches[0]
        if not 0 <= index < len(self.layers):
            raise ValueError(f"Layer {index} doesn't exist (there are {len(self.layers)}).")
        if self.layers[index].kind != 0:
            raise ValueError(f"Layer {self.layers[index].name!r} is a group; draw on a normal layer.")
        return index

    def cel(self, layer, frame):
        """The image for one layer in one frame, created empty if needed."""
        if not 0 <= frame < self.frame_count:
            raise ValueError(f"Frame {frame} doesn't exist (there are {self.frame_count}, numbered from 0).")
        key = (layer, frame)
        if key not in self.cels:
            self.cels[key] = Image.new("RGBA", (self.width, self.height), (0, 0, 0, 0))
        return self.cels[key]

    def flatten(self, frame, only_layer=None):
        """All visible layers of a frame, composited bottom to top."""
        out = Image.new("RGBA", (self.width, self.height), (0, 0, 0, 0))
        for index, layer in enumerate(self.layers):
            if layer.kind != 0 or (only_layer is None and not layer.visible):
                continue
            if only_layer is not None and index != only_layer:
                continue
            image = self.cels.get((index, frame))
            if image is None:
                continue
            if layer.opacity < 255:
                image = image.copy()
                alpha = image.getchannel("A").point(lambda a: a * layer.opacity // 255)
                image.putalpha(alpha)
            out.alpha_composite(image)
        return out

    def used_colors(self, limit=256):
        """Distinct colours actually drawn, for the file's palette."""
        colors = []
        seen = set()
        for image in self.cels.values():
            found = image.getcolors(maxcolors=100000) or []
            for _, rgba in found:
                if rgba[3] == 0 or rgba in seen:
                    continue
                seen.add(rgba)
                colors.append(rgba)
                if len(colors) >= limit:
                    return colors
        return colors

    # --- Saving -----------------------------------------------------------

    def save(self, path):
        palette = self.palette or self.used_colors() or [(0, 0, 0, 255)]
        frames = []
        for frame in range(self.frame_count):
            chunks = []
            if frame == 0:
                chunks.append(_chunk(CHUNK_PALETTE, _palette_data(palette)))
                for layer in self.layers:
                    chunks.append(_chunk(CHUNK_LAYER, _layer_data(layer)))
                if self.tags:
                    chunks.append(_chunk(CHUNK_TAGS, _tags_data(self.tags)))
            for index, layer in enumerate(self.layers):
                image = self.cels.get((index, frame))
                if layer.kind != 0 or image is None:
                    continue
                box = image.getbbox()           # only the drawn part is stored
                if box is None:
                    continue
                chunks.append(_chunk(CHUNK_CEL, _cel_data(index, image.crop(box), box[0], box[1])))
            body = b"".join(chunks)
            # The chunk count goes in two places: the old 16-bit field (what
            # LibreSprite reads) and the newer 32-bit one (what newer tools read).
            header = struct.pack("<IHHH2xI", 16 + len(body), FRAME_MAGIC, min(len(chunks), 0xFFFF),
                                 self.durations[frame], len(chunks))
            frames.append(header + body)
        data = b"".join(frames)
        speed = self.durations[0] if self.durations else 100
        header = struct.pack(
            "<IHHHHHIHIIB3xH",
            128 + len(data), FILE_MAGIC, self.frame_count, self.width, self.height,
            32, FLAG_LAYER_OPACITY, speed, 0, 0, 0, len(palette),
        )
        header += b"\0" * (128 - len(header))
        with open(path, "wb") as f:
            f.write(header + data)

    # --- Loading ----------------------------------------------------------

    @classmethod
    def load(cls, path):
        with open(path, "rb") as f:
            data = f.read()
        r = _Reader(data)
        _size, magic, frames, width, height, depth, flags = struct.unpack_from("<IHHHHHI", data, 0)
        if magic != FILE_MAGIC:
            raise ValueError(f"{path} isn't an .ase file.")
        transparent_index = data[28]
        sprite = cls(width, height)
        palette = [(0, 0, 0, 255)] * 256
        pending_links = []
        pos = 128
        for frame in range(frames):
            frame_size, frame_magic, old_chunks, duration = struct.unpack_from("<IHHH", data, pos)
            if frame_magic != FRAME_MAGIC:
                raise ValueError(f"Frame {frame} is damaged.")
            new_chunks = struct.unpack_from("<I", data, pos + 12)[0]
            chunk_count = new_chunks if old_chunks == 0xFFFF and new_chunks else old_chunks
            sprite.durations.append(duration or 100)
            cpos = pos + 16
            for _ in range(chunk_count):
                chunk_size, chunk_type = struct.unpack_from("<IH", data, cpos)
                r.pos = cpos + 6
                end = cpos + chunk_size
                if chunk_type == CHUNK_LAYER:
                    layer_flags, kind, level, _w, _h, blend, opacity = struct.unpack("<HHHHHHB", r.take(13))
                    r.take(3)
                    sprite.layers.append(Layer(r.string(), kind, level, layer_flags,
                                               opacity if flags & FLAG_LAYER_OPACITY else 255, blend))
                elif chunk_type == CHUNK_PALETTE:
                    new_size, first, last = struct.unpack("<III", r.take(12))
                    r.take(8)
                    if new_size > len(palette):
                        palette += [(0, 0, 0, 255)] * (new_size - len(palette))
                    for i in range(first, last + 1):
                        entry_flags, cr, cg, cb, ca = struct.unpack("<HBBBB", r.take(6))
                        if i < len(palette):
                            palette[i] = (cr, cg, cb, ca)
                        if entry_flags & 1:
                            r.string()
                    sprite.palette = palette[:max(new_size, 1)]
                elif chunk_type == CHUNK_TAGS:
                    count = struct.unpack("<H", r.take(2))[0]
                    r.take(8)
                    for _ in range(count):
                        start, stop, direction = struct.unpack("<HHB", r.take(5))
                        r.take(8)
                        color = tuple(r.take(4)[:3])
                        name = r.string()
                        direction_name = {v: k for k, v in DIRECTIONS.items()}.get(direction, "forward")
                        sprite.tags.append(Tag(name, start, stop, direction_name, color))
                elif chunk_type == CHUNK_CEL:
                    layer, x, y, opacity, cel_type = struct.unpack("<HhhBH", r.take(9))
                    r.take(7)
                    if cel_type == CEL_LINKED:
                        pending_links.append((layer, frame, struct.unpack("<H", r.take(2))[0]))
                    elif cel_type in (CEL_RAW, CEL_COMPRESSED):
                        w, h = struct.unpack("<HH", r.take(4))
                        raw = data[r.pos:end]
                        if cel_type == CEL_COMPRESSED:
                            raw = zlib.decompress(raw)
                        is_background = layer < len(sprite.layers) and sprite.layers[layer].flags & LAYER_BACKGROUND
                        image = _decode_pixels(raw, w, h, depth, palette, transparent_index, is_background)
                        if opacity < 255:
                            image.putalpha(image.getchannel("A").point(lambda a, o=opacity: a * o // 255))
                        canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
                        canvas.paste(image, (x, y))
                        sprite.cels[(layer, frame)] = canvas
                cpos = end
            pos += frame_size
        # Linked cels share another frame's picture: give each its own copy.
        for layer, frame, source in pending_links:
            if (layer, source) in sprite.cels:
                sprite.cels[(layer, frame)] = sprite.cels[(layer, source)].copy()
        if not sprite.layers:
            sprite.layers = [Layer("Layer 1")]
        return sprite


# --- Helpers ---------------------------------------------------------------

class _Reader:
    def __init__(self, data):
        self.data, self.pos = data, 0

    def take(self, n):
        chunk = self.data[self.pos:self.pos + n]
        self.pos += n
        return chunk

    def string(self):
        n = struct.unpack("<H", self.take(2))[0]
        return self.take(n).decode("utf-8", "replace")


def _string(text):
    raw = text.encode("utf-8")
    return struct.pack("<H", len(raw)) + raw


def _chunk(kind, payload):
    return struct.pack("<IH", 6 + len(payload), kind) + payload


def _palette_data(palette):
    out = struct.pack("<III8x", len(palette), 0, len(palette) - 1)
    for color in palette:
        out += struct.pack("<HBBBB", 0, *color)
    return out


def _layer_data(layer):
    return struct.pack("<HHHHHHB3x", layer.flags, layer.kind, layer.level, 0, 0, layer.blend, layer.opacity) + _string(layer.name)


def _tags_data(tags):
    out = struct.pack("<H8x", len(tags))
    for tag in tags:
        out += struct.pack("<HHB8x", tag.start, tag.end, DIRECTIONS.get(tag.direction, 0))
        out += bytes(tag.color[:3]) + b"\0" + _string(tag.name)
    return out


def _cel_data(layer, image, x, y):
    w, h = image.size
    return struct.pack("<HhhBH7xHH", layer, x, y, 255, CEL_COMPRESSED, w, h) + zlib.compress(image.tobytes())


def _decode_pixels(raw, w, h, depth, palette, transparent_index, is_background):
    if depth == 32:
        return Image.frombytes("RGBA", (w, h), raw[:w * h * 4])
    if depth == 16:                       # grayscale: value, alpha
        la = Image.frombytes("LA", (w, h), raw[:w * h * 2])
        return la.convert("RGBA")
    # Indexed: look each pixel up in the palette. The transparent index is
    # see-through, except on a background layer (which is always solid).
    image = Image.new("RGBA", (w, h))
    lookup = [(0, 0, 0, 0) if (i == transparent_index and not is_background)
              else (palette[i] if i < len(palette) else (0, 0, 0, 255))
              for i in range(256)]
    image.putdata([lookup[b] for b in raw[:w * h]])
    return image
