"""Nep-drone: vliegt in het geheugen, zodat iedereen kan testen zonder echte Crazyflie.

Assen (zoals cflib): x = vooruit, y = links, z = omhoog, in cm. Start in (0, 0, 0), kijkt naar +x.
"""

import asyncio
import math

import battery
import config


class FakeDrone:
    name = "fake"
    connected = True

    def __init__(self) -> None:
        self.x = self.y = self.z = 0.0
        self.yaw = 0.0  # kijkrichting in graden, 0 = +x, 90 = +y (links)
        self.battery: float | None = config.FAKE_BATTERY_PCT

    @property
    def position(self) -> dict[str, float]:
        def cm(value: float) -> float:
            return round(value, 1) + 0.0  # + 0.0 zodat er nooit "-0.0" verschijnt

        return {"x": cm(self.x), "y": cm(self.y), "z": cm(self.z)}

    @property
    def flying(self) -> bool:
        return self.z > 0

    def tick_battery(self, dt: float) -> None:
        """Leeglopen tijdens het vliegen, (versneld) opladen op de grond."""
        if self.flying:
            self.battery = max(0.0, self.battery - battery.drain_pct_per_s() * dt)
        else:
            self.battery = min(100.0, self.battery + battery.charge_pct_per_s() * dt)

    async def connect(self) -> None:
        print(f"🧪 Nep-drone klaar (batterij {self.battery:.0f} %)")

    def reset_pose(self) -> None:
        """Issue #63: terug op de start (0, 0), kijkrichting 0, zoals simulate() rekent.
        Enkel op de grond; een echte drone zet je zelf terug op het laadstation."""
        if not self.flying:
            self.x = self.y = 0.0
            self.yaw = 0.0

    async def takeoff(self, cm: float) -> None:
        await self._fly_to(self.x, self.y, cm)

    async def move(self, forward: float, left: float, up: float) -> None:
        rad = math.radians(self.yaw)
        dx = forward * math.cos(rad) - left * math.sin(rad)
        dy = forward * math.sin(rad) + left * math.cos(rad)
        await self._fly_to(self.x + dx, self.y + dy, self.z + up)

    async def turn(self, deg: float) -> None:
        """Draait in kleine stapjes, zodat de kijkrichting ook klopt na een noodstop."""
        start = self.yaw
        steps = max(1, round(abs(deg) / config.TURN_DEG_S * config.POSITION_HZ))
        for i in range(1, steps + 1):
            self.yaw = (start + deg * i / steps) % 360
            await asyncio.sleep(1 / config.POSITION_HZ)

    async def land(self) -> None:
        await self._fly_to(self.x, self.y, 0)

    async def emergency_land(self) -> None:
        await self._fly_to(self.x, self.y, 0, speed=config.SPEED_CM_S * 3)

    async def _fly_to(self, x: float, y: float, z: float, speed: float = config.SPEED_CM_S) -> None:
        """Beweegt in kleine stapjes naar (x, y, z), zodat de positie live meebeweegt."""
        start = (self.x, self.y, self.z)
        distance = math.dist(start, (x, y, z))
        steps = max(1, round(distance / speed * config.POSITION_HZ))
        for i in range(1, steps + 1):
            t = i / steps
            self.x = start[0] + (x - start[0]) * t
            self.y = start[1] + (y - start[1]) * t
            self.z = start[2] + (z - start[2]) * t
            await asyncio.sleep(1 / config.POSITION_HZ)
