"""Issue #5: een programma controleren vóór de drone vertrekt.

Rekent het hele pad door, net zoals simulate() in world/src/simulate.js, en weigert het als de drone
ergens te hoog, onder de grond of buiten de vliegzone zou komen.
Coördinaten van het level: zone van (0, 0) tot (breedte, diepte), de drone start op het laadstation.
"""

import math

import config
from contract import COMMANDS, DEFAULT_ZONE_CM, MAX_HEIGHT_CM
from obstacles import first_hazard

MARGIN_CM = 0.01  # afrondingsfoutjes (bv. cos 90° ≠ precies 0) niet als fout tellen


def _is_number(value) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool) and math.isfinite(value)


def zone_of(level: dict | None) -> tuple[float, float]:
    zone = (level or {}).get("zone")
    if isinstance(zone, list | tuple) and len(zone) == 2 and all(map(_is_number, zone)):
        return float(zone[0]), float(zone[1])
    return DEFAULT_ZONE_CM


def blocked_direction(motion, ranges_cm: dict) -> str | None:
    """Naam van de richting waarin de drone beweegt en een obstakel te dichtbij ziet, anders None.

    `motion` = (vooruit, links, omhoog) van de lopende beweging, `ranges_cm` = Multi-ranger
    {"front", "back", "left", "right", "up"} in cm (None = niets gezien). Enkel de bewegingsrichting
    telt, anders zou opstijgen naast een muur al een noodstop geven.
    """
    forward, left, up = motion
    for name, moving in (
        ("front", forward > 0),
        ("back", forward < 0),
        ("left", left > 0),
        ("right", left < 0),
        ("up", up > 0),
    ):
        seen = ranges_cm.get(name)
        if moving and seen is not None and seen < config.MIN_CLEARANCE_CM:
            return name
    return None


def start_of(level: dict | None) -> tuple[float, float]:
    """Startplek van de drone: het laadstation in het level, anders de standaardplek."""
    items = (level or {}).get("items")
    for item in items if isinstance(items, list) else []:
        if isinstance(item, dict) and item.get("type") == "charger":
            if _is_number(item.get("x")) and _is_number(item.get("y")):
                return float(item["x"]), float(item["y"])
    return config.DEFAULT_START_CM


def check_format(commands) -> list[str]:
    """Zelfde controle als validateCommands() in shared/src/index.js."""
    if not isinstance(commands, list):
        return ["Commando's moeten een lijst zijn"]
    errors = []
    for i, command in enumerate(commands, start=1):
        name = command.get("cmd") if isinstance(command, dict) else None
        if name not in COMMANDS:
            errors.append(f'Stap {i}: onbekend commando "{name}"')
            continue
        for param in COMMANDS[name]:
            if not _is_number(command.get(param)):
                errors.append(f'Stap {i} ({name}): "{param}" moet een getal zijn')
    return errors


def validate(commands, level: dict | None = None, here=(0.0, 0.0, 0.0)) -> list[str]:
    """Geeft een lijst met fouten terug. Leeg = veilig om te vliegen.

    `here` = (x, y, yaw) van de drone nu, t.o.v. de startplek. Op de grond is dat altijd de
    start (issue #63, reset_pose). Hangt hij nog in de lucht, dan rekenen we vanaf waar hij is.
    """
    errors = check_format(commands)
    if errors:
        return errors

    width, depth = zone_of(level)
    start_x, start_y = start_of(level)
    x, y, yaw = start_x + here[0], start_y + here[1], here[2]
    z, flying = 0.0, False

    for i, command in enumerate(commands, start=1):
        name, cm = command["cmd"], command.get("cm", 0)
        before = (x, y, z)
        if name == "takeoff":
            if not flying:
                z, flying = config.TAKEOFF_CM, True
        elif not flying:
            continue  # zoals simulate(): niets beweegt vóór takeoff
        elif name == "land":
            z, flying = 0.0, False
        elif name == "turn":
            if abs(command["deg"]) > config.MAX_TURN_DEG:
                deg = command["deg"]
                return [f"Stap {i} (turn {deg:g}°): maximaal {config.MAX_TURN_DEG}° per draai"]
            yaw += command["deg"]
        else:
            forward = {"forward": cm, "back": -cm}.get(name, 0)
            left = {"left": cm, "right": -cm}.get(name, 0)
            up = {"up": cm, "down": -cm}.get(name, 0)
            a = math.radians(yaw)
            x += forward * math.cos(a) - left * math.sin(a)
            y += forward * math.sin(a) + left * math.cos(a)
            z += up

        step = f"Stap {i} ({name}{f' {cm} cm' if cm else ''})"
        if z > MAX_HEIGHT_CM + MARGIN_CM:
            return [f"{step}: de drone zou {z:.0f} cm hoog vliegen, maximum is {MAX_HEIGHT_CM} cm"]
        if z < -MARGIN_CM:
            return [f"{step}: de drone zou onder de grond vliegen"]
        inside_x = -MARGIN_CM <= x <= width + MARGIN_CM
        inside_y = -MARGIN_CM <= y <= depth + MARGIN_CM
        if not (inside_x and inside_y):
            return [f"{step}: de drone zou buiten de vliegzone vliegen ({x:.0f}, {y:.0f})"]
        hazard = first_hazard(level, before, (x, y, z))
        if hazard:
            hoop = "tegen de rand van een hoepel"
            what = {"lava": "in de lava", "hoop": hoop}.get(hazard, "tegen een muur")
            return [f"{step}: de drone zou {what} vliegen"]
    return []


def flight_seconds(commands: list[dict]) -> float:
    """Schatting hoelang een (geldig) programma vliegt, voor de batterijcheck."""
    seconds, z, flying = 0.0, 0.0, False
    for command in commands:
        name, cm = command["cmd"], abs(command.get("cm", 0))
        if name == "takeoff" and not flying:
            seconds += config.TAKEOFF_CM / config.SPEED_CM_S
            z, flying = config.TAKEOFF_CM, True
        elif not flying or name == "takeoff":
            continue
        elif name == "land":
            seconds += z / config.SPEED_CM_S
            z, flying = 0.0, False
        elif name == "turn":
            seconds += abs(command["deg"]) / config.TURN_DEG_S
        else:
            seconds += cm / config.SPEED_CM_S
            z += {"up": cm, "down": -cm}.get(name, 0)
    if flying:  # geen land-blokje: de server landt zelf (runner.py)
        seconds += z / config.SPEED_CM_S
    return seconds


if __name__ == "__main__":  # zelftest: python safety.py
    near = {"front": 20, "back": 10, "left": None, "right": 500, "up": None}
    assert blocked_direction((50, 0, 0), near) == "front"
    assert blocked_direction((-50, 0, 0), near) == "back"
    assert blocked_direction((0, 50, 0), near) is None  # links ziet niets
    assert blocked_direction((0, -50, 0), near) is None  # rechts is ver weg
    assert blocked_direction((0, 0, 0), near) is None  # stilhangen naast een muur mag
    assert blocked_direction((0, 0, 10), {"up": 25}) == "up"
    print("safety zelftest ok")
