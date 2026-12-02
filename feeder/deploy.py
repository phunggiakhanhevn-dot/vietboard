#!/usr/bin/env python3
"""Deploy VietBoard's three packages with gnokey, skipping ones already on-chain.

  p/<addr>/vbchart  ->  r/<addr>/vietboard  ->  r/<addr>/vbcalls

Uses the same GNO_* environment variables as feed.py.
"""
from __future__ import annotations

import math
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feed  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "gno")
PKGS = [
    ("p/vbchart", f"gno.land/p/{feed.ADDR}/vbchart"),
    ("r/vietboard", f"gno.land/r/{feed.ADDR}/vietboard"),
    ("r/vbcalls", f"gno.land/r/{feed.ADDR}/vbcalls"),
]


def on_chain(pkgpath: str) -> bool:
    out = feed.gnokey(["query", "vm/qfile", "-data", pkgpath, "-remote", feed.REMOTE], check=False)
    return "gnomod.toml" in out


def balance() -> int:
    out = feed.gnokey(["query", f"bank/balances/{feed.ADDR}", "-remote", feed.REMOTE], check=False)
    m = re.search(r'"(\d+)ugnot"', out)
    return int(m.group(1)) if m else 0


def addpkg(pkgdir: str, pkgpath: str):
    base = ["maketx", "addpkg", "-pkgpath", pkgpath, "-pkgdir", pkgdir]
    common = ["-chainid", feed.CHAINID, "-remote", feed.REMOTE, "-home", feed.GNO_HOME, "-insecure-password-stdin"]
    pw = feed.password() + "\n"
    for attempt in range(6):
        sim = feed.gnokey(base + ["-gas-wanted", "3000000000", "-gas-fee", "3000000ugnot", "-max-deposit", "100000000ugnot",
                                  "-simulate", "only", *common, feed.GNO_KEY], stdin=pw, check=False)
        m = re.search(r"GAS USED:\s+(\d+)", sim)
        if "OK!" in sim and m and int(m.group(1)) > 0:
            break
        feed.log(f"simulate addpkg {pkgpath} not ready (attempt {attempt + 1}), retrying")
        time.sleep(8)
    else:
        raise RuntimeError(f"simulate addpkg {pkgpath} failed:\n{sim[-3000:]}")
    used = int(m.group(1))
    wanted = int(used * 1.3) + 2_000_000
    fee = max(1, math.ceil(wanted * feed.gas_price() * 1.15))
    dep = re.search(r"STORAGE FEE:\s+(\d+)ugnot", sim)
    feed.log(f"addpkg {pkgpath}: gas {used:,}, fee {fee}ugnot, deposit {dep.group(1) if dep else '?'}ugnot")
    out = feed.gnokey(base + ["-gas-wanted", str(wanted), "-gas-fee", f"{fee}ugnot", "-max-deposit", "100000000ugnot", *common, feed.GNO_KEY],
                      stdin=pw, check=False)
    if "OK!" not in out:
        raise RuntimeError(f"addpkg {pkgpath} failed:\n{out[-3000:]}")
    h = re.search(r"TX HASH:\s+(\S+)", out)
    feed.log(f"addpkg {pkgpath}: OK tx {h.group(1) if h else '?'}")


def wait_enabled(pkgpath: str, timeout=240):
    """The testnet enables a new package a few seconds after addpkg."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        out = feed.gnokey(["query", "vm/qrender", "-data", pkgpath + ":", "-remote", feed.REMOTE], check=False)
        if "data:" in out and "Error" not in out:
            feed.log(f"{pkgpath} is live")
            return
        time.sleep(6)
    raise RuntimeError(f"{pkgpath} not enabled after {timeout}s; see https://gpas.latest.testnets.gno.land")


def main():
    bal = balance()
    feed.log(f"{feed.ADDR} balance: {bal / 1e6:,.3f} GNOT on {feed.CHAINID}")
    if bal < 5_000_000:
        sys.exit("Not enough GNOT. Fund the address at https://faucet.gno.land (Onyx testnet) and retry.")
    for d, path in PKGS:
        if on_chain(path):
            feed.log(f"{path}: already on-chain, skipping")
            continue
        addpkg(os.path.join(ROOT, d), path)
        if path.startswith("gno.land/r/"):
            wait_enabled(path)
        else:
            time.sleep(8)


if __name__ == "__main__":
    main()
