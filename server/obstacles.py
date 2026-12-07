"""Muren, lava en hoepelranden uit het level: zelfde regels als simulate() in world/src/simulate.js.

Twee gebruikers:
- safety.validate() weigert een programma dat in lava, een muur of een hoepelrand zou vliegen,
- de nep-drone "ziet" muren zoals het Multi-ranger deck van de echte drone (ranges_at).
Een Multi-ranger kijkt alleen horizontaal en omhoog: lava op de vloer controleren we enkel vooraf.
Coördinaten: level (cm), x vooruit, y links, yaw 0 = +x.
"""

import math

import config


def _num(item: dict, *keys: str) -> bool:
    values = [item.get(k) for k in keys]
    return all(isinstance(v, int | float) and not isinstance(v, bool) for v in values)


def _items(level: dict | None, kind: str, *keys: str) -> list[dict]:
    items = (level or {}).get("items")
    items = items if isinstance(items, list) else []
    return [i for i in items if isinstance(i, dict) and i.get("type") == kind and _num(i, *keys)]


def over_lava(level: dict | None, x: float, y: float) -> bool:
    return any(
        i["x"] <= x <= i["x"] + i["w"] and i["y"] <= y <= i["y"] + i["h"]
        for i in _items(level, "lava", "x", "y", "w", "h")
    )


def in_wall(level: dict | None, x: float, y: float, z: float) -> bool:
    for wall in _items(level, "wall", "x", "y", "w", "h"):
        a = math.radians(wall.get("rot", 0) if _num(wall, "rot") else 0)
        dx, dy = x - wall["x"], y - wall["y"]
        along = dx * math.cos(a) + dy * math.sin(a)  # vanaf het begin van de muur
        across = -dx * math.sin(a) + dy * math.cos(a)  # afstand tot de muur
        high_enough = z <= wall["h"] + config.WALL_TOP_MARGIN_CM
        if abs(across) <= config.WALL_THICKNESS_CM and 0 <= along <= wall["w"] and high_enough:
            return True
    return False


def on_hoop_rim(level: dict | None, x: float, y: float, z: float) -> bool:
    """Een hoepel is een cirkel van drones: te dicht bij de rand = botsing. Het midden mag."""
    for hoop in _items(level, "hoop", "x", "y"):
        a = math.radians(hoop.get("rot", 0) if _num(hoop, "rot") else 0)  # vliegrichting erdoor
        dx, dy = x - hoop["x"], y - hoop["y"]
        through = dx * math.cos(a) + dy * math.sin(a)  # afstand tot het vlak van de hoepel
        side = -dx * math.sin(a) + dy * math.cos(a)
        up = z - (hoop.get("z", 0) if _num(hoop, "z") else 0)
        from_rim = math.hypot(through, math.hypot(side, up) - config.HOOP_RADIUS_CM)
        if from_rim <= config.RING_HIT_CM:
            return True
    return False


def hazard_at(level: dict | None, x: float, y: float, z: float) -> str | None:
    if z < config.LAVA_HIT_Z_CM and over_lava(level, x, y):
        return "lava"
    if on_hoop_rim(level, x, y, z):
        return "hoop"
    return "wall" if in_wall(level, x, y, z) else None


def first_hazard(level: dict | None, start: tuple, end: tuple) -> str | None:
    """Vliegt in een rechte lijn van `start` naar `end` (x, y, z), gemeten elke PATH_STEP_CM."""
    steps = max(1, math.ceil(math.dist(start, end) / config.PATH_STEP_CM))
    for k in range(steps + 1):
        x, y, z = (a + (b - a) * k / steps for a, b in zip(start, end, strict=True))
        found = hazard_at(level, x, y, max(z, 0.0))
        if found:
            return found
    return None


def ranges_at(level: dict | None, x: float, y: float, z: float, yaw: float) -> dict:
    """Wat een Multi-ranger op (x, y, z) zou meten, in cm (None = niets binnen RANGER_MAX_CM)."""
    out: dict[str, float | None] = {"up": None}
    for name, turn in (("front", 0), ("left", 90), ("back", 180), ("right", 270)):
        a = math.radians(yaw + turn)
        out[name] = None
        for d in range(0, config.RANGER_MAX_CM + 1, config.PATH_STEP_CM):
            if in_wall(level, x + d * math.cos(a), y + d * math.sin(a), z):
                out[name] = float(d)
                break
    return out


if __name__ == "__main__":  # zelftest: python obstacles.py
    lvl = {
        "items": [
            {"type": "lava", "x": 100, "y": -10, "w": 50, "h": 20},
            {"type": "wall", "x": 200, "y": -50, "w": 100, "h": 80, "rot": 90},
        ]
    }
    assert over_lava(lvl, 120, 0) and not over_lava(lvl, 90, 0)
    assert first_hazard(lvl, (0, 0, 10), (150, 0, 10)) == "lava"  # laag over lava
    assert first_hazard(lvl, (0, 0, 50), (150, 0, 50)) is None  # hoog genoeg
    assert first_hazard(lvl, (0, 0, 50), (250, 0, 50)) == "wall"
    assert first_hazard(lvl, (0, 0, 100), (250, 0, 100)) is None  # boven de muur
    assert first_hazard(lvl, (120, 0, 50), (120, 0, 0)) == "lava"  # landen op lava
    ring = {"items": [{"type": "hoop", "x": 100, "y": 0, "z": 80, "rot": 0}]}
    assert first_hazard(ring, (0, 0, 80), (200, 0, 80)) is None  # door het midden
    assert first_hazard(ring, (0, 0, 50), (200, 0, 50)) == "hoop"  # 30 cm lager: tegen de rand
    assert first_hazard(ring, (0, 0, 140), (200, 0, 140)) is None  # er ver boven
    r = ranges_at(lvl, 100, 0, 50, 0)
    assert 90 <= r["front"] <= 100 and r["back"] is None and r["left"] is None
    r = ranges_at(lvl, 100, 0, 50, 90)  # gedraaid: de muur staat nu rechts
    assert r["right"] is not None and r["front"] is None
    print("obstacles zelftest ok")
