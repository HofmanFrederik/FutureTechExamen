"""Issue #6: de echte Crazyflie, aangestuurd met de MotionCommander van cflib.

Erft van FakeDrone: die houdt de positie bij en bepaalt hoelang elke beweging duurt. Hier sturen we
daarnaast de echte motoren aan. Bewegen gebeurt met snelheden (start_linear_motion + stop), want die
geven meteen de controle terug: zo kan de noodstop een beweging op elk moment onderbreken.
Alleen take_off en het laatste stukje van land blokkeren; een noodlanding wacht daar eerst op.

Live positie (#7): het Flow deck meet stateEstimate.x/y/z/yaw. take_off zet die meting op nul, dus
meet de drone t.o.v. waar hij opsteeg. We onthouden die plek en draaien de meting terug naar
coördinaten t.o.v. de startplek, zodat ze kloppen met de nep-drone, de validatie en het scherm.

Start: $env:DRONE = "real"; python main.py   (andere drone: $env:RADIO_URI = "radio://...")
"""

import asyncio
import logging
import math
import threading
from contextlib import suppress

import battery
import cflib.crtp
import config
from cflib.crazyflie import Crazyflie
from cflib.crazyflie.log import LogConfig
from cflib.crazyflie.syncCrazyflie import SyncCrazyflie
from cflib.positioning.motion_commander import MotionCommander

from drone.fake import FakeDrone
from safety import blocked_direction

FIRST_STEP_M = 0.1  # take_off gaat eerst 10 cm omhoog (blokkeert), de rest via snelheid
LAND_FINAL_CM = 5  # de laatste cm doet mc.land(), die zet daarna ook de motoren uit
EMERGENCY_FACTOR = 3  # noodlanding gaat zoveel sneller dan normaal


class CrazyflieDrone(FakeDrone):
    name = "real"

    def __init__(self) -> None:
        super().__init__()
        self.connected = False
        self.scf: SyncCrazyflie | None = None
        self.mc: MotionCommander | None = None
        self.on_connection_lost = None  # main.py zet hier een functie in
        self._loop: asyncio.AbstractEventLoop | None = None
        self._blocking_task: asyncio.Future | None = None
        self._measured: dict | None = None  # laatste meting van het Flow deck (cm, graden)
        self._origin: tuple[float, float, float] | None = None  # x, y, yaw bij het opstijgen
        self.battery = None  # komt binnen via pm.vbat
        self.on_obstacle = None  # main.py zet hier een functie in
        self._has_ranger = False  # Multi-ranger deck gevonden?
        self._ranges: dict[str, float | None] = {}  # laatste Multi-ranger meting (cm)
        self._motion = (0.0, 0.0, 0.0)  # (vooruit, links, omhoog) van de lopende beweging

    @property
    def position(self) -> dict[str, float]:
        """Tijdens de vlucht de echte meting, anders de eigen boekhouding."""
        real = self._real_pose()
        if real is None:
            return super().position
        x, y, z, _yaw = real
        return {"x": round(x, 1) + 0.0, "y": round(y, 1) + 0.0, "z": round(max(z, 0), 1) + 0.0}

    @property
    def flying(self) -> bool:
        # Niet "z > 0": tijdens take_off is z nog 0, maar een noodstop moet dan wél landen.
        return self.mc is not None

    # ---------- verbinding ----------

    async def connect(self) -> None:
        self._loop = asyncio.get_running_loop()
        print(f"🔌 Verbinden met {config.RADIO_URI} ...")
        cflib_log = logging.getLogger("cflib")
        cflib_log.setLevel(logging.CRITICAL)  # tracebacks tijdens het verbinden verbergen
        try:
            await asyncio.to_thread(self._connect)
        except Exception as error:
            print(f"❌ Geen verbinding met de drone: {str(error).strip().splitlines()[0]}")
            print("   Crazyradio ingeplugd? Driver 'libusb-win32' via Zadig? Drone aan?")
            return
        finally:
            cflib_log.setLevel(logging.ERROR)
        self.connected = True
        print("✅ Crazyflie verbonden, Flow deck gevonden")

    def _connect(self) -> None:
        cflib.crtp.init_drivers()
        cf = Crazyflie()
        cf.connection_lost.add_callback(self._on_link_lost)
        scf = SyncCrazyflie(config.RADIO_URI, cf=cf)
        scf.open_link()
        flow_deck = threading.Event()
        cf.param.add_update_callback(
            group="deck", name="bcMultiranger", cb=lambda _name, value: self._set_ranger(value)
        )
        cf.param.add_update_callback(
            group="deck", name="bcFlow2", cb=lambda _name, value: int(value) and flow_deck.set()
        )
        if not flow_deck.wait(timeout=5):
            scf.close_link()
            raise RuntimeError("Geen Flow deck gevonden: niet vliegen zonder positie en hoogte")
        self._start_position_log(cf)
        self._start_battery_log(cf)
        if self._has_ranger:
            self._start_range_log(cf)
        else:
            print("⚠ Geen Multi-ranger deck: de drone ziet geen obstakels, extra voorzichtig vliegen")
        self.scf = scf

    def _set_ranger(self, value) -> None:
        self._has_ranger = bool(int(value))

    def _start_range_log(self, cf: Crazyflie) -> None:
        log = LogConfig(name="Afstand", period_in_ms=100)
        for name in ("front", "back", "left", "right", "up"):
            log.add_variable(f"range.{name}", "uint16_t")
        try:
            cf.log.add_config(log)
        except (KeyError, AttributeError) as error:
            print(f"⚠ Multi-ranger niet uit te lezen: {error}")
            return
        log.data_received_cb.add_callback(self._on_range)
        log.start()

    def _on_range(self, _timestamp, data: dict, _log) -> None:
        """Draait in een cflib-thread, 10x per seconde. mm → cm; 8000 mm of meer = niets gezien."""
        self._ranges = {
            name: None if data[f"range.{name}"] >= 8000 else data[f"range.{name}"] / 10
            for name in ("front", "back", "left", "right", "up")
        }
        direction = blocked_direction(self._motion, self._ranges)
        if direction and self._loop and self.on_obstacle:
            self._motion = (0.0, 0.0, 0.0)  # maar één keer melden per beweging
            self._loop.call_soon_threadsafe(self.on_obstacle, direction)

    def _start_position_log(self, cf: Crazyflie) -> None:
        log = LogConfig(name="Positie", period_in_ms=round(1000 / config.POSITION_HZ))
        for name in ("x", "y", "z", "yaw"):
            log.add_variable(f"stateEstimate.{name}", "float")
        try:
            cf.log.add_config(log)
        except (KeyError, AttributeError) as error:
            print(f"⚠ Geen live positie (we schatten ze zelf): {error}")
            return
        log.data_received_cb.add_callback(self._on_position)
        log.start()

    def _start_battery_log(self, cf: Crazyflie) -> None:
        log = LogConfig(name="Batterij", period_in_ms=500)
        log.add_variable("pm.vbat", "float")
        try:
            cf.log.add_config(log)
        except (KeyError, AttributeError) as error:
            print(f"⚠ Batterij niet uit te lezen: {error}")
            return
        log.data_received_cb.add_callback(self._on_battery)
        log.start()

    def _on_battery(self, _timestamp, data: dict, _log) -> None:
        """Draait in een cflib-thread, 2x per seconde. We vlakken wat af, want onder belasting
        zakt de spanning even."""
        pct = battery.pct_from_voltage(data["pm.vbat"])
        self.battery = pct if self.battery is None else 0.7 * self.battery + 0.3 * pct

    def tick_battery(self, dt: float) -> None:
        pass  # de echte drone meet zijn batterij zelf

    def _on_position(self, _timestamp, data: dict, _log) -> None:
        """Draait in een cflib-thread, ±10x per seconde. Meters → cm."""
        self._measured = {
            "x": data["stateEstimate.x"] * 100,
            "y": data["stateEstimate.y"] * 100,
            "z": data["stateEstimate.z"] * 100,
            "yaw": data["stateEstimate.yaw"],
        }

    def _on_link_lost(self, _uri: str, message: str) -> None:
        """Draait in een cflib-thread. Krijgt de drone niets meer binnen, dan stopt de firmware
        zelf de motoren: landen kunnen we dan niet meer."""
        print(f"📡 Radioverbinding weg: {message}")
        self.connected = False
        self.mc = None  # we kunnen niets meer sturen
        self._sync()  # laatste meting bewaren
        self.z = 0.0  # we beschouwen de drone als neer
        self._origin = self._measured = None
        if self._loop and self.on_connection_lost:
            self._loop.call_soon_threadsafe(self.on_connection_lost)

    # ---------- vliegen ----------

    async def takeoff(self, cm: float) -> None:
        self.scf.cf.supervisor.send_arming_request(True)
        await asyncio.sleep(1.0)  # zoals in de cflib-gids
        self.mc = MotionCommander(self.scf, default_height=FIRST_STEP_M)
        self._measured = None  # take_off zet de meting op nul
        self._origin = (self.x, self.y, self.yaw)
        await self._blocking(self.mc.take_off)  # ±2 s positie resetten + 10 cm omhoog
        self.z = FIRST_STEP_M * 100
        await self.move(0, 0, cm - self.z)

    async def move(self, forward: float, left: float, up: float) -> None:
        distance = math.dist((0, 0, 0), (forward, left, up))
        if distance == 0:
            return
        v = config.SPEED_CM_S / 100 / distance  # m/s per cm, in de richting van de beweging
        self._motion = (forward, left, up)
        self.mc.start_linear_motion(forward * v, left * v, up * v)
        try:
            await super().move(forward, left, up)  # wacht de juiste tijd, houdt positie bij
        finally:
            self._motion = (0.0, 0.0, 0.0)
            self._hold()
            self._sync()

    async def turn(self, deg: float) -> None:
        self.mc.start_linear_motion(0, 0, 0, math.copysign(config.TURN_DEG_S, deg))
        try:
            await super().turn(deg)
        finally:
            self._hold()
            self._sync()

    async def land(self) -> None:
        await self._land(config.SPEED_CM_S)

    async def emergency_land(self) -> None:
        await self._land(config.SPEED_CM_S * EMERGENCY_FACTOR)

    async def _land(self, speed_cm_s: float) -> None:
        await self._wait_blocking()  # bv. nog bezig met take_off
        if self.mc is None:
            return
        if self.z > LAND_FINAL_CM:
            self.mc.start_linear_motion(0, 0, -speed_cm_s / 100)
            try:
                await self._fly_to(self.x, self.y, LAND_FINAL_CM, speed=speed_cm_s)
            finally:
                self._hold()
        await self._blocking(self.mc.land, speed_cm_s / 100)  # laatste cm + motoren uit
        self._sync()
        self.z = 0.0
        self.mc = None
        self._origin = self._measured = None
        with suppress(Exception):
            self.scf.cf.supervisor.send_arming_request(False)

    # ---------- hulpjes ----------

    def _real_pose(self) -> tuple[float, float, float, float] | None:
        """Meting omgerekend naar coördinaten t.o.v. de startplek: (x, y, z, yaw)."""
        measured, origin = self._measured, self._origin
        if measured is None or origin is None:
            return None
        ox, oy, oyaw = origin
        a = math.radians(oyaw)
        mx, my = measured["x"], measured["y"]
        x = ox + mx * math.cos(a) - my * math.sin(a)
        y = oy + mx * math.sin(a) + my * math.cos(a)
        return x, y, measured["z"], (oyaw + measured["yaw"]) % 360

    def _sync(self) -> None:
        """Eigen boekhouding gelijkzetten met de meting, zodat drift meetelt (validatie)."""
        real = self._real_pose()
        if real is not None:
            self.x, self.y, self.z, self.yaw = real

    def _hold(self) -> None:
        """Stil blijven hangen (snelheid 0). Na een verbroken verbinding kan dat niet meer."""
        if self.mc is not None:
            with suppress(Exception):
                self.mc.stop()

    async def _blocking(self, function, *args) -> None:
        """Blokkerende cflib-functie in een thread. Bij een noodstop loopt ze af, maar wachten
        we er niet meer op; _wait_blocking() wacht er wel op voor de noodlanding begint."""
        self._blocking_task = asyncio.ensure_future(asyncio.to_thread(function, *args))
        await asyncio.shield(self._blocking_task)

    async def _wait_blocking(self) -> None:
        if self._blocking_task is not None and not self._blocking_task.done():
            with suppress(Exception):
                await self._blocking_task
