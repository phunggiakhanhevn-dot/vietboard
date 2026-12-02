#!/usr/bin/env python3
"""VietBoard feeder.

Runs the two public Apify actors, converts their rows into fixed-point
points and publishes the changed ones to the VietBoard realm on Gno.land
with one `Publish` transaction. Then it calls `vbcalls.Settle` so open
predictions are resolved by the new print.

Configuration (environment variables):
  APIFY_TOKEN_FILE   file holding an Apify API token
  GNO_HOME           gnokey home with the publisher key (default ~/.config/gno)
  GNO_KEY            key name (default "feeder")
  GNO_PASSWORD_FILE  file with that key's password
  GNO_REMOTE         RPC (default https://rpc.onyx.testnets.gno.land:443)
  GNO_CHAINID        chain id (default onyx-1)
  VB_REALM           realm path (default gno.land/r/<feeder>/vietboard)
  VB_CALLS_REALM     calls realm path

Usage:
  feed.py                 fetch + publish changed values
  feed.py --dry-run       fetch and print the batch, send nothing
  feed.py --define        (re)send the series definitions first
  feed.py --backfill FILE publish SJC bar daily history from a saved gold-actor dataset
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import series as S  # noqa: E402

ICT = timezone(timedelta(hours=7))
ADDR = "g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh"
REMOTE = os.environ.get("GNO_REMOTE", "https://rpc.onyx.testnets.gno.land:443")
CHAINID = os.environ.get("GNO_CHAINID", "onyx-1")
REALM = os.environ.get("VB_REALM", f"gno.land/r/{ADDR}/vietboard")
CALLS = os.environ.get("VB_CALLS_REALM", f"gno.land/r/{ADDR}/vbcalls")
GNO_HOME = os.environ.get("GNO_HOME", os.path.expanduser("~/.config/gno"))
GNO_KEY = os.environ.get("GNO_KEY", "feeder")
HEARTBEAT = 20 * 3600  # re-publish an unchanged value at most this often
GNOKEY = os.environ.get("GNOKEY", "gnokey")


def log(*a):
    print(datetime.now(ICT).strftime("%Y-%m-%d %H:%M:%S"), *a, flush=True)


# ---------------------------------------------------------------- Apify

def apify_token() -> str:
    path = os.environ.get("APIFY_TOKEN_FILE")
    if path:
        return open(path).read().strip()
    tok = os.environ.get("APIFY_TOKEN", "").strip()
    if not tok:
        sys.exit("set APIFY_TOKEN_FILE or APIFY_TOKEN")
    return tok


def _req(url: str, token: str, body: dict | None = None, timeout: int = 300):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method="POST" if data is not None else "GET",
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def run_actor(actor: str, inp: dict, token: str, wait_s: int = 600) -> list[dict]:
    """Start an actor run, wait for it, return its dataset items."""
    base = "https://api.apify.com/v2"
    run = _req(f"{base}/acts/{actor}/runs?waitForFinish=60", token, inp)["data"]
    deadline = time.time() + wait_s
    while run["status"] in ("READY", "RUNNING") and time.time() < deadline:
        run = _req(f"{base}/actor-runs/{run['id']}?waitForFinish=60", token)["data"]
    if run["status"] != "SUCCEEDED":
        raise RuntimeError(f"{actor} run {run['id']} ended {run['status']}")
    items = _req(f"{base}/datasets/{run['defaultDatasetId']}/items?clean=1&format=json", token)
    log(f"{actor}: {len(items)} rows")
    return items


def fetch_rows(token: str) -> list[dict]:
    gold = run_actor("khanhresearch~vietnam-gold-prices", {"sources": ["SJC", "PNJ", "WORLD"]}, token)
    fin = run_actor("khanhresearch~vietnam-finance-rates",
                    {"categories": ["fuel", "exchange_rate", "deposit_rate"], "banks": ["Vietcombank", "BIDV", "Techcombank"]}, token)
    return gold + fin


# ---------------------------------------------------------------- chain

def gnokey(args: list[str], stdin: str | None = None, check=True) -> str:
    p = subprocess.run([GNOKEY, *args], input=stdin, capture_output=True, text=True, timeout=180)
    out = p.stdout + p.stderr
    if check and p.returncode != 0:
        raise RuntimeError(f"gnokey {args[0]} {args[1] if len(args) > 1 else ''} failed:\n{out[-2000:]}")
    return out


def qeval(expr: str) -> str:
    return gnokey(["query", "vm/qeval", "-data", f"{REALM}.{expr}", "-remote", REMOTE])


def parse_go_string(out: str) -> str:
    m = re.search(r'data: \((".*")\s+string\)', out, re.S)
    if not m:
        raise RuntimeError("unexpected qeval output: " + out[:300])
    return json.loads(m.group(1))


def chain_snapshot() -> dict[str, tuple[int, int]]:
    """{key: (value, at)} of what is on-chain now. Empty if realm has no data."""
    try:
        s = parse_go_string(qeval("Snapshot()"))
    except RuntimeError as e:
        if "unexpected qeval output" in str(e):
            raise
        log("snapshot failed:", str(e).splitlines()[-1][:200])
        return {}
    out = {}
    for line in s.splitlines():
        k, rest = line.split("=", 1)
        v, at = rest.split("@")
        out[k] = (int(v), int(at))
    return out


def defined_keys() -> set[str]:
    out = qeval('Keys("")')
    return set(re.findall(r'\("([a-z0-9._-]+)" string\)', out))


def password() -> str:
    path = os.environ.get("GNO_PASSWORD_FILE")
    return open(path).read().strip() if path else os.environ.get("GNO_PASSWORD", "")


def call(pkgpath: str, func: str, args: list[str], dry: bool = False) -> str:
    base = ["maketx", "call", "-pkgpath", pkgpath, "-func", func]
    for a in args:
        base += ["-args", a]
    common = ["-chainid", CHAINID, "-remote", REMOTE, "-home", GNO_HOME, "-insecure-password-stdin"]
    pw = password() + "\n"
    sim = gnokey(base + ["-gas-wanted", "3000000000", "-gas-fee", "3000000ugnot", "-simulate", "only", *common, GNO_KEY], stdin=pw, check=False)
    m = re.search(r"GAS USED:\s+(\d+)", sim)
    if "OK!" not in sim or not m or int(m.group(1)) == 0:
        raise RuntimeError(f"{func} simulation failed:\n" + sim[-2000:])
    used = int(m.group(1))
    wanted = int(used * 1.3) + 1_000_000
    price = gas_price()
    fee = max(1, math.ceil(wanted * price * 1.15))
    log(f"{func}: simulated gas {used:,}, wanted {wanted:,}, fee {fee}ugnot")
    if dry:
        return sim
    out = gnokey(base + ["-gas-wanted", str(wanted), "-gas-fee", f"{fee}ugnot", *common, GNO_KEY], stdin=pw)
    if "OK!" not in out:
        raise RuntimeError("tx failed:\n" + out[-2000:])
    h = re.search(r"TX HASH:\s+(\S+)", out)
    log(f"{func}: OK tx {h.group(1) if h else '?'}")
    return out


_price = None


def gas_price() -> float:
    global _price
    if _price is None:
        out = gnokey(["query", "auth/gasprice", "-remote", REMOTE])
        gas = int(re.search(r'"gas":\s*"?(\d+)', out).group(1))
        price = int(re.search(r'"price":\s*"(\d+)ugnot"', out).group(1))
        _price = price / gas
    return _price


# ---------------------------------------------------------------- logic

def plan(values: dict[str, int], onchain: dict[str, tuple[int, int]], now: int) -> list[str]:
    lines = []
    for s in S.ALL:
        if s.key not in values:
            continue
        v = values[s.key]
        last = onchain.get(s.key)
        if last is None or last[0] != v or now - last[1] >= HEARTBEAT:
            if last is not None and now <= last[1]:
                continue
            lines.append(f"{s.key}={v}@{now}")
    return lines


def backfill_lines(path: str, onchain: dict[str, tuple[int, int]]) -> list[str]:
    """SJC bar buy/sell daily history (nationwide price; any branch row works)."""
    rows = json.load(open(path))
    today = datetime.now(ICT).strftime("%Y-%m-%d")
    by_date: dict[str, dict] = {}
    for r in rows:
        if r.get("source") == "SJC" and str(r.get("product", "")).startswith("Vàng SJC 1L") and r.get("priceDate"):
            if r["priceDate"] < today:
                by_date.setdefault(r["priceDate"], r)
    lines = []
    for d in sorted(by_date):
        r = by_date[d]
        at = int(datetime.strptime(d, "%Y-%m-%d").replace(hour=12, tzinfo=ICT).timestamp())
        for key, field in (("gold.sjc.bar.buy", "buyVndPerLuong"), ("gold.sjc.bar.sell", "sellVndPerLuong")):
            last = onchain.get(key)
            if last is None or at > last[1]:
                lines.append(f"{key}={int(r[field])}@{at}")
    return lines


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--define", action="store_true")
    ap.add_argument("--backfill")
    ap.add_argument("--rows", help="use a saved JSON list of actor rows instead of running the actors")
    ap.add_argument("--no-settle", action="store_true")
    a = ap.parse_args()

    keys = defined_keys()
    missing = [s for s in S.ALL if s.key not in keys]
    if a.define or missing:
        todo = S.ALL if a.define else missing
        log(f"defining {len(todo)} series")
        call(REALM, "Define", [S.spec(todo)], dry=a.dry_run)

    onchain = chain_snapshot()
    if a.backfill:
        lines = backfill_lines(a.backfill, onchain)
        log(f"backfill: {len(lines)} points")
        for i in range(0, len(lines), 60):
            call(REALM, "Publish", ["\n".join(lines[i:i + 60])], dry=a.dry_run)
        onchain = chain_snapshot()

    rows = json.load(open(a.rows)) if a.rows else fetch_rows(apify_token())
    values = S.extract(rows)
    log(f"extracted {len(values)}/{len(S.ALL)} series")
    lines = plan(values, onchain, int(time.time()))
    log(f"publishing {len(lines)} changed/heartbeat points")
    if a.dry_run:
        print("\n".join(lines))
    if lines:
        call(REALM, "Publish", ["\n".join(lines)], dry=a.dry_run)
        if not a.no_settle and not a.dry_run:
            try:
                call(CALLS, "Settle", [])
            except RuntimeError as e:
                log("settle skipped:", str(e).splitlines()[0][:200])


if __name__ == "__main__":
    main()
