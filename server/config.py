"""Instellingen van de server. Overschrijven kan met omgevingsvariabelen.

Voorbeeld (PowerShell): $env:DRONE = "real"; python main.py
"""

import os

DRONE = os.getenv("DRONE", "fake")  # "fake" = nep-drone, "real" = Crazyflie via cflib
RADIO_URI = os.getenv("RADIO_URI", "radio://0/80/2M/E7E7E7E7E7")

SPEED_CM_S = 20  # vliegsnelheid (ook gebruiken in de simulatie!)
TURN_DEG_S = 90  # draaisnelheid
MAX_TURN_DEG = 360  # grotere draai weigeren, = max van het draai-blokje (blocks/src/definitions.js)
LAVA_HIT_Z_CM = 20  # lager dan dit boven lava = verbrand (= SIM.lavaHitZCm in world)
WALL_THICKNESS_CM = 5  # = SIM.wallThicknessCm
HOOP_RADIUS_CM = 30  # = SWARM.hoop.radiusCm
RING_HIT_CM = 10  # zo dicht bij de rand van een hoepel = botsing (= SIM.ringHitCm)
WALL_TOP_MARGIN_CM = 5  # een muur telt tot zoveel cm boven zijn hoogte (= SWARM.lavaZCm)
PATH_STEP_CM = 2  # zo vaak controleren we onderweg op muren en lava (= SIM.stepCm)
RANGER_MAX_CM = 300  # zo ver ziet de nep-Multi-ranger
MIN_CLEARANCE_CM = 30  # Multi-ranger: obstakel of drone zo dicht in je vliegrichting = stop en land
TAKEOFF_CM = 50  # hoogte na "takeoff"
# Startplek zonder laadstation in het level, = DEFAULT_START in world/src/simulate.js
DEFAULT_START_CM = (20.0, 20.0)
POSITION_HZ = 10  # zo vaak per seconde sturen we de positie
WS_PING_S = 2  # zo snel merken we dat een scherm zonder afmelden wegvalt (wifi weg)

# Batterijmodel (drone-specs van het team, = DRONE in world/src/config/drone.js). Vereenvoudigd!
MASS_G = 29
BATTERY_MAH = 250
BASE_CURRENT_MA = 2140  # stroom bij 29 g
DECKS = {"flow": (1.6, 40), "multiranger": (2.0, 40), "led": (3.5, 300)}  # (gram, mA)
ACTIVE_DECKS = ("flow",)
AUTO_LAND_BATTERY_PCT = 10  # bij zoveel % of minder landt de drone automatisch
RESERVE_BATTERY_PCT = 20  # pas vertrekken als batterij ≥ nodig voor het programma + deze reserve
CHARGE_MIN = 40  # opladen van 0 naar 100 %
CHARGE_SPEEDUP = 10  # nep-drone laadt zoveel keer sneller op
FAKE_BATTERY_PCT = float(os.getenv("FAKE_BATTERY_PCT", "100"))  # lager zetten om te testen
FLEET_MAX = 2000  # zoveel drones accepteert een `fleet`-bericht maximaal (de zwerm heeft er 1000)
