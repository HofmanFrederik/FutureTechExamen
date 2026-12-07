"""Drone Academy server: FastAPI + websocket.

Start: python main.py  (luistert op http://localhost:8000, websocket op /ws)
TODO(Jarne): nep-drone, echte drone via cflib, noodstop, auto-land, live positie.
"""

import json

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect

app = FastAPI(title="Drone Academy")
clients: set[WebSocket] = set()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


async def broadcast(message: dict) -> None:
    for client in list(clients):
        await client.send_text(json.dumps(message))


@app.websocket("/ws")
async def websocket(ws: WebSocket) -> None:
    await ws.accept()
    clients.add(ws)
    try:
        while True:
            message = json.loads(await ws.receive_text())
            if message.get("type") == "stop":
                print("🛑 NOODSTOP ontvangen")  # TODO: drone meteen laten landen
            elif message.get("type") == "level":
                await broadcast(message)  # editor → grote scherm
            elif message.get("type") == "run":
                print(f"▶ run: {message.get('data')}")  # TODO: valideren + vliegen
    except WebSocketDisconnect:
        clients.discard(ws)


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
