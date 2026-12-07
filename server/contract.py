"""Gedeeld contract (Python-kant). Hou gelijk met shared/src/index.js."""

MAX_HEIGHT_CM = 150
DEFAULT_ZONE_CM = (300, 300)

COMMANDS: dict[str, list[str]] = {
    "takeoff": [],
    "land": [],
    "up": ["cm"],
    "down": ["cm"],
    "forward": ["cm"],
    "back": ["cm"],
    "left": ["cm"],
    "right": ["cm"],
    "turn": ["deg"],
}

# Regels voor ster 2 en 3 van een eigen level ("stars" in het level); de server gebruikt ze niet.
STAR_RULES = ("hoops", "coins", "blocks", "loop")

MESSAGE_TYPES = ("run", "stop", "level", "position", "error", "fleet")
