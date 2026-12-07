"""Instellingen van de server. Overschrijven kan met omgevingsvariabelen.

Voorbeeld (PowerShell): $env:DRONE = "real"; python main.py
"""

import os

DRONE = os.getenv("DRONE", "fake")  # "fake" = nep-drone, "real" = Crazyflie via cflib
RADIO_URI = os.getenv("RADIO_URI", "radio://0/80/2M/E7E7E7E7E7")

SPEED_CM_S = 20  # vliegsnelheid (ook gebruiken in de simulatie!)
TURN_DEG_S = 90  # draaisnelheid
TAKEOFF_CM = 50  # hoogte na "takeoff"
# Startplek zonder laadstation in het level, = DEFAULT_START in world/src/simulate.js
DEFAULT_START_CM = (20.0, 20.0)
POSITION_HZ = 10  # zo vaak per seconde sturen we de positie
WS_PING_S = 2  # zo snel merken we dat een scherm zonder afmelden wegvalt (wifi weg)
