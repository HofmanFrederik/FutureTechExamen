"""Speelt een commandolijst (zie contract) af op de drone, één commando na het andere."""

import asyncio
from contextlib import suppress

import config


async def execute(drone, command: dict) -> None:
    cmd = command["cmd"]
    cm = command.get("cm", 0)
    if cmd != "takeoff" and not drone.flying:
        return  # zoals simulate(): niets beweegt vóór takeoff
    if cmd == "takeoff" and drone.flying:
        return  # zoals simulate(): al in de lucht
    if cmd == "takeoff":
        await drone.takeoff(config.TAKEOFF_CM)
    elif cmd == "land":
        await drone.land()
    elif cmd == "up":
        await drone.move(0, 0, cm)
    elif cmd == "down":
        await drone.move(0, 0, -cm)
    elif cmd == "forward":
        await drone.move(cm, 0, 0)
    elif cmd == "back":
        await drone.move(-cm, 0, 0)
    elif cmd == "left":
        await drone.move(0, cm, 0)
    elif cmd == "right":
        await drone.move(0, -cm, 0)
    elif cmd == "turn":
        await drone.turn(command["deg"])


class Runner:
    """Houdt bij welk programma er loopt, zodat de noodstop het kan onderbreken."""

    def __init__(self, drone) -> None:
        self.drone = drone
        self.task: asyncio.Task | None = None
        self.owner = None  # het scherm (websocket) dat het programma startte

    @property
    def busy(self) -> bool:
        return self.task is not None and not self.task.done()

    def start(self, commands: list[dict], owner=None) -> None:
        self.owner = owner
        self.task = asyncio.create_task(self._run(commands))

    async def stop(self) -> None:
        """Noodstop: het lopende programma meteen onderbreken en landen."""
        if self.busy:
            self.task.cancel()
            with suppress(asyncio.CancelledError):
                await self.task
        if self.drone.flying:
            print("🛬 Noodlanding")
            # Ook als taak, zodat "busy" True blijft en er geen nieuwe run tussenkomt.
            self.task = asyncio.create_task(self.drone.emergency_land())

    async def _run(self, commands: list[dict]) -> None:
        print(f"▶ Start programma ({len(commands)} commando's)")
        try:
            for command in commands:
                print(f"  → {command}")
                await execute(self.drone, command)
        except asyncio.CancelledError:
            print("⛔ Programma onderbroken")
            raise
        print("✅ Programma klaar")
