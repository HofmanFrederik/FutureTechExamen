"""Drone Academy server: FastAPI + websocket.

Start: python main.py  (luistert op http://localhost:8000, websocket op /ws)
Testpagina: http://localhost:8000
Echte drone: $env:DRONE = "real"; python main.py
TODO(Jarne): live positie (#7), batterij (#41).
"""

import asyncio
import json
import sys
from contextlib import asynccontextmanager
from pathlib import Path

import config
import uvicorn
from drone import get_drone
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from runner import Runner
from safety import validate

# Windows-console: emoji's in de logs niet laten crashen.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

drone = get_drone()
runner = Runner(drone)
clients: set[WebSocket] = set()
level: dict | None = None  # laatste level van de editor, voor de zone-check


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


@asynccontextmanager
async def lifespan(_app: FastAPI):
    drone.on_connection_lost = on_connection_lost
    await drone.connect()
    positions = asyncio.create_task(send_positions())
    yield
    positions.cancel()


app = FastAPI(title="Drone Academy", lifespan=lifespan)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "drone": drone.name, "connected": drone.connected}


@app.get("/")
def test_page() -> FileResponse:
    return FileResponse(Path(__file__).parent / "static" / "test.html")


@app.websocket("/ws")
async def websocket(ws: WebSocket) -> None:
    global level
    await ws.accept()
    clients.add(ws)
    try:
        while True:
            message = json.loads(await ws.receive_text())
            if message.get("type") == "stop":
                print("🛑 NOODSTOP ontvangen")
                await runner.stop()
            elif message.get("type") == "level":
                if isinstance(message.get("data"), dict):
                    level = message["data"]
                await broadcast(message)  # editor → grote scherm
            elif message.get("type") == "run":
                if runner.busy:
                    print("⚠ Er loopt al een programma, run genegeerd")
                elif not drone.connected and not await reconnect():
                    errors = ["De drone is niet verbonden"]
                    await ws.send_text(json.dumps({"type": "error", "data": errors}))
                elif errors := validate(message.get("data"), level, here()):
                    print(f"⛔ Programma geweigerd: {errors}")
                    await ws.send_text(json.dumps({"type": "error", "data": errors}))
                else:
                    runner.start(message["data"], owner=ws)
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
