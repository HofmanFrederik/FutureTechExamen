"""Kiest de drone: nep (standaard) of echt.

Elke drone heeft dezelfde functies, zodat de rest van de server niet weet welke er draait:
    await connect()
    await takeoff(cm)
    await move(forward, left, up)   # in cm, ten opzichte van waar de drone naar kijkt
    await turn(deg)                 # positief = linksom (tegen de klok in)
    await land()
    await emergency_land()
    reset_pose()                    # op de grond: terug naar de start (0, 0), richting 0
    position -> {"x", "y", "z"}     # in cm, oorsprong = startplek
    flying -> bool                  # hangt de drone in de lucht?
    yaw -> float                    # kijkrichting in graden, 0 = +x, 90 = links
    connected -> bool               # is de drone bereikbaar?
    battery -> float | None         # batterij in %, None = nog onbekend
    tick_battery(dt)                # nep-drone: batterij bijwerken (echte drone meet zelf)
"""

import config


def get_drone():
    if config.DRONE == "real":
        from drone.crazyflie import CrazyflieDrone

        return CrazyflieDrone()
    from drone.fake import FakeDrone

    return FakeDrone()
