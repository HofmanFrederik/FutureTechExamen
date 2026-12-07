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

MESSAGE_TYPES = ("run", "stop", "level", "position", "error", "fleet")
