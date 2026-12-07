"""Drone Academy server: FastAPI + websocket.

Start: python main.py  (luistert op http://localhost:8000, websocket op /ws)
Dashboard: http://localhost:8000  (status, batterij, testvluchten, noodstop met spatie)
Echte drone: $env:DRONE = "real"; python main.py
"""

import asyncio
import json
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path

import battery
import config
import uvicorn
from drone import get_drone
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from runner import Runner
from safety import flight_seconds, validate

# Windows-console: emoji's in de logs niet laten crashen.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

drone = get_drone()
runner = Runner(drone)
clients: set[WebSocket] = set()
level: dict | None = None  # laatste level van de editor: zone-check + voor nieuwe schermen
last_error: str | None = None  # laatst geweigerde programma, voor het dashboard
fleet: dict | None = None  # batterij van de zwerm, door het grote scherm gestuurd (enkel voor het dashboard)


async def broadcast(message: dict) -> None:
    text = json.dumps(message)
    for client in list(clients):
        try:
            await client.send_text(text)
        except Exception:
            clients.discard(client)  # client is al weg


async def reconnect() -> bool:
    """Opnieuw verbinden met de drone (bv. na radioverlies). Geeft True als het lukt."""
    await drone.connect()
    return drone.connected


def battery_low() -> bool:
    return drone.battery is not None and drone.battery <= config.AUTO_LAND_BATTERY_PCT


def battery_check(commands: list[dict]) -> list[str]:
    """Genoeg batterij voor het hele programma + reserve? (regel uit de drone-specs)"""
    if drone.battery is None:  # echte drone, nog geen meting: niet blind vertrekken
        return ["Batterij nog onbekend. Wacht een paar seconden en probeer opnieuw."]
    needed = flight_seconds(commands) * battery.drain_pct_per_s()
    reserve = max(config.RESERVE_BATTERY_PCT, config.AUTO_LAND_BATTERY_PCT)
    if drone.battery < needed + reserve:
        return [
            f"Te weinig batterij: {drone.battery:.0f} %, nodig ±{needed:.0f} % "
            f"+ {reserve:.0f} % reserve. Even laten opladen."
        ]
    return []


def here() -> tuple[float, float, float]:
    """Waar de drone nu staat (x, y t.o.v. de start) en waar hij naar kijkt."""
    return drone.position["x"], drone.position["y"], drone.yaw


async def send_positions() -> None:
    """Stuurt de positie van de drone ±10x per seconde, maar enkel als ze verandert."""
    last = None
    while True:
        position = drone.position
        if position != last:
            await broadcast({"type": "position", "data": position})
            last = position
        await asyncio.sleep(1 / config.POSITION_HZ)


def on_connection_lost() -> None:
    """Radio weg (echte drone): lopend programma stoppen. Landen kan niet meer,
    de firmware stopt dan zelf de motoren."""
    asyncio.create_task(runner.stop())


def on_obstacle(direction: str) -> None:
    """Multi-ranger ziet iets te dichtbij in de vliegrichting (echte drone): stoppen en landen."""
    print(f"🧱 Obstakel te dichtbij ({direction}) → stoppen en landen")
    asyncio.create_task(runner.stop())
    asyncio.create_task(
        broadcast({"type": "error", "data": ["Obstakel te dichtbij: de drone is gestopt en landt."]})
    )


async def watch_battery() -> None:
    """Issue #41: batterij bijwerken en bij ≤ 10 % tijdens de vlucht één keer automatisch landen."""
    landing = False
    while True:
        drone.tick_battery(1 / config.POSITION_HZ)
        if not drone.flying:
            landing = False
        elif battery_low() and not landing:
            landing = True
            print(f"🪫 Batterij {drone.battery:.0f} % → automatisch landen")
            await runner.stop()
        await asyncio.sleep(1 / config.POSITION_HZ)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    drone.on_connection_lost = on_connection_lost
    drone.on_obstacle = on_obstacle
    drone.level_of = lambda: level
    await drone.connect()
    tasks = [asyncio.create_task(send_positions()), asyncio.create_task(watch_battery())]
    yield
    # Server stopt (Ctrl+C): eerst landen, anders valt de radio weg en stopt de firmware de motoren.
    await runner.shutdown()
    for task in tasks:
        task.cancel()


app = FastAPI(title="Drone Academy", lifespan=lifespan)


@app.get("/api/health")
def health() -> dict:
    """Status voor het scherm (drone, battery) en het dashboard (de rest)."""
    battery = None if drone.battery is None else round(drone.battery)
    return {
        "status": "ok",
        "drone": drone.name,
        "connected": drone.connected,
        "battery": battery,
        "flying": drone.flying,
        "busy": runner.busy,
        "position": drone.position,
        "level": level is not None,
        "clients": len(clients),
        "last_error": last_error,
        "fleet": fleet,
    }


@app.get("/")
def dashboard() -> FileResponse:
    return FileResponse(Path(__file__).parent / "static" / "dashboard.html")


def clean_fleet(data) -> dict | None:
    """Batterij van de zwerm uit een `fleet`-bericht, of None als het formaat niet klopt."""
    if not isinstance(data, dict):
        return None
    battery, active = data.get("battery"), data.get("active")
    numbers = isinstance(battery, list) and all(
        isinstance(x, int | float) and not isinstance(x, bool) for x in battery
    )
    if not numbers or len(battery) > config.FLEET_MAX or not isinstance(active, list):
        return None
    return {
        "battery": [min(100, max(0, round(x))) for x in battery],
        "active": [i for i in active if isinstance(i, int) and 0 <= i < len(battery)],
    }


async def receive(ws: WebSocket) -> dict | None:
    """Volgend bericht van een scherm, of None als het geen geldig bericht is."""
    try:
        message = json.loads(await ws.receive_text())
    except (ValueError, KeyError):  # geen JSON, of binaire data in plaats van tekst
        return None
    return message if isinstance(message, dict) else None


async def run(ws: WebSocket, commands) -> None:
    """Programma starten, of het scherm laten weten waarom het niet kan."""
    global last_error
    if runner.busy:
        errors = ["De drone is nog bezig (vliegen of landen). Wacht even en probeer opnieuw."]
    elif not drone.connected and not await reconnect():
        errors = ["De drone is niet verbonden"]
    else:
        drone.reset_pose()  # issue #63: elk programma start vanaf de start
        errors = validate(commands, level, here()) or battery_check(commands)
    if errors:
        print(f"⛔ Programma geweigerd: {errors}")
        last_error = f"{time.strftime('%H:%M:%S')} · {' '.join(errors)}"
        await ws.send_text(json.dumps({"type": "error", "data": errors}))
    else:
        runner.start(commands, owner=ws)


@app.websocket("/ws")
async def websocket(ws: WebSocket) -> None:
    global level, fleet
    await ws.accept()
    clients.add(ws)
    try:
        # Nieuw/herladen scherm: meteen waar de drone staat en (issue #64) het laatste level.
        await ws.send_text(json.dumps({"type": "position", "data": drone.position}))
        if level is not None:
            await ws.send_text(json.dumps({"type": "level", "data": level}))
        while True:
            message = await receive(ws)
            kind = message and message.get("type")
            if kind == "stop":
                print("🛑 NOODSTOP ontvangen")
                await runner.stop()
            elif kind == "level":
                if isinstance(message.get("data"), dict):
                    level = message["data"]
                await broadcast(message)  # editor → grote scherm
            elif kind == "run":
                await run(ws, message.get("data"))
            elif kind == "fleet":
                fleet = clean_fleet(message.get("data")) or fleet
            else:
                print(f"⚠ Onbekend bericht genegeerd: {str(message)[:80]}")
    except WebSocketDisconnect:
        pass
    finally:
        clients.discard(ws)
        # Valt het scherm weg dat de drone bestuurt, dan landt de drone automatisch.
        if ws is runner.owner and (runner.busy or drone.flying):
            print("📡 Verbinding met het scherm weg → automatisch landen")
            await runner.stop()


if __name__ == "__main__":
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        ws_ping_interval=config.WS_PING_S,
        ws_ping_timeout=config.WS_PING_S,
    )
