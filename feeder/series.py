"""Series definitions and the mapping from Apify actor rows to VietBoard points.

Every value is converted to a fixed-point integer with the series' decimals.
"""
from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Callable, Iterable


@dataclass(frozen=True)
class Series:
    key: str
    category: str
    decimals: int
    unit: str
    label: str
    label_vi: str
    source: str
    pick: Callable[[dict], bool]  # selects the row
    field: str  # numeric field of that row

    def spec_line(self) -> str:
        for f in (self.unit, self.label, self.label_vi, self.source):
            assert "|" not in f and "\n" not in f and len(f) <= 80, f
        return "|".join([self.key, self.category, str(self.decimals), self.unit, self.label, self.label_vi, self.source])

    def to_fixed(self, value) -> int:
        q = Decimal(str(value)) * (Decimal(10) ** self.decimals)
        return int(q.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def _sjc(product_prefix: str, location: str = "Hồ Chí Minh"):
    return lambda r: r.get("source") == "SJC" and str(r.get("product", "")).startswith(product_prefix) and r.get("location") == location


def _pnj(code: str):
    return lambda r: r.get("source") == "PNJ" and r.get("productCode") == code and r.get("location") == "Ho Chi Minh City"


def _world(code: str):
    return lambda r: r.get("source") == "World spot" and r.get("productCode") == code


def _fx(bank: str, ccy: str):
    return lambda r: r.get("category") == "exchange_rate" and r.get("source") == bank and r.get("currency") == ccy


def _fuel(product_en: str):
    return lambda r: r.get("category") == "fuel" and r.get("productEn") == product_en


def _dep(bank: str, tenors: Iterable[str]):
    tenors = set(tenors)
    return lambda r: (r.get("category") == "deposit_rate" and r.get("source") == bank and r.get("currency") == "VND"
                      and r.get("tenor") in tenors and r.get("customerType", "individual") == "individual")


L = "VND/lượng"
GOLD = [
    Series("gold.sjc.bar.buy", "gold", 0, L, "SJC gold bar 1L, buy", "Vàng miếng SJC 1L, mua vào", "SJC", _sjc("Vàng SJC 1L"), "buyVndPerLuong"),
    Series("gold.sjc.bar.sell", "gold", 0, L, "SJC gold bar 1L, sell", "Vàng miếng SJC 1L, bán ra", "SJC", _sjc("Vàng SJC 1L"), "sellVndPerLuong"),
    Series("gold.sjc.ring.buy", "gold", 0, L, "SJC 99.99 ring, buy", "Nhẫn SJC 99,99%, mua vào", "SJC", _sjc("Vàng nhẫn SJC 99,99% 1 chỉ"), "buyVndPerLuong"),
    Series("gold.sjc.ring.sell", "gold", 0, L, "SJC 99.99 ring, sell", "Nhẫn SJC 99,99%, bán ra", "SJC", _sjc("Vàng nhẫn SJC 99,99% 1 chỉ"), "sellVndPerLuong"),
    Series("gold.pnj.ring.buy", "gold", 0, L, "PNJ 999.9 plain ring, buy", "Nhẫn trơn PNJ 999.9, mua vào", "PNJ", _pnj("PNJ-N24K"), "buyVndPerLuong"),
    Series("gold.pnj.ring.sell", "gold", 0, L, "PNJ 999.9 plain ring, sell", "Nhẫn trơn PNJ 999.9, bán ra", "PNJ", _pnj("PNJ-N24K"), "sellVndPerLuong"),
    Series("gold.world.usd", "gold", 2, "USD/oz", "World gold spot (XAU)", "Vàng thế giới (XAU)", "World spot", _world("XAU"), "priceUsdPerOunce"),
    Series("gold.world.vnd", "gold", 0, L, "World gold in VND", "Vàng thế giới quy đổi", "World spot", _world("XAU"), "worldEquivalentVndPerLuong"),
    Series("gold.world.silver.usd", "gold", 2, "USD/oz", "World silver spot (XAG)", "Bạc thế giới (XAG)", "World spot", _world("XAG"), "priceUsdPerOunce"),
]

FX = []
for bank, short in (("Vietcombank", "vcb"), ("BIDV", "bidv"), ("Techcombank", "tcb")):
    FX.append(Series(f"fx.{short}.usd.buy", "fx", 2, "VND", f"USD, {bank} buy (transfer)", f"USD {bank} mua chuyển khoản", bank, _fx(bank, "USD"), "buyTransfer"))
    FX.append(Series(f"fx.{short}.usd.sell", "fx", 2, "VND", f"USD, {bank} sell", f"USD {bank} bán ra", bank, _fx(bank, "USD"), "sell"))
for ccy, name in (("EUR", "Euro"), ("JPY", "Japanese yen"), ("CNY", "Chinese yuan"), ("KRW", "Korean won"), ("SGD", "Singapore dollar"), ("GBP", "British pound")):
    FX.append(Series(f"fx.vcb.{ccy.lower()}.sell", "fx", 2, "VND", f"{ccy} ({name}), Vietcombank sell", f"{ccy} Vietcombank bán ra", "Vietcombank", _fx("Vietcombank", ccy), "sell"))

V = "VND/liter"
FUEL = [
    Series("fuel.ron95v", "fuel", 0, V, "Petrol E10 RON 95-V", "Xăng E10 RON 95-V", "Petrolimex", _fuel("E10 RON 95-V"), "zone1PriceVnd"),
    Series("fuel.ron95iii", "fuel", 0, V, "Petrol E10 RON 95-III", "Xăng E10 RON 95-III", "Petrolimex", _fuel("E10 RON 95-III"), "zone1PriceVnd"),
    Series("fuel.e5ron92", "fuel", 0, V, "Petrol E5 RON 92", "Xăng E5 RON 92", "Petrolimex", _fuel("E5 RON 92-II"), "zone1PriceVnd"),
    Series("fuel.diesel", "fuel", 0, V, "Diesel DO 0.001S-V", "Dầu DO 0,001S-V", "Petrolimex", _fuel("DO 0,001S-V"), "zone1PriceVnd"),
    Series("fuel.kerosene", "fuel", 0, V, "Kerosene 2-K", "Dầu hỏa 2-K", "Petrolimex", _fuel("2-K Kerosene"), "zone1PriceVnd"),
]

TENORS = {
    "1m": ("1 month", "1-months"),
    "3m": ("3 months", "3-months"),
    "6m": ("6 months", "6-months"),
    "12m": ("12 months", "12-months"),
    "24m": ("24 months", "24-months"),
}
RATES = []
for bank, short in (("Vietcombank", "vcb"), ("BIDV", "bidv")):
    for t, names in TENORS.items():
        months = t[:-1]
        RATES.append(Series(f"rates.{short}.vnd.{t}", "rates", 2, "%/yr", f"{bank} {months}-month savings", f"{bank} tiết kiệm {months} tháng", bank,
                            _dep(bank, names), "ratePercentPerYear"))

ALL = GOLD + FX + FUEL + RATES


def extract(rows: list[dict]) -> dict[str, int]:
    """Return {key: fixed-point value} for every series found in rows."""
    out: dict[str, int] = {}
    for s in ALL:
        for r in rows:
            if s.pick(r):
                v = r.get(s.field)
                if v is None or v == "" or float(v) <= 0:
                    continue
                out[s.key] = s.to_fixed(v)
                break
    return out


def spec(series: Iterable[Series] = ALL) -> str:
    return "\n".join(s.spec_line() for s in series)
