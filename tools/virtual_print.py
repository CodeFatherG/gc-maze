#!/usr/bin/env python3
"""Slice printed parts and measure the result, before any plastic is spent.

    python3 tools/virtual_print.py PART.stl [PART.stl ...] [--as KIND] [--with MATE.stl]
    python3 tools/virtual_print.py --faults

Each part gets a PASS or FAIL line for every limit that applies to it, with the measured value. --as says what the part is
(sparse-drawer, dense-drawer, sparse-base, dense-base or other) when its file name doesn't. A drawer's clearance is measured
against the pin of the plain base for its kind of maze, and a base's against a sample drawer; --with uses another file.
--faults breaks today's parts on purpose, one fault for each limit, and checks that the limit notices.

Exit status: 0 every limit passed, 1 a limit failed, 2 a part couldn't be checked (this wins over 1).

It runs in the Claude sandbox, which has PrusaSlicer and the Python packages in sandbox/requirements.txt. Elsewhere, put
prusa-slicer on the PATH or name the program in PRUSA_SLICER. CI doesn't run it.

How it measures:
- The slicer runs with the line widths of a Bambu Lab A1 mini. Each line in its G-code is widened to the width its plastic
  makes, which gives the printed shape of each layer. It is not the owner's slicer, so a pass doesn't replace a test print.
- Grooves, walls and the pin are compared with the design's sizes, not with the file, so a slot or a blob in the file is a
  fault. A maze that is perfect but wrong can't be noticed: the file doesn't say which maze was meant.
- A bridge's length at a point is the shortest straight line through it with support at both ends, out of 36 directions
  5 degrees apart. Where there is none, the underside is a ledge. Patches under 0.1 mm2 are left out.
- Thin details are measured on the file: PrusaSlicer prints some that the owner's printer doesn't.
"""
import argparse
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict
from multiprocessing import Pool
from pathlib import Path
from typing import NamedTuple

import numpy as np
import shapely
import trimesh
from shapely import Point, Polygon, box

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / "site" / "fixed_parts"

LAYER = 0.2
BED = 180.0
FILAMENT_AREA = math.pi * (1.75 / 2) ** 2
SLICER_SETTINGS = [
    "--loglevel", "1", "--bed-shape", f"0x0,{BED:g}x0,{BED:g}x{BED:g},0x{BED:g}", "--center", f"{BED / 2:g},{BED / 2:g}",
    "--nozzle-diameter", "0.4", "--filament-diameter", "1.75",
    "--layer-height", f"{LAYER}", "--first-layer-height", f"{LAYER}",
    "--perimeter-generator", "arachne", "--perimeters", "2", "--avoid-crossing-perimeters",
    "--top-solid-layers", "5", "--bottom-solid-layers", "3", "--fill-density", "10%", "--fill-pattern", "gyroid",
    # The line widths of Bambu Studio's 0.20 mm Standard preset for the A1 mini.
    "--extrusion-width", "0.42", "--external-perimeter-extrusion-width", "0.42", "--perimeter-extrusion-width", "0.45",
    "--infill-extrusion-width", "0.45", "--solid-infill-extrusion-width", "0.42", "--top-infill-extrusion-width", "0.42",
    "--first-layer-extrusion-width", "0.5",
    "--skirts", "0", "--brim-width", "0",
    # Follow the part's outline exactly: rounding the paths would show up as plastic in the grooves.
    "--gcode-resolution", "0", "--resolution", "0",
]  # fmt: skip

MIN_CLEARANCE = 0.38
FIRST_LAYER_SQUASH = 0.10  # mm that the first layer spreads into a groove from each edge
MIN_WALL_PRINTED = 99.0
MAX_GROOVE_FILLED = 0.5
MIN_ROOF_COVERED = 99.9
MAX_ROOF_GAP = 0.2
MIN_PIN_PRINTED = 95.0
PIN_TOLERANCE = 0.05
MAX_BRIDGE = 12.0
MAX_LEDGE = 0.7
MAX_SLOPE = 45.5  # degrees from vertical: 45, and half a degree for rounding
MAX_STEEP_AREA = 0.05
MIN_DETAIL = 0.8
DETAIL_LAYERS = 3
MAX_THIN_CORNER = 0.5  # mm2: a sharp corner leaves a remnant this small,
MAX_CORNER_FILL = 0.5  # and as it comes to a point, it fills less than this share of the rectangle round it; a fin fills it all

SMALLEST_PATCH = 0.1
SMALLEST_DETAIL = 0.04  # mm2: about a 0.2 mm square, which is less than a printed line, so nobody would miss it
SLIVER = 0.03  # mm: remnants thinner than this come from rounding curves, not from the part
ROUNDING = 1e-3
NOTHING = Polygon()


class Maze(NamedTuple):
    """One kind of maze, with the sizes in src/domain/drawer-production/drawer.ts and maze-design/grid.ts."""

    cols: int
    rows: int
    pitch: float
    groove: float
    depth: float
    pin: float
    pin_round: bool
    pin_height: float
    base: Path
    drawer: Path


MAZES = {
    "sparse": Maze(5, 15, 6.0, 4.0, 2.2, 3.4, True, 1.9, PARTS / "2_Box_base.stl",
                   ROOT / "test" / "fixtures" / "reference" / "3_Card_drawer_seed70.stl"),
    "dense": Maze(7, 22, 4.0, 2.45, 1.6, 1.85, False, 1.2, PARTS / "2_Box_base_dense.stl",
                  ROOT / "tools" / "samples" / "dense-drawer-seed70.stl"),
}  # fmt: skip
FLOOR = 2.4  # the top of the base's floor, where the pin starts
PIN_Y = 7.0  # from the front of the box; also the first row of grooves, from the front of the drawer's panel
PULL_TAB = 4.0  # how far the drawer's tab sticks out in front of its panel
DRAWER_SIZE = (97.0, 99.5)
BASE_SIZE = (97.0, 100.0)
KINDS = ("sparse-drawer", "dense-drawer", "sparse-base", "dense-base", "other")


class CantCheck(Exception):
    """The part can't be measured, so it neither passes nor fails."""


class Result(NamedTuple):
    limit: str
    passed: bool
    measured: str
    needed: str
    where: str = ""


# ---- shapes
def polygons(shape):
    return [p for p in shapely.get_parts(shape) if p.geom_type == "Polygon" and not p.is_empty]


def widest(shape):
    """The diameter of the largest circle that fits in a shape."""
    return max((2 * shapely.maximum_inscribed_circle(p, 0.005).length for p in polygons(shape)), default=0.0)


def at(x, y, z):
    return f"x {x:.1f}, y {y:.1f}, z {z:.1f}"


def at_shape(shape, z):
    spot = shape.representative_point()
    return at(spot.x, spot.y, z)


class Part:
    """A part's file, with its lowest corner at the origin."""

    def __init__(self, path):
        self.path = Path(path)
        if not self.path.is_file():
            raise CantCheck("there is no such file")
        try:
            self.mesh = trimesh.load(self.path, file_type="stl", force="mesh")
        except Exception as error:  # trimesh raises many kinds, and their messages are about its own workings
            raise CantCheck("it is damaged, or isn't an STL") from error
        if len(self.mesh.faces) == 0:
            raise CantCheck("it is damaged, or isn't an STL: it has no triangles")
        if not self.mesh.is_volume:
            raise CantCheck("its mesh isn't one closed, sound surface")
        self.mesh.apply_translation(-self.mesh.bounds[0])
        self.size = self.mesh.extents
        if max(self.size[:2]) > BED:  # the slicer would print off the edge without a word
            raise CantCheck(f"it is {self.size[0]:.0f} x {self.size[1]:.0f} mm, too big for the {BED:g} mm bed")
        self._sections = {}

    def section(self, z):
        """The solid part of the file at a height."""
        key = round(z, 4)
        if key not in self._sections:
            shape = NOTHING
            cut = self.mesh.section(plane_origin=[0, 0, z], plane_normal=[0, 0, 1]) if 0 < z < self.size[2] else None
            if cut is not None:
                rings = [Polygon(ring[:, :2]).buffer(0) for ring in cut.discrete if len(ring) > 3]
                for ring in sorted(rings, key=lambda ring: -ring.area):
                    shape = shape.symmetric_difference(ring)  # a ring inside another is a hole
            self._sections[key] = shape
        return self._sections[key]

    def layer_heights(self):
        return [round((i + 1) * LAYER, 3) for i in range(max(1, math.ceil(self.size[2] / LAYER - 0.5)))]


# ---- slicing
def find_slicer():
    slicer = shutil.which(os.environ.get("PRUSA_SLICER", "prusa-slicer"))
    if slicer is None:
        raise CantCheck("the slicer is missing. Rebuild the Claude sandbox (docker compose build), or name PrusaSlicer in PRUSA_SLICER")
    return slicer


class Print:
    """What the slicer would print of a part: the plastic in each layer, in the part's own frame."""

    def __init__(self, part):
        with tempfile.TemporaryDirectory(prefix="virtual-print-") as folder:
            gcode = Path(folder) / "part.gcode"
            command = [find_slicer(), "--export-gcode", *SLICER_SETTINGS, "-o", str(gcode), str(part.path.resolve())]
            done = subprocess.run(command, capture_output=True, text=True, errors="replace")
            if done.returncode != 0 or not gcode.exists():
                said = (done.stderr.strip() or done.stdout.strip() or f"exit status {done.returncode}").splitlines()
                raise CantCheck(f"the slicer failed: {said[-1]}")
            self.lines = read_gcode(gcode)
        self.origin = (BED / 2 - part.size[0] / 2, BED / 2 - part.size[1] / 2)
        self.heights = sorted(self.lines)
        if not self.heights:
            raise CantCheck("the slicer printed nothing")

    def layer(self, z, near=None):
        """The plastic in the layer whose top is at `z`; with `near`, only the lines close to that box."""
        lines = np.array(self.lines.get(round(z, 3), []))
        if not len(lines):
            return NOTHING
        ends = lines[:, :4].reshape(-1, 2, 2) - np.array(self.origin)
        width = lines[:, 4]
        if near is not None:
            x0, y0, x1, y1 = near
            low, high = ends.min(axis=1), ends.max(axis=1)
            keep = (high[:, 0] > x0 - 1) & (low[:, 0] < x1 + 1) & (high[:, 1] > y0 - 1) & (low[:, 1] < y1 + 1)
            ends, width = ends[keep], width[keep]
        return shapely.union_all(shapely.buffer(shapely.linestrings(ends), width / 2, quad_segs=8))


def read_gcode(path):
    """G-code -> for each layer's top, its printed lines as (x0, y0, x1, y1, width)."""
    layers = defaultdict(list)
    z = height = x = y = e = 0.0
    kind = ""
    with open(path) as gcode:
        for line in gcode:
            if line.startswith(";Z:"):
                z = float(line[3:])
            elif line.startswith(";HEIGHT:"):
                height = float(line[8:])
            elif line.startswith(";TYPE:"):
                kind = line[6:].strip()
            elif line.startswith("G92"):
                reset = re.search(r"E(-?[\d.]+)", line)
                e = float(reset[1]) if reset else e
            elif line.startswith("G1 "):
                words = {word[0]: float(word[1:]) for word in line.split(";")[0].split()[1:]}
                to_x, to_y, to_e = words.get("X", x), words.get("Y", y), words.get("E", e)
                length = math.hypot(to_x - x, to_y - y)
                if to_e > e and length > 1e-6:
                    area = (to_e - e) * FILAMENT_AREA / length
                    if kind in ("Bridge infill", "Overhang perimeter"):
                        width = 2 * math.sqrt(area / math.pi)  # hangs in the air, so it stays round
                    else:
                        width = area / height + height * (1 - math.pi / 4)  # flat, with round sides
                    layers[round(z, 3)].append((x, y, to_x, to_y, width))
                x, y, e = to_x, to_y, to_e
    return layers


# ---- the grooves, and the pin that follows them
class Grooves:
    """The steps between a drawer's positions, each one a groove or a wall, as the design draws them."""

    def __init__(self, part, maze):
        self.maze = maze
        solid = part.section(maze.depth / 2)
        shapely.prepare(solid)
        across, along = maze.pitch - maze.groove, maze.groove

        def spot(col, row):
            return (part.size[0] / 2 - (col - maze.cols // 2) * maze.pitch, PULL_TAB + PIN_Y + row * maze.pitch)

        self.steps, self.walls = [], []
        open_to = defaultdict(list)  # position -> the positions beside it that a groove leads to
        for col in range(maze.cols):
            for row in range(maze.rows):
                a = spot(col, row)
                for d_col, d_row in ((1, 0), (0, 1)):
                    if col + d_col >= maze.cols or row + d_row >= maze.rows:
                        continue
                    b = spot(col + d_col, row + d_row)
                    x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                    w, h = (across, along) if d_col else (along, across)
                    wall = box(x - w / 2, y - h / 2, x + w / 2, y + h / 2)
                    if solid.intersection(wall).area >= wall.area / 2:
                        self.walls.append(wall)
                    else:
                        self.steps.append((a, b))
                        here, beside = (col, row), (col + d_col, row + d_row)
                        open_to[here].append(beside)
                        open_to[beside].append(here)
        exits = []
        for col in range(maze.cols):
            a = spot(col, maze.rows - 1)
            way_out = box(a[0] - along / 2, a[1] + along / 2, a[0] + along / 2, part.size[1])
            if solid.intersection(way_out).area < way_out.area / 2:
                exits.append((a, (a[0], part.size[1])))
        want = maze.cols * maze.rows - 1
        if len(self.steps) != want or len(exits) != 1:
            raise CantCheck(f"its grooves don't make a maze of this kind: {len(self.steps)} open steps and {len(exits)} exits, not {want} and 1")
        reached, waiting = {(0, 0)}, [(0, 0)]
        while waiting:
            for spot_beside in open_to[waiting.pop()]:
                if spot_beside not in reached:
                    reached.add(spot_beside)
                    waiting.append(spot_beside)
        if len(reached) != maze.cols * maze.rows:
            raise CantCheck("its grooves don't make a maze: some positions can't be reached from the others")
        self.steps += exits
        # Only as far as the drawer goes: past its back edge there is nothing to print.
        self.area = shapely.union_all([self.swept(step, maze.groove / 2) for step in self.steps]).intersection(
            box(0, 0, part.size[0], part.size[1]))

    @staticmethod
    def swept(step, reach):
        """Where a square goes when its middle moves along a step; `reach` is half its side."""
        (ax, ay), (bx, by) = step
        return box(min(ax, bx) - reach, min(ay, by) - reach, max(ax, bx) + reach, max(ay, by) + reach)

    def tightest(self, plastic):
        """The widest square that goes through every step, and where it is held up."""
        shapely.prepare(plastic)
        side, spot = math.inf, None
        for step in self.steps:
            nearby = plastic.intersection(self.swept(step, self.maze.groove))
            low, high = 0.0, self.maze.groove
            while high - low > 2e-4:
                reach = (low + high) / 2
                if nearby.intersection(self.swept(step, reach)).area > ROUNDING:
                    high = reach
                else:
                    low = reach
            if 2 * low < side:
                side, spot = 2 * low, ((step[0][0] + step[1][0]) / 2, (step[0][1] + step[1][1]) / 2)
        return side, spot


class Pin:
    """The printed pin of a base."""

    def __init__(self, part, printed, maze):
        x, y, reach = part.size[0] / 2, PIN_Y, maze.pin / 2
        design = Point(x, y).buffer(reach, quad_segs=12) if maze.pin_round else box(x - reach, y - reach, x + reach, y + reach)
        around = (x - maze.pitch / 2, y - maze.pitch / 2, x + maze.pitch / 2, y + maze.pitch / 2)
        top = FLOOR + maze.pin_height
        if not part.section(FLOOR + LAYER / 2).intersects(design):
            raise CantCheck(f"it has no pin for this kind of maze at {at(x, y, FLOOR)}")
        self.sizes, self.shares = [], []
        self.top = max((z for z in printed.heights if not printed.layer(z, near=around).intersection(design).is_empty), default=0.0)
        last_layer = math.floor(top / LAYER + 0.5 + ROUNDING) * LAYER  # a top halfway through a layer still prints it
        self.right_height = abs(self.top - last_layer) < ROUNDING
        for z in printed.heights:
            if FLOOR + ROUNDING < z <= last_layer + ROUNDING:
                plastic = printed.layer(z, near=around).intersection(box(*around))
                x0, y0, x1, y1 = plastic.bounds if not plastic.is_empty else (0, 0, 0, 0)
                self.sizes += [(x1 - x0, z), (y1 - y0, z)]
                self.shares.append((100 * plastic.intersection(design).area / design.area, z))
        self.width = max(size for size, _ in self.sizes)
        self.spot = (x, y)


def clearance_results(grooves, drawer_print, pin):
    results = []
    first, *above = [z for z in drawer_print.heights if z <= grooves.maze.depth + ROUNDING]
    for name, layers, squash in (("Clearance, first layer", [first], 2 * FIRST_LAYER_SQUASH), ("Clearance above it", above, 0.0)):
        (side, spot), z = min(((grooves.tightest(drawer_print.layer(z)), z) for z in layers), key=lambda found: found[0][0])
        gap = side - squash - pin.width
        results.append(Result(name, gap >= MIN_CLEARANCE, f"{gap:.3f} mm", f"at least {MIN_CLEARANCE} mm", f"in the drawer at {at(*spot, z)}"))
    return results


def drawer_results(part, printed, grooves):
    maze = grooves.maze
    in_grooves = [z for z in printed.heights if z <= maze.depth + ROUNDING]
    walls, filled = [], []
    for z in in_grooves:
        plastic = printed.layer(z)
        shares = 100 * shapely.area(shapely.intersection(plastic, np.array(grooves.walls))) / shapely.area(np.array(grooves.walls))
        worst = int(shares.argmin())
        walls.append((shares[worst], at_shape(grooves.walls[worst], z)))
        if z > in_grooves[0]:
            blob = plastic.intersection(grooves.area)
            filled.append((100 * blob.area / grooves.area.area, at_shape(max(polygons(blob), key=lambda p: p.area), z) if polygons(blob) else ""))
    share, spot = min(walls)
    results = [Result("Maze walls printed", bool(share >= MIN_WALL_PRINTED), f"{share:.1f}%", f"at least {MIN_WALL_PRINTED:g}%", spot)]
    share, spot = max(filled)
    results.append(Result("Grooves filled", share < MAX_GROOVE_FILLED, f"{share:.3f}%", f"under {MAX_GROOVE_FILLED}%", spot))

    above = [z for z in printed.heights if z > maze.depth + ROUNDING]
    needed = f"over 50%, then at least {MIN_ROOF_COVERED}% with no gap over {MAX_ROOF_GAP} mm"
    if len(above) < 2:
        return [*results, Result("Groove roof", False, f"layers printed over the grooves: {len(above)}", needed)]
    first, second = above[:2]
    begun = 100 * printed.layer(first).intersection(grooves.area).area / grooves.area.area
    open_roof = grooves.area.difference(printed.layer(second))
    covered = 100 - 100 * open_roof.area / grooves.area.area
    gap = widest(open_roof)
    results.append(Result(
        "Groove roof", begun > 50 and covered >= MIN_ROOF_COVERED and gap <= MAX_ROOF_GAP,
        f"{begun:.0f}% of the first layer at z {first:g}, {covered:.2f}% of the next, widest gap {gap:.2f} mm",
        needed,
        at_shape(max(polygons(open_roof), key=lambda p: p.area), second) if polygons(open_roof) else "",
    ))
    return results


def pin_results(pin, maze):
    share, z = min(pin.shares)
    size, size_z = max(pin.sizes, key=lambda found: abs(found[0] - maze.pin))
    return [
        Result("Pin area printed", share >= MIN_PIN_PRINTED, f"{share:.1f}%", f"at least {MIN_PIN_PRINTED:g}%", at(*pin.spot, z)),
        Result("Pin size", abs(size - maze.pin) <= PIN_TOLERANCE and pin.right_height, f"{size:.3f} mm wide, up to z {pin.top:g}",
               f"{maze.pin} mm, within {PIN_TOLERANCE} mm, up to z {FLOOR + maze.pin_height:g}", at(*pin.spot, size_z if pin.right_height else pin.top)),
    ]


# ---- limits for every part
def bridge_lengths(patch, support, points, angles):
    """For each point, the shortest straight line through it, inside the patch, with support at both ends; inf if none."""
    best = np.full(len(points), np.inf)
    rings = [np.asarray(ring.coords)[:, :2] for ring in (patch.exterior, *patch.interiors)]
    a = np.concatenate([ring[:-1] for ring in rings])
    side = np.concatenate([np.diff(ring, axis=0) for ring in rings])
    for angle in angles:
        way = np.array([math.cos(math.radians(angle)), math.sin(math.radians(angle))])
        for few in np.array_split(np.arange(len(points)), len(points) * len(a) // 2_000_000 + 1):
            # Where the line through each point crosses each side of the outline: how far along the line, and along the side.
            to = a[None] - points[few][:, None]
            slant = way[0] * side[:, 1] - way[1] * side[:, 0]
            with np.errstate(divide="ignore", invalid="ignore"):
                along = (to[..., 0] * side[:, 1] - to[..., 1] * side[:, 0]) / slant
                share = (to[..., 0] * way[1] - to[..., 1] * way[0]) / slant
            crosses = (share >= -1e-9) & (share <= 1 + 1e-9)
            ahead = np.where(crosses & (along > 0), along, np.inf).min(axis=1)
            behind = np.where(crosses & (along < 0), -along, np.inf).min(axis=1)
            whole = np.isfinite(ahead) & np.isfinite(behind)
            few, ahead, behind = few[whole], ahead[whole], behind[whole]
            start = points[few] - (behind + 0.02)[:, None] * way
            end = points[few] + (ahead + 0.02)[:, None] * way
            held = shapely.dwithin(support, shapely.points(start), 0.02) & shapely.dwithin(support, shapely.points(end), 0.02)
            best[few[held]] = np.minimum(best[few[held]], (ahead + behind)[held])
    return best


def worst_bridge_lengths(patch, support, points):
    """
    bridge_lengths in all 36 directions, for every point that could be the longest. Trying more directions only shortens a
    point's bridge, so a point already shorter than the longest finished one can stop early.
    """
    lengths = bridge_lengths(patch, support, points, (0, 90))
    longest = 0.0
    order = np.argsort(-lengths, kind="stable")
    for i in range(0, len(order), 250):
        few = order[i:i + 250]
        few = few[lengths[few] > longest]
        if not len(few):
            break
        rest = bridge_lengths(patch, support, points[few], [a for a in range(5, 180, 5) if a != 90])
        lengths[few] = np.minimum(lengths[few], rest)
        done = lengths[few][np.isfinite(lengths[few])]
        longest = max(longest, done.max(initial=0.0))
    return lengths


def underside_results(part):
    """Bridges and ledges: flat undersides above the bed."""
    triangles = part.mesh.triangles
    flat = (part.mesh.face_normals[:, 2] < -0.9998) & (triangles[:, :, 2].min(axis=1) > 0.05)
    by_height = defaultdict(list)
    for triangle in triangles[flat]:
        by_height[round(float(triangle[0, 2]), 2)].append(Polygon(triangle[:, :2]))
    bridge, ledge = (0.0, ""), (0.0, "")
    for z, faces in by_height.items():
        support = part.section(z - 0.03)
        shapely.prepare(support)
        for patch in polygons(shapely.union_all(faces).difference(support)):
            inside = patch.buffer(-0.01)
            if patch.area < SMALLEST_PATCH or inside.is_empty:
                continue
            # The outline as well as a grid: a ledge is deepest at its edge, which a grid alone would miss.
            x0, y0, x1, y1 = inside.bounds
            step = max(0.2, math.sqrt((x1 - x0) * (y1 - y0) / 4000))
            grid = np.stack(np.meshgrid(np.arange(x0 + step / 2, x1, step), np.arange(y0 + step / 2, y1, step)), axis=-1).reshape(-1, 2)
            grid = grid[shapely.contains_xy(inside, grid[:, 0], grid[:, 1])]
            edge = shapely.get_coordinates(shapely.segmentize(inside.boundary, max(0.1, inside.length / 3000)))
            points = np.concatenate([grid, edge])
            lengths = worst_bridge_lengths(patch, support, points)
            held = np.isfinite(lengths)
            if held.any():
                worst = np.where(held, lengths, 0).argmax()
                bridge = max(bridge, (float(lengths[worst]), at(*points[worst], z)))
            if not held.all():
                gaps = np.full(len(points), np.inf) if support.is_empty else shapely.distance(support, shapely.points(points))
                depths = np.where(held, 0, gaps + 0.01)
                ledge = max(ledge, (float(depths.max()), at(*points[depths.argmax()], z)))
    return [
        Result("Bridges", bridge[0] <= MAX_BRIDGE + ROUNDING, f"longest {bridge[0]:.2f} mm", f"at most {MAX_BRIDGE:g} mm", bridge[1]),
        Result("Ledges", ledge[0] <= MAX_LEDGE + ROUNDING, f"deepest {ledge[0]:.2f} mm" if math.isfinite(ledge[0]) else "nothing under it", f"at most {MAX_LEDGE} mm", ledge[1]),
    ]


def slope_result(part):
    down = -part.mesh.face_normals[:, 2]
    lean = np.degrees(np.arcsin(np.clip(down, 0, 1)))
    steep = (lean > MAX_SLOPE) & (down < 0.9998) & (part.mesh.triangles[:, :, 2].max(axis=1) > 0.05)
    area = float(part.mesh.area_faces[steep].sum())
    spot = at(*part.mesh.triangles_center[steep][part.mesh.area_faces[steep].argmax()]) if steep.any() else ""
    return Result("Slopes", area <= MAX_STEEP_AREA, f"{area:.2f} mm2 past 45 degrees from vertical", f"at most {MAX_STEEP_AREA} mm2", spot)


def can_ignore(piece):
    """Whether a thin remnant can be ignored: it is the tip of a corner, or too small to matter whatever its shape."""
    fill = piece.area / piece.minimum_rotated_rectangle.area
    return piece.area <= SMALLEST_DETAIL or (piece.area <= MAX_THIN_CORNER and fill <= MAX_CORNER_FILL)


def thin_result(part):
    """Details narrower than a printed wall, through enough layers in a row to be more than engraving."""
    reach = MIN_DETAIL / 2 - 0.005
    thin, alone = [], []
    heights = [z - LAYER / 2 for z in part.layer_heights()]
    for z in heights:
        solid = part.section(z)
        core = solid.buffer(-reach)
        shapely.prepare(core)
        rest = solid.difference(core.buffer(reach + 0.005, quad_segs=16))
        thin.append([p for p in polygons(rest) if not p.buffer(-SLIVER / 2).is_empty and not can_ignore(p)])
        alone.append([p for p in polygons(solid) if not p.intersects(core)])
    worst = (0.0, 0.0, "")
    for layers in (thin, alone):
        # Follow each piece up through the layers. It may lean, so it only has to be near itself in the next one.
        chains = []  # for each layer, its pieces with the smallest area of the last few layers they go through
        for i, pieces in enumerate(layers):
            chains.append([])
            for piece in pieces:
                below = [areas for lower, areas in chains[i - 1] if lower.dwithin(piece, LAYER)] if i else []
                runs = [[*areas[1 - DETAIL_LAYERS:], piece.area] for areas in below] or [[piece.area]]
                run = max(runs, key=lambda areas: (len(areas), min(areas)))
                chains[i].append((piece, run))
                if len(run) == DETAIL_LAYERS and min(run) > worst[0]:
                    worst = (min(run), widest(piece), at_shape(piece, heights[i]))
    area, width, spot = worst
    return Result("Thin details", area == 0, f"one {width:.2f} mm wide" if area else "none", f"none under {MIN_DETAIL} mm wide", spot)


# ---- one part
def kind_of(path, size, told):
    """What a part is: what the caller said, or what its file name says."""
    if told:
        return told
    name = Path(path).stem.lower()
    maze = "dense" if "dense" in name else "sparse" if "sparse" in name else None
    if "drawer" in name:
        if maze:
            return f"{maze}-drawer"
        raise CantCheck("its name doesn't say whether its maze is sparse or dense; add --as sparse-drawer or --as dense-drawer")
    if name.startswith("2_box_base"):
        return f"{maze or 'sparse'}-base"
    for what, outside in (("drawer", DRAWER_SIZE), ("base", BASE_SIZE)):
        if np.allclose(size[:2], outside, atol=0.3):
            raise CantCheck(f"it is the size of a {what}, but its name doesn't say so; add --as, with one of {', '.join(KINDS)}")
    return "other"


def check(path, told=None, mate=None):
    """-> (what the part was checked as, its results)"""
    find_slicer()
    part = Part(path)
    kind = kind_of(path, part.size, told)
    if mate and kind == "other":
        raise CantCheck("--with needs a drawer or a base")
    printed = Print(part)
    results = []
    if kind != "other":
        maze = MAZES[kind.split("-")[0]]
        is_drawer = kind.endswith("drawer")
        grooves = Grooves(part, maze) if is_drawer else None
        own_pin = None if is_drawer else Pin(part, printed, maze)
        other_path = mate or (maze.base if is_drawer else maze.drawer)
        try:
            other = Part(other_path)
            other_print = Print(other)
            if is_drawer:
                results += clearance_results(grooves, printed, Pin(other, other_print, maze))
            else:
                results += clearance_results(Grooves(other, maze), other_print, own_pin)
        except (CantCheck, OSError) as error:
            raise CantCheck(f"the part it goes with, {other_path}: {error}") from error
        results += drawer_results(part, printed, grooves) if is_drawer else pin_results(own_pin, maze)
    return kind, [*results, *underside_results(part), slope_result(part), thin_result(part)]


def try_check(job):
    try:
        return (*check(*job), None)
    except CantCheck as error:
        return None, [], str(error)
    except Exception as error:  # one odd part must not stop the others from being checked
        return None, [], f"measuring it went wrong: {type(error).__name__}: {error}"


def check_all(jobs):
    """Check several parts at once, in order."""
    with Pool(min(4, os.cpu_count() or 1, len(jobs))) as pool:
        yield from pool.imap(try_check, jobs)


def report(paths, told, mate):
    status = 0
    for path, (kind, results, problem) in zip(paths, check_all([(path, told, mate) for path in paths])):
        if problem:
            print(f"{path}\n  CAN'T CHECK  {problem}", flush=True)
            status = 2
            continue
        print(f"{path}, checked as: {kind}{' (no maze limits were checked)' if kind == 'other' else ''}")
        for result in results:
            where = "" if result.passed or not result.where else f"; {result.where}"
            print(f"  {'PASS' if result.passed else 'FAIL'}  {result.limit}: {result.measured} ({result.needed}){where}", flush=True)
            if not result.passed:
                status = max(status, 1)
    return status


# ---- the fault run
def block(x0, y0, z0, x1, y1, z1):
    return trimesh.creation.box(bounds=[[x0, y0, z0], [x1, y1, z1]])


def add(*parts):
    return trimesh.boolean.union(parts, engine="manifold")


def cut(part, *tools):
    return trimesh.boolean.difference([part, *tools], engine="manifold")


def cut_off(drawer, grooves):
    """A drawer with as many open steps as a maze has, but one position closed in: a dead end's groove filled, a wall opened."""
    maze = grooves.maze
    ends = [end for step in grooves.steps for end in step]
    a, b = next(step for step in grooves.steps[:-1] if ends.count(step[0]) == 1 or ends.count(step[1]) == 1)
    dead_end = a if ends.count(a) == 1 else b
    x, y, half = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, maze.groove / 2
    far = [wall for wall in grooves.walls if wall.distance(Point(dead_end)) > maze.pitch]
    return cut(add(drawer, block(x - half, y - half, 0, x + half, y + half, maze.depth + 0.1)),
               *[block(*far[0].bounds[:2], -1, *far[0].bounds[2:], maze.depth)])


def faulty_parts():
    """-> (what is wrong, the shape, what to check it as, the limit that must fail) for each fault"""
    for name, maze in MAZES.items():
        base, drawer = Part(maze.base).mesh, Part(maze.drawer)
        grooves = Grooves(drawer, maze)
        x, y, half = base.extents[0] / 2, PIN_Y, maze.pin / 2
        top = FLOOR + maze.pin_height
        wide = half + 0.15
        yield f"{name} pin 0.3 mm too wide", add(base, block(x - wide, y - wide, FLOOR - 1, x + wide, y + wide, top)), f"{name}-base", "Clearance, first layer"
        yield f"{name} pin 0.5 mm too wide", add(base, block(x - half - 0.25, y - half - 0.25, FLOOR - 1, x + half + 0.25, y + half + 0.25, top)), f"{name}-base", "Clearance above it"
        # Under the clearance limits, a pin that is too thin only gains room: its size has to be a limit of its own.
        ring = cut(block(x - 2.5, y - 2.5, FLOOR, x + 2.5, y + 2.5, top + 1), block(x - half + 0.1, y - half + 0.1, FLOOR - 1, x + half - 0.1, y + half - 0.1, top + 2))
        yield f"{name} pin 0.2 mm too thin", cut(base, ring), f"{name}-base", "Pin size"
        yield f"{name} pin 0.6 mm too tall", add(base, block(x - 0.5, y - 0.5, FLOOR, x + 0.5, y + 0.5, top + 0.6)), f"{name}-base", "Pin size"
        yield f"{name} pin 0.2 mm too short", cut(base, block(x - 3, y - 3, top - 0.2, x + 3, y + 3, top + 1)), f"{name}-base", "Pin size"
        yield f"{name} pin with a 0.4 mm wider last layer", add(base, block(x - half - 0.2, y - half - 0.2, top - 0.15, x + half + 0.2, y + half + 0.2, top)), f"{name}-base", "Pin size"
        yield f"{name} pin with a slot in it", cut(base, block(x - 0.25, y - 5, FLOOR + 0.4, x + 0.25, y + 5, top + 1)), f"{name}-base", "Pin area printed"

        middles = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in grooves.steps[:-1]]
        blobs = [block(cx - 0.6, cy - 0.6, 0, cx + 0.6, cy + 0.6, maze.depth + 0.1) for cx, cy in middles[:: len(middles) // 12]]
        yield f"{name} drawer with one blob in a groove", add(drawer.mesh, blobs[0]), f"{name}-drawer", "Clearance above it"
        yield f"{name} drawer with a dozen blobs in its grooves", add(drawer.mesh, *blobs), f"{name}-drawer", "Grooves filled"
        yield f"{name} drawer with nothing over its grooves", cut(drawer.mesh, block(-1, -1, maze.depth, 200, 200, 9)), f"{name}-drawer", "Groove roof"
        wall = grooves.walls[len(grooves.walls) // 2].centroid
        yield f"{name} drawer with a slot through the middle of a wall", cut(drawer.mesh, block(wall.x - 0.25, wall.y - 2.5, -1, wall.x + 0.25, wall.y + 2.5, maze.depth)), f"{name}-drawer", "Maze walls printed"
        cx, cy = middles[len(middles) // 2]
        yield f"{name} drawer with a 1 mm hole in a groove's roof", cut(drawer.mesh, block(cx - 0.5, cy - 0.5, -1, cx + 0.5, cy + 0.5, 9)), f"{name}-drawer", "Groove roof"
        yield f"{name} drawer with one position cut off and a wall opened", cut_off(drawer.mesh, grooves), f"{name}-drawer", "can't check"
        raised = shapely.get_parts(grooves.area.buffer(-0.01))
        yield f"{name} drawer with its grooves 0.2 mm too deep", cut(drawer.mesh, *[trimesh.creation.extrude_polygon(p, maze.depth + 0.21) for p in raised]), f"{name}-drawer", "Groove roof"

    slab = block(0, 0, 0, 30, 20, 2)
    yield "a 13 mm bridge", add(block(0, 0, 0, 4, 10, 6), block(17, 0, 0, 21, 10, 6), block(0, 0, 6, 21, 10, 8), block(0, 0, 5, 4, 10, 7)), "other", "Bridges"
    yield "a 0.8 mm ledge", add(block(0, 0, 0, 10, 10, 6), block(0, 0, 5.9, 10.8, 10, 8)), "other", "Ledges"
    yield "a block floating above the rest", add(slab, block(5, 5, 4, 15, 15, 6)), "other", "Ledges"
    lean = 6 * math.tan(math.radians(50))
    wedge = trimesh.convex.convex_hull([[px, py, pz] for py in (5, 15) for px, pz in ((8, 1), (14, 1), (8 + lean, 8), (14 + lean, 8), (8, 2), (14, 2))])
    yield "a slope 50 degrees from vertical", add(slab, wedge), "other", "Slopes"
    yield "a 0.6 mm wall", add(slab, block(5, 9.7, 1.9, 25, 10.3, 6)), "other", "Thin details"
    yield "a 0.2 mm fin on the side of a block", add(block(0, 0, 0, 20, 10, 8), block(2, 9.9, 0, 2.2, 25, 6)), "other", "Thin details"
    yield "a 0.2 mm fin only 1 mm long", add(block(0, 0, 0, 20, 10, 8), block(2, 9.9, 0, 2.2, 11, 6)), "other", "Thin details"
    fin = trimesh.convex.convex_hull([[px, py, pz] for py in (5, 15) for px, pz in ((8, 1.9), (8.4, 1.9), (12.1, 6), (12.5, 6))])
    yield "a 0.4 mm fin leaning 45 degrees", add(slab, fin), "other", "Thin details"
    post = trimesh.creation.cylinder(0.35, 4.1, sections=48)
    post.apply_translation([15, 10, 3.95])
    yield "a 0.7 mm pin", add(slab, post), "other", "Thin details"


def fault_run():
    """Every limit must fail on a part that breaks it, and pass on the part before it was broken."""
    find_slicer()
    missed = 0
    with tempfile.TemporaryDirectory(prefix="virtual-print-faults-") as folder:
        jobs, wanted = [], []
        for name, maze in MAZES.items():
            for path, kind in ((maze.base, f"{name}-base"), (maze.drawer, f"{name}-drawer")):
                jobs.append((path, kind))
                wanted.append((f"unbroken {name} {kind.split('-')[1]}", None))
        for i, (fault, mesh, kind, limit) in enumerate(faulty_parts()):
            path = Path(folder) / f"fault{i}.stl"
            mesh.export(path)
            jobs.append((path, kind))
            wanted.append((fault, limit))
        opened = Path(folder) / "open.stl"
        hole = block(0, 0, 0, 10, 10, 10)
        hole.update_faces(np.arange(len(hole.faces)) > 0)
        hole.export(opened)
        wide = Path(folder) / "wide.stl"
        block(0, 0, 0, BED + 20, 50, 3).export(wide)
        jobs += [(opened, "other"), (wide, "other")]
        wanted += [("a mesh with a triangle missing", "can't check"), ("a part wider than the bed", "can't check")]
        every, tried = set(), set()
        for (fault, limit), (_, results, problem) in zip(wanted, check_all(jobs)):
            failed = {result.limit: result.measured for result in results if not result.passed}
            if limit is None:
                caught, said = not failed and not problem, "passes every limit" if not failed else f"fails {', '.join(failed)}"
            elif limit == "can't check":
                caught, said = problem is not None, "can't be checked" if problem else "was checked"
            else:
                caught, said = limit in failed, f"{limit}: {failed.get(limit, 'passed')}"
                tried.add(limit)
            missed += not caught
            print(f"{'CAUGHT' if caught and limit else 'OK    ' if caught else 'MISSED'}  {fault}: {problem or said}", flush=True)
            every.update(result.limit for result in results)
    for limit in sorted(every - tried):
        print(f"MISSED  no fault tries {limit}")
        missed += 1
    print(f"{missed} missed" if missed else "Every fault was caught.")
    return 1 if missed else 0


def main():
    parser = argparse.ArgumentParser(description="Slice printed parts and measure the result against the print limits.")
    parser.add_argument("parts", nargs="*", metavar="PART.stl")
    parser.add_argument("--as", dest="kind", choices=KINDS, help="what the parts are, when their names don't say")
    parser.add_argument("--with", dest="mate", metavar="MATE.stl", help="the base for a drawer's clearance, or the drawer for a base's")
    parser.add_argument("--faults", action="store_true", help="check that every limit notices a broken part")
    args = parser.parse_args()
    if args.faults == bool(args.parts) or (args.faults and (args.kind or args.mate)):
        parser.error("give one or more parts, or --faults alone")
    try:
        return fault_run() if args.faults else report(args.parts, args.kind, args.mate)
    except CantCheck as error:
        print(error, file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
