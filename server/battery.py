"""Issue #41: vereenvoudigd batterijmodel, dezelfde formule als flightMinutes() in world.

stroom (mA) = 2140 × (totaal gewicht / 29)^1,5 + stroom van de decks
vliegtijd (min) = 250 / stroom × 60
"""

import config


def flight_current_ma(decks=config.ACTIVE_DECKS) -> float:
    mass = config.MASS_G + sum(config.DECKS[d][0] for d in decks)
    deck_ma = sum(config.DECKS[d][1] for d in decks)
    return config.BASE_CURRENT_MA * (mass / config.MASS_G) ** 1.5 + deck_ma


def flight_minutes(decks=config.ACTIVE_DECKS) -> float:
    return config.BATTERY_MAH / flight_current_ma(decks) * 60


def drain_pct_per_s() -> float:
    """Zoveel % zakt de batterij per seconde vliegen."""
    return 100 / (flight_minutes() * 60)


def charge_pct_per_s() -> float:
    """Zoveel % laadt de nep-drone per seconde op de grond (versneld)."""
    return 100 / (config.CHARGE_MIN * 60) * config.CHARGE_SPEEDUP


def pct_from_voltage(volt: float) -> float:
    """Echte drone: 1-cel LiPo, lineair 3,1 V = 0 % tot 4,2 V = 100 % (vereenvoudigd)."""
    return min(100.0, max(0.0, (volt - 3.1) / (4.2 - 3.1) * 100))
