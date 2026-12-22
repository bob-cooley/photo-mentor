"""Tests for the shared retry loop and the Twelve Data call spacing.

Run from this directory:  python3 -m unittest test_common -v
"""
from __future__ import annotations

import unittest
from unittest import mock

import requests

import common
import crack_spread
import energy
import market


def _resp(status: int, headers: dict | None = None) -> requests.Response:
    r = requests.Response()
    r.status_code = status
    r.headers.update(headers or {})
    r._content = b"{}"
    r.url = "https://example.test/x"
    return r


class RetryTests(unittest.TestCase):
    def test_429_waits_then_succeeds(self):
        responses = [_resp(429), _resp(429), _resp(200)]
        with mock.patch("common.requests.request", side_effect=responses), mock.patch("common.time.sleep") as sleep:
            out = common.get("https://example.test/x")
        self.assertEqual(out.status_code, 200)
        self.assertEqual([c.args[0] for c in sleep.call_args_list], [20, 40])

    def test_429_honors_retry_after_and_caps_it(self):
        responses = [_resp(429, {"Retry-After": "30"}), _resp(429, {"Retry-After": "9999"}), _resp(200)]
        with mock.patch("common.requests.request", side_effect=responses), mock.patch("common.time.sleep") as sleep:
            common.get("https://example.test/x")
        self.assertEqual([c.args[0] for c in sleep.call_args_list], [30, common.RATE_LIMIT_MAX_WAIT_SECONDS])

    def test_429_gives_up_after_limit(self):
        responses = [_resp(429)] * (common.RATE_LIMIT_RETRIES + 1)
        with mock.patch("common.requests.request", side_effect=responses) as req, mock.patch("common.time.sleep"):
            with self.assertRaises(requests.exceptions.HTTPError):
                common.get("https://example.test/x")
        self.assertEqual(req.call_count, common.RATE_LIMIT_RETRIES + 1)

    def test_5xx_still_uses_short_backoff(self):
        responses = [_resp(503), _resp(200)]
        with mock.patch("common.requests.request", side_effect=responses), mock.patch("common.time.sleep") as sleep:
            common.get("https://example.test/x")
        self.assertEqual([c.args[0] for c in sleep.call_args_list], [common.RETRY_BACKOFF_SECONDS])

    def test_403_fails_immediately(self):
        with mock.patch("common.requests.request", return_value=_resp(403)) as req, mock.patch("common.time.sleep"):
            with self.assertRaises(requests.exceptions.HTTPError):
                common.get("https://example.test/x")
        self.assertEqual(req.call_count, 1)


class EiaHeaderTests(unittest.TestCase):
    """EIA refuses the default Chrome user agent, so its calls must override it."""

    def _sent_user_agent(self, call) -> str:
        with mock.patch("common.requests.request", return_value=_resp(200)) as req:
            call()
        return req.call_args.kwargs["headers"]["User-Agent"]

    def test_energy_sends_eia_user_agent(self):
        ua = self._sent_user_agent(lambda: energy.fetch_series("k", next(iter(energy.EIA_ROUTES))))
        self.assertEqual(ua, common.EIA_HEADERS["User-Agent"])
        self.assertNotIn("Mozilla", ua)

    def test_crack_spread_sends_eia_user_agent(self):
        ua = self._sent_user_agent(lambda: crack_spread._fetch_rows("k", crack_spread.BRENT, 1))
        self.assertEqual(ua, common.EIA_HEADERS["User-Agent"])
        self.assertNotIn("Mozilla", ua)


class CrackSpreadTests(unittest.TestCase):
    """EIA's published weekly prices for the weeks ending 2026-12-04 and 2026-12-11."""

    GASOLINE = {"2026-12-11": "2.436", "2026-12-04": "2.493"}
    DIESEL = {"2026-12-11": "3.181", "2026-12-04": "3.527"}
    BRENT = {"2026-12-11": "93.49", "2026-12-04": "99.13"}

    def _run(self, gasoline, diesel, brent):
        prices = {crack_spread.GASOLINE_GC: gasoline, crack_spread.DIESEL_GC: diesel, crack_spread.BRENT: brent}

        def rows(_key, series, length):
            return [{"period": p, "value": v} for p, v in prices[series].items()]

        with mock.patch("crack_spread._CACHED_PAYLOAD", None), mock.patch(
            "crack_spread.get_required_env", return_value="k"
        ), mock.patch("crack_spread._fetch_rows", side_effect=rows):
            return crack_spread.fetch_crack_spread()

    def test_all_three_series_are_weekly(self):
        for series in (crack_spread.GASOLINE_GC, crack_spread.DIESEL_GC, crack_spread.BRENT):
            self.assertEqual(series[2], "weekly")

    def test_uses_brent_from_the_same_week(self):
        out = self._run(self.GASOLINE, self.DIESEL, self.BRENT)
        self.assertEqual((out["value"], out["trend"], out["asOf"]), (19.25, "compressing", "2026-12-11"))
        self.assertAlmostEqual(out["changeWeekly"], -0.80, delta=0.011)

    def test_ignores_a_week_missing_from_any_series(self):
        out = self._run(self.GASOLINE, self.DIESEL, {"2026-12-18": "80.00", **self.BRENT})
        self.assertEqual((out["value"], out["asOf"]), (19.25, "2026-12-11"))

    def test_fails_without_two_common_weeks(self):
        with self.assertRaises(RuntimeError):
            self._run(self.GASOLINE, self.DIESEL, {"2026-12-11": "93.49"})


class SpacingTests(unittest.TestCase):
    def test_consecutive_twelvedata_calls_are_spaced(self):
        market._last_call_at = 0.0
        clock = [1000.0]
        slept = []

        def fake_sleep(s):
            slept.append(s)
            clock[0] += s

        with mock.patch("market.time.monotonic", side_effect=lambda: clock[0]), \
             mock.patch("market.time.sleep", side_effect=fake_sleep), \
             mock.patch("market.get", return_value=_resp(200)):
            market._td_get("https://example.test/a")  # first call: no wait needed
            clock[0] += 1.0
            market._td_get("https://example.test/b")  # 1s later: must wait the remainder
        self.assertEqual(len(slept), 1)
        self.assertAlmostEqual(slept[0], market.MIN_SECONDS_BETWEEN_CALLS - 1.0)


class FailureRecordTests(unittest.TestCase):
    def test_records_type_and_status_but_not_message(self):
        import os
        import tempfile

        resp = _resp(429)
        exc = requests.exceptions.HTTPError("429 for https://x.test/q?apikey=SECRET123", response=resp)
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "f.txt")
            with mock.patch.dict(os.environ, {"PIPELINE_FAILURES_FILE": path}):
                common.record_failure("market", "MPC", exc)
                common.record_failure("refinery_attacks", None, RuntimeError("boom"))
            text = open(path).read()
        self.assertEqual(text, "market for MPC (HTTPError 429)\nrefinery_attacks (RuntimeError)\n")
        self.assertNotIn("SECRET123", text)

    def test_noop_without_env_var(self):
        import os

        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("PIPELINE_FAILURES_FILE", None)
            common.record_failure("market", "MPC", RuntimeError("x"))  # must not raise


if __name__ == "__main__":
    unittest.main()
