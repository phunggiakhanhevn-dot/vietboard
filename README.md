# 🇻🇳 VietBoard

**Vietnam's everyday prices, on-chain.** SJC and PNJ gold, world gold in VND, the US dollar at Vietcombank, BIDV and Techcombank, Petrolimex fuel prices and bank savings rates, published to a [Gno.land](https://gno.land) realm every few hours, with history, readable by anyone and by any other realm.

_Giá vàng SJC/PNJ, vàng thế giới, tỷ giá USD, giá xăng và lãi suất tiết kiệm, ghi lên blockchain Gno.land, có lịch sử, realm nào cũng đọc được._

| | |
|---|---|
| **Realm (gnoweb)** | https://onyx.testnets.gno.land/r/g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh/vietboard |
| **Calls game (gnoweb)** | https://onyx.testnets.gno.land/r/g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh/vbcalls |
| **Chart package** | https://onyx.testnets.gno.land/p/g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh/vbchart |
| **Web app** | https://vietboard.surge.sh |
| **Network** | Gno.land testnet Onyx (`onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`) |
| **Demo video** | see the [latest release](https://github.com/phunggiakhanhevn-dot/vietboard/releases) |

![VietBoard rendered in gnoweb](docs/screenshots/gnoweb-home.png)

## Why

In Vietnam people check the gold price, the dollar rate, petrol and savings rates every day, on a dozen bank and shop websites. Most of them show only today's number, in different units, with no history and no API. VietBoard puts them in one place, keeps the history on a public chain, and turns them into a feed that any Gno app can use with one import.

## What's in the box

| Part | Path | What it does |
|---|---|---|
| **`vietboard` realm** | [`gno/r/vietboard`](gno/r/vietboard) | The oracle. 36 series in 4 categories, a bounded ring of 180 points per series, allow-listed publishers, a read API for other realms, and a gnoweb dashboard with on-chain SVG charts, insights, category pages, series pages and an API page. |
| **`vbcalls` realm** | [`gno/r/vbcalls`](gno/r/vbcalls) | **VietBoard Calls**, a prediction game and the reference consumer: call UP or DOWN on SJC gold, world gold or the dollar; the next VietBoard print settles it. Scores, streaks and a leaderboard on-chain; one-click tx links in gnoweb. |
| **`vbchart` package** | [`gno/p/vbchart`](gno/p/vbchart) | Pure helpers: fixed-point formatting, basis-point changes, unicode and SVG sparklines, multi-line SVG charts with XML escaping and colour validation. |
| **Feeder** | [`feeder/`](feeder) | Python. Runs two public Apify actors, maps their rows to fixed-point points, publishes only changed values (plus a daily heartbeat), then settles open calls. Gas is sized by simulation. |
| **Web app** | [`web/`](web) | Static page that reads the realm straight from the RPC node (no backend): cards, gold-vs-world chart with tooltips, gold calculator, all tables with sparklines, EN/VI toggle. |

### Data sources

The feeder calls two public actors on Apify, published by the same team:
[`khanhresearch/vietnam-gold-prices`](https://apify.com/khanhresearch/vietnam-gold-prices) (SJC, PNJ, world spot) and
[`khanhresearch/vietnam-finance-rates`](https://apify.com/khanhresearch/vietnam-finance-rates) (Vietcombank, BIDV and Techcombank FX, Petrolimex fuel, Vietcombank and BIDV deposit rates).
They read the public websites of those companies. SJC bar prices before the first on-chain day were back-filled from SJC's own published daily history (`feeder/fixtures/sjc_history_*.json`); SJC bar prices are the same in every branch.

## The realm API

All values are **fixed-point integers**; `Decimals(key)` tells you where the point goes. No floats, so every realm gets exactly the same numbers.

```go
import vb "gno.land/r/g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh/vietboard"

price, at, ok := vb.Latest("gold.sjc.bar.sell") // VND per lượng, unix time observed
bps, ok := vb.PremiumBps()                       // SJC premium over world gold, 1843 = 18.43%
v, at, ok := vb.ValueAt("fx.vcb.usd.sell", 12)   // the 12th print ever (2 decimals)
pts := vb.History("fuel.ron95v", 30)             // last 30 points, a copy
```

| Function | Returns |
|---|---|
| `Latest(key) (value, at int64, ok bool)` | newest value and when it was observed |
| `ValueAt(key, seq) (value, at int64, ok bool)` | point number `seq` (1 = first ever); `ok=false` once it rotated out |
| `Seq(key) int` | number of points ever published |
| `History(key, n) []Point` / `HistoryText(key, n) string` | last `n` points, oldest first |
| `Decimals(key) int`, `GetInfo(key) (Info, bool)`, `Keys(category) []string` | metadata (EN and VI labels, unit, source) |
| `PremiumBps() (int64, bool)` | SJC bar sell vs world gold in VND |
| `Snapshot() string`, `Meta() string`, `Stats()` | whole-board reads for off-chain clients |

Write side: `Define(spec)` and `Publish(batch)` (publishers only), `AddPublisher`, `RemovePublisher`, `TransferAdmin` (admin only).
Batch format, one point per line: `key=value@unixSeconds`. Points not newer than the latest one are skipped, values must be positive, and points more than an hour in the future are refused, so re-running the feeder is harmless.

Read the whole board without a wallet:

```sh
gnokey query vm/qeval -remote https://rpc.onyx.testnets.gno.land:443 \
  -data 'gno.land/r/g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh/vietboard.Snapshot()'
```

### Series

| Category | Keys |
|---|---|
| gold | `gold.sjc.bar.{buy,sell}`, `gold.sjc.ring.{buy,sell}`, `gold.pnj.ring.{buy,sell}`, `gold.world.usd`, `gold.world.vnd`, `gold.world.silver.usd` |
| fx | `fx.{vcb,bidv,tcb}.usd.{buy,sell}`, `fx.vcb.{eur,jpy,cny,krw,sgd,gbp}.sell` |
| fuel | `fuel.ron95v`, `fuel.ron95iii`, `fuel.e5ron92`, `fuel.diesel`, `fuel.kerosene` |
| rates | `rates.{vcb,bidv}.vnd.{1m,3m,6m,12m,24m}` |

Units: 1 lượng (tael) = 37.5 g = 10 chỉ. FX is VND per unit of foreign currency. Fuel is VND per liter, zone 1, VAT included. Rates are % per year for individuals.

## VietBoard Calls

1. Get test GNOT from the [faucet](https://faucet.gno.land) (Onyx) and connect a Gno wallet such as [Adena](https://adena.app).
2. Open the [game page](https://onyx.testnets.gno.land/r/g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh/vbcalls) and click **▲ UP** or **▼ DOWN** next to a market. gnoweb builds the `MakeCall(key, dir)` transaction for your wallet.
3. When the feeder publishes the next print it calls `Settle()`; anyone can call it too. A correct call is +10, a wrong one −5, no change is a push.

Or from the command line:

```sh
gnokey maketx call -pkgpath gno.land/r/g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh/vbcalls -func MakeCall \
  -args gold.sjc.bar.sell -args up -gas-fee 1000000ugnot -gas-wanted 20000000 \
  -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 YOURKEY
```

## Run it yourself

Requirements: Go 1.24+, Python 3.10+, the gno toolchain at the tag the testnet runs (`v1.8.1`).

```sh
git clone --branch v1.8.1 --depth 1 https://github.com/gnolang/gno && (cd gno/gnovm && go install ./cmd/gno) && (cd gno/gno.land && go install ./cmd/gnokey) && (cd gno/contribs/gnodev && go install .)

# tests
cd gno && gno test ./...           # vbchart, vietboard, vbcalls
cd ../feeder && python3 -m unittest -v

# local chain + gnoweb on http://127.0.0.1:8888, then feed it the saved fixture
cd ../gno && gnodev local -add-account g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh=10000000000ugnot .
cd ../feeder && GNO_REMOTE=http://127.0.0.1:26657 GNO_CHAINID=dev GNO_HOME=… GNO_PASSWORD_FILE=… \
  python3 feed.py --rows fixtures/rows_sample.json --backfill fixtures/sjc_history_2026-10-01_2026-12-02.json

# web app against the local chain
cd ../web && python3 -m http.server 8090   # open http://127.0.0.1:8090/?rpc=http://127.0.0.1:26657&web=http://127.0.0.1:8888&chain=dev
```

Deploying under your own address means changing the address in the `gnomod.toml` files, `admin` in `store.gno` and the paths in `keys.gno`, `vbcalls` and the feeder.

## Design notes

- **Bounded storage.** Each series keeps the last 180 points. Sequence numbers keep counting, so a consumer can always tell whether a point rotated out (`ValueAt` returns `ok=false`).
- **Cheap feeds.** The feeder only publishes changed values, plus one heartbeat per value per day, in a single transaction. Gas wanted and fee come from `-simulate only` and the chain's current gas price.
- **Safe rendering.** Every label goes through `sanitize.InlineText`/`TableCell`; unknown path segments are never echoed; SVG text is XML-escaped and colours are validated hex.
- **Values, not pointers.** The read API returns copies (`Info`, `[]Point`), never pointers into realm state.
- **Honest data.** Every point carries the time it was observed and the block it was published in. No value is invented: when a source has nothing, the series is simply not updated.

## Tests

- `gno/p/vbchart`: formatting, rounding, sparklines, SVG escaping and colour injection.
- `gno/r/vietboard`: define/publish, stale and future points, access control, publisher management, ring rotation and sequence numbers, every render route, path injection.
- `gno/r/vbcalls`: calls, duplicate and invalid calls, settlement (win, loss, push), leaderboard order, player page.
- `feeder`: fixed-point conversion, spec validity, extraction from real actor output, publish planning (change vs heartbeat), qeval parsing.

## Credits

- Gno standard packages from the [gno repository](https://github.com/gnolang/gno) (used under the license published in that repository): `gno.land/p/nt/avl`, `ufmt`, `mux`, `uassert`, `testutils`, `markdown/sanitize`, and `gno.land/p/moul/txlink`.
- Price data: public websites of SJC, PNJ, Vietcombank, BIDV, Techcombank and Petrolimex, collected by the two Apify actors above; world gold and silver spot via the gold actor.
- Fonts in the web app: system fonts only. No third-party scripts, trackers or analytics.

## License

Apache-2.0. Built by **VN Data Tools**. Data is informational, copied from public sources, may be delayed, and is not financial advice. VietBoard is an independent project and is not run or endorsed by Gno.land.
