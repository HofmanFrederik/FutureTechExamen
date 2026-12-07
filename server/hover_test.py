"""Issue #2: echte Crazyflie verbinden, opstijgen tot 50 cm, 3 s zweven en landen.

Start:     server\\.venv\\Scripts\\python server\\hover_test.py
Noodstop:  SPATIE (of Ctrl+C) → de drone landt meteen.
Veiligheid: batterij eruit als je aan de drone werkt, iemand houdt de hand op spatie.
Andere drone? Zet eerst: $env:RADIO_URI = "radio://0/80/2M/E7E7E7E7E7"
"""

import logging
import sys
import threading
import time

import cflib.crtp
import config
from cflib.crazyflie import Crazyflie
from cflib.crazyflie.syncCrazyflie import SyncCrazyflie
from cflib.positioning.motion_commander import MotionCommander

HEIGHT_M = config.TAKEOFF_CM / 100  # 0,5 m
HOVER_S = 3
STEP_M = 0.1  # in stapjes van 10 cm opstijgen, zodat de noodstop snel reageert
SPEED_M_S = 0.2  # standaardsnelheid van de MotionCommander
EMERGENCY_SPEED_M_S = 0.4  # sneller dalen bij een noodstop

stop = threading.Event()
flow_deck = threading.Event()


def listen_for_space() -> None:
    """Draait in een aparte thread: spatie = noodstop."""
    try:
        import msvcrt  # alleen op Windows
    except ImportError:
        input()  # geen Windows: Enter als noodstop
        print("🛑 NOODSTOP")
        stop.set()
        return
    while not stop.is_set():
        if msvcrt.kbhit() and msvcrt.getwch() == " ":
            print("🛑 NOODSTOP")
            stop.set()
        time.sleep(0.02)


def on_flow_deck(_name: str, value: str) -> None:
    if int(value):
        flow_deck.set()


def on_connection_lost(_uri: str, message: str) -> None:
    print(f"📡 Verbinding weg: {message}")
    stop.set()


def fly(scf: SyncCrazyflie) -> None:
    mc = MotionCommander(scf, default_height=STEP_M)
    print("🚁 Opstijgen...")
    mc.take_off()
    try:
        height = STEP_M
        while height < HEIGHT_M - 0.01 and not stop.is_set():
            mc.up(STEP_M)
            height += STEP_M
        if not stop.is_set():
            print(f"⏸ Zweven op {height * 100:.0f} cm gedurende {HOVER_S} s")
            stop.wait(timeout=HOVER_S)  # wacht, maar stopt meteen bij spatie
    finally:
        print("🛬 Landen...")
        mc.land(velocity=EMERGENCY_SPEED_M_S if stop.is_set() else SPEED_M_S)


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    logging.basicConfig(level=logging.CRITICAL)  # cflib-tracebacks tijdens verbinden verbergen
    cflib.crtp.init_drivers()

    print(f"🔌 Verbinden met {config.RADIO_URI} ...")
    cf = Crazyflie()
    cf.connection_lost.add_callback(on_connection_lost)
    try:
        scf = SyncCrazyflie(config.RADIO_URI, cf=cf)
        scf.open_link()
    except Exception as error:
        print(f"❌ Geen verbinding: {str(error).strip().splitlines()[0]}")
        print("   Crazyradio ingeplugd? Driver 'libusb-win32' via Zadig?")
        print("   Drone aan? Juiste RADIO_URI?")
        return 1
    logging.getLogger().setLevel(logging.ERROR)  # vanaf nu fouten van cflib wel tonen

    try:
        cf.param.add_update_callback(group="deck", name="bcFlow2", cb=on_flow_deck)
        if not flow_deck.wait(timeout=5):
            print("❌ Geen Flow deck gevonden: niet vliegen zonder positie en hoogte.")
            return 1
        print("✅ Flow deck gevonden")

        threading.Thread(target=listen_for_space, daemon=True).start()
        print("⚠ Hou je hand op SPATIE. Start over 3 s...")
        if stop.wait(timeout=3):
            print("Afgebroken voor het opstijgen.")
            return 0

        cf.supervisor.send_arming_request(True)
        time.sleep(1.0)
        fly(scf)
        print("✅ Geland")
        return 0
    except KeyboardInterrupt:
        print("🛑 Ctrl+C")  # fly() is dan al geland via finally
        return 1
    finally:
        try:
            cf.supervisor.send_arming_request(False)
            scf.close_link()
        except Exception:
            pass  # verbinding was al weg


if __name__ == "__main__":
    sys.exit(main())
