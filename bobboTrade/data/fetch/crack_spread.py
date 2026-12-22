"""Derive the US Gulf Coast 3-2-1 crack spread from EIA weekly spot
prices and write public/data/<TICKER>/crack_spread.json.

Requires env var EIA_API_KEY (same key energy.py uses). EIA has no
single pre-calculated 3-2-1 series, so it's built here from three spot
prices, all Gulf Coast (PADD 3), the pricing point most relevant to a
Gulf Coast refiner like MPC:

  3-2-1 = (2 x gasoline + 1 x diesel - 3 x crude) / 3        [$/barrel]

Gasoline and diesel come from EIA in $/gallon and are converted to
$/barrel (x42) before the arithmetic; Brent is already $/barrel.

Series-ID notes (verified against EIA's v2 API):
  - EER_EPMRU_PF4_RGC_DPG — Gulf Coast *conventional* regular gasoline
    spot. There is NO RBOB Gulf Coast spot series (RBOB spot exists only
    for NY Harbor and Los Angeles), so conventional is the standard
    Gulf Coast 3-2-1 gasoline proxy — the earlier EER_EPMRR_*_RGC_* id
    returned zero rows.
  - EER_EPD2DXL0_PF4_RGC_DPG — Gulf Coast ultra-low-sulfur No. 2 diesel.
  - RBRTE: Europe Brent spot, read as the *weekly* series here (energy.py
    uses the daily one). EIA's weekly prices are averages of that week's
    daily prices, so all three legs must be weekly and from the same week.
    Mixing in a single day's Brent overstated the spread by about $10 in
    December 2026, when Brent was falling fast.

The crack spread is a market-wide number — the same for every ticker on
the dashboard — so the EIA fetch runs once per pipeline run (memoized
below) and the identical payload is written into each ticker's folder,
keeping the frontend's "one JSON file per card per ticker" contract
intact without N redundant API round-trips.
"""
from __future__ import annotations

import sys

import requests

from common import EIA_HEADERS, get, get_required_env, utc_now_iso, write_json

EIA_BASE = "https://api.eia.gov/v2"
GALLONS_PER_BARREL = 42

# EIA v2 spot-price series: (route, facets[series][], frequency).
GASOLINE_GC = ("petroleum/pri/spt/data", "EER_EPMRU_PF4_RGC_DPG", "weekly")  # conventional regular, Gulf Coast, $/gal
DIESEL_GC = ("petroleum/pri/spt/data", "EER_EPD2DXL0_PF4_RGC_DPG", "weekly")  # ULSD, Gulf Coast, $/gal
BRENT = ("petroleum/pri/spt/data", "RBRTE", "weekly")  # Brent, $/bbl

# Week-over-week change smaller than this (in $/bbl) reads as "stable"
# rather than a real expansion/compression — spot prices wobble a few
# cents week to week without the margin picture actually changing.
STABLE_BAND = 0.25


def _fetch_rows(api_key: str, series: tuple[str, str, str], length: int) -> list[dict]:
    route, series_id, frequency = series
    try:
        resp = get(
            f"{EIA_BASE}/{route}",
            headers=EIA_HEADERS,
            params={
                "api_key": api_key,
                "frequency": frequency,
                "data[0]": "value",
                "facets[series][]": series_id,
                "sort[0][column]": "period",
                "sort[0][direction]": "desc",
                "length": length,
            },
        )
    except requests.exceptions.HTTPError as exc:
        # A 403 has two causes that only the body tells apart: JSON with
        # API_KEY_INVALID (bad key) or an HTML "Access Denied" page (EIA's
        # firewall refused the request headers, see EIA_HEADERS).
        body = exc.response.text[:300] if exc.response is not None else ""
        raise RuntimeError(f"EIA request for {series_id} failed: {exc} — {body}") from exc

    payload = resp.json()
    rows = payload.get("response", {}).get("data", [])
    return [r for r in rows if r.get("value") is not None]


def _prices_by_week(rows: list[dict]) -> dict[str, float]:
    return {r["period"]: float(r["value"]) for r in rows if r.get("period")}


def _spread_321(gasoline_per_gal: float, diesel_per_gal: float, crude_per_bbl: float) -> float:
    gasoline_per_bbl = gasoline_per_gal * GALLONS_PER_BARREL
    diesel_per_bbl = diesel_per_gal * GALLONS_PER_BARREL
    return (2 * gasoline_per_bbl + diesel_per_bbl - 3 * crude_per_bbl) / 3


def _trend(change: float) -> str:
    if change > STABLE_BAND:
        return "expanding"
    if change < -STABLE_BAND:
        return "compressing"
    return "stable"


_CACHED_PAYLOAD: dict | None = None


def fetch_crack_spread() -> dict:
    global _CACHED_PAYLOAD
    if _CACHED_PAYLOAD is not None:
        return _CACHED_PAYLOAD

    api_key = get_required_env("EIA_API_KEY")

    # A few spare weeks, in case one series publishes later than the others.
    legs = [_prices_by_week(_fetch_rows(api_key, series, length=5)) for series in (GASOLINE_GC, DIESEL_GC, BRENT)]
    weeks = sorted(set.intersection(*(set(leg) for leg in legs)), reverse=True)
    if len(weeks) < 2:
        raise RuntimeError("EIA returned fewer than two weeks with all three spot prices")

    current, prior = (_spread_321(*(leg[week] for leg in legs)) for week in weeks[:2])
    change = current - prior

    _CACHED_PAYLOAD = {
        "fetchedAt": utc_now_iso(),
        "source": "eia.gov",
        "value": round(current, 2),
        "unit": "$/barrel",
        "trend": _trend(change),
        "changeWeekly": round(change, 2),
        "asOf": weeks[0],
    }
    return _CACHED_PAYLOAD


def main(ticker: str) -> None:
    write_json(ticker, "crack_spread.json", fetch_crack_spread())


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "MPC")
