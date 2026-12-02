import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import series as S  # noqa: E402
import feed  # noqa: E402

FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "rows_sample.json")


class SeriesTest(unittest.TestCase):
    def test_fixed_point(self):
        s = next(x for x in S.ALL if x.key == "fx.vcb.eur.sell")
        self.assertEqual(s.to_fixed(29148.42), 2914842)
        self.assertEqual(s.to_fixed("26370"), 2637000)
        g = next(x for x in S.ALL if x.key == "gold.world.usd")
        self.assertEqual(g.to_fixed(3645.090088), 364509)
        self.assertEqual(g.to_fixed(0.005), 1)  # half up

    def test_spec_is_valid(self):
        for line in S.spec().splitlines():
            f = line.split("|")
            self.assertEqual(len(f), 7, line)
            self.assertIn(f[1], ("gold", "fx", "fuel", "rates"))
            self.assertRegex(f[0], r"^[a-z0-9._-]{1,48}$")
        self.assertEqual(len({s.key for s in S.ALL}), len(S.ALL))

    def test_extract_fixture(self):
        with open(FIX) as fh:
            rows = json.load(fh)
        v = S.extract(rows)
        self.assertEqual(len(v), len(S.ALL))
        self.assertEqual(v["gold.sjc.bar.sell"], 134900000)
        self.assertEqual(v["fx.vcb.usd.sell"], 2637000)
        self.assertEqual(v["fuel.ron95v"], 21050)
        self.assertEqual(v["rates.vcb.vnd.12m"], 540)

    def test_extract_skips_zero_and_missing(self):
        rows = [{"source": "PNJ", "productCode": "PNJ-N24K", "location": "Ho Chi Minh City", "buyVndPerLuong": 0, "sellVndPerLuong": None}]
        self.assertEqual(S.extract(rows), {})


class PlanTest(unittest.TestCase):
    def test_plan_changed_and_heartbeat(self):
        now = 1_000_000
        values = {"gold.sjc.bar.sell": 100, "gold.sjc.bar.buy": 90, "fuel.ron95v": 21050}
        onchain = {
            "gold.sjc.bar.sell": (100, now - 3600),  # unchanged, fresh -> skip
            "gold.sjc.bar.buy": (80, now - 3600),  # changed -> publish
            "fuel.ron95v": (21050, now - feed.HEARTBEAT),  # unchanged, stale -> heartbeat
        }
        lines = feed.plan(values, onchain, now)
        self.assertEqual(lines, [f"gold.sjc.bar.buy=90@{now}", f"fuel.ron95v=21050@{now}"])

    def test_plan_new_series(self):
        self.assertEqual(feed.plan({"fx.vcb.usd.sell": 1}, {}, 5), ["fx.vcb.usd.sell=1@5"])

    def test_parse_go_string(self):
        out = 'height: 0\ndata: ("gold.a=1@2\\nfx.b=3@4\\n" string)\n'
        self.assertEqual(feed.parse_go_string(out), "gold.a=1@2\nfx.b=3@4\n")


if __name__ == "__main__":
    unittest.main()
