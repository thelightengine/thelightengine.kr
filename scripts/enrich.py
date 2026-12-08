"""Context for a filing article, from public sources only.

- Prices, market cap, listed shares: 금융위원회 주식시세정보 (data.go.kr, getStockPriceInfo_V2).
- Financial statements and insider reports: 금융감독원 OpenDART.
Every value is either a field from those sources or a plain calculation from them (labelled as such on the page).
"""

import json
import os
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path

DART = "https://opendart.fss.or.kr/api/"
PRICE = "https://apis.data.go.kr/1160100/GetStockSecuritiesInfoService_V2/getStockPriceInfo_V2"
VIEWER = "https://dart.fss.or.kr/dsaf001/main.do?rcpNo="
CACHE = Path(__file__).resolve().parent / ".cache"


def dart(endpoint, **params):
    params["crtfc_key"] = os.environ["OPENDART_API_KEY"]
    with urllib.request.urlopen(DART + endpoint + ".json?" + urllib.parse.urlencode(params), timeout=30) as r:
        return json.load(r)


def price_api(**params):
    q = urllib.parse.urlencode({"resultType": "json", **params})
    url = f"{PRICE}?serviceKey={os.environ['DATA_GO_KR_KEY']}&{q}"
    with urllib.request.urlopen(url, timeout=60) as r:
        body = json.load(r)["response"]["body"]
    items = body.get("items") or {}
    items = items.get("item", []) if isinstance(items, dict) else []
    return items if isinstance(items, list) else [items]


def num(s):
    try:
        return int(str(s).replace(",", "").strip())
    except (TypeError, ValueError):
        return None


def iso(d):
    return f"{d[:4]}-{d[4:6]}-{d[6:8]}"


# ---------------------------------------------------------------- prices

def history(code, years=3):
    begin = (date.today() - timedelta(days=365 * years + 10)).strftime("%Y%m%d")
    rows = [r for r in price_api(likeSrtnCd=code, beginBasDt=begin, numOfRows=2000) if r.get("srtnCd") == code]
    rows = [{"date": iso(r["basDt"]), "close": num(r["clpr"]), "marcap": num(r["mrktTotAmt"]),
             "shares": num(r["lstgStCnt"])} for r in rows]
    return sorted([r for r in rows if r["close"]], key=lambda r: r["date"])


def market_day(d):
    """All listed stocks' close and market cap on one day (cached)."""
    CACHE.mkdir(exist_ok=True)
    f = CACHE / f"day-{d}.json"
    if f.exists():
        return json.loads(f.read_text())
    out = {r["srtnCd"]: [num(r["clpr"]), num(r["mrktTotAmt"]), r.get("mrktCtg")]
           for r in price_api(basDt=d.replace("-", ""), numOfRows=5000)}
    if out:
        f.write_text(json.dumps(out))
    return out


def market_move(d0, d1, market):
    """Market-cap-weighted change of every stock in the same market between two closes, in %."""
    a, b = market_day(d0), market_day(d1)
    num_, den = 0.0, 0.0
    for code, (c0, cap0, m) in a.items():
        if m != market or code not in b or not c0 or not cap0 or not b[code][0]:
            continue
        num_ += cap0 * (b[code][0] / c0 - 1)
        den += cap0
    return round(num_ / den * 100, 2) if den else None


# ---------------------------------------------------------------- statements

REPORTS = [("11014", 9), ("11012", 6), ("11013", 3), ("11011", 12)]


def _acc(rows, sj, *names):
    names = {n.replace(" ", "") for n in names}
    for r in rows:
        if r.get("sj_div") == sj and r["account_nm"].replace(" ", "") in names:
            return num(r.get("thstrm_amount"))
    return None


def latest_statement(corp):
    """Cash, operating cash flow and balance sheet from the most recent filed report (consolidated if any)."""
    year = date.today().year
    for y in (year, year - 1):
        for code, months in REPORTS:
            for fs in ("CFS", "OFS"):
                d = dart("fnlttSinglAcntAll", corp_code=corp, bsns_year=str(y), reprt_code=code, fs_div=fs)
                rows = d.get("list") or []
                if d.get("status") != "000" or not rows:
                    continue
                cash = _acc(rows, "BS", "현금및현금성자산")
                ocf = _acc(rows, "CF", "영업활동현금흐름", "영업활동으로인한현금흐름", "영업활동으로 인한 현금흐름")
                liab = _acc(rows, "BS", "부채총계")
                eq = _acc(rows, "BS", "자본총계")
                period = {"11013": "1분기", "11012": "반기", "11014": "3분기", "11011": "사업연도"}[code]
                return {"period": f"{y}년 {period}", "months": months, "consolidated": fs == "CFS",
                        "cash": cash, "ocf": ocf, "liabilities": liab, "equity": eq,
                        "debt_ratio": round(liab / eq * 100, 1) if liab and eq and eq > 0 else None,
                        "rcept_no": rows[0].get("rcept_no")}
    return None


def quarters(corp, fs="CFS"):
    """Quarterly revenue and operating income for the last two years (Q4 = year − first three quarters)."""
    out = {}
    year = date.today().year
    for y in (year - 2, year - 1, year):
        got = {}
        for code in ("11013", "11012", "11014", "11011"):
            d = dart("fnlttSinglAcnt", corp_code=corp, bsns_year=str(y), reprt_code=code)
            rows = [r for r in d.get("list") or [] if r.get("fs_div") == fs]
            if not rows and fs == "CFS":
                rows = [r for r in d.get("list") or [] if r.get("fs_div") == "OFS"]
            if not rows:
                continue
            pick = lambda nm: next((num(r.get("thstrm_amount")) for r in rows if r["account_nm"].replace(" ", "") == nm), None)
            got[code] = {"revenue": pick("매출액"), "op": pick("영업이익"),
                         "net": pick("당기순이익") if pick("당기순이익") is not None else pick("당기순이익(손실)")}
        q = {}
        for i, code in enumerate(("11013", "11012", "11014"), 1):
            if code in got:
                q[i] = got[code]
        if "11011" in got and all(i in q for i in (1, 2, 3)):
            q[4] = {k: (got["11011"][k] - sum(q[i][k] or 0 for i in (1, 2, 3))) if got["11011"][k] is not None else None
                    for k in ("revenue", "op", "net")}
        for i, v in q.items():
            out[f"{y} Q{i}"] = v
    keys = sorted(out)[-8:]
    return [{"q": k, **out[k]} for k in keys]


# ---------------------------------------------------------------- insiders

def insiders(corp, around, days=180):
    since = (datetime.strptime(around, "%Y-%m-%d") - timedelta(days=days)).strftime("%Y-%m-%d")
    rows = []
    for r in dart("elestock", corp_code=corp).get("list") or []:
        if r["rcept_dt"] < since:
            continue
        rows.append({"date": r["rcept_dt"], "who": r["repror"], "role": " ".join(x for x in (r.get("isu_exctv_ofcps"), r.get("isu_main_shrholdr")) if x and x != "-"),
                     "change": num(r.get("sp_stock_lmp_irds_cnt")), "after": num(r.get("sp_stock_lmp_cnt")),
                     "pct_after": r.get("sp_stock_lmp_rate"), "url": VIEWER + r["rcept_no"]})
    rows.sort(key=lambda r: r["date"], reverse=True)
    start = since.replace("-", "")
    plans = [{"date": iso(f["rcept_dt"]), "title": f["report_nm"].strip(), "who": f["flr_nm"], "url": VIEWER + f["rcept_no"]}
             for f in dart("list", corp_code=corp, bgn_de=start, page_count=100).get("list") or []
             if "거래계획" in f["report_nm"]]
    return {"trades": rows[:8], "plans": plans[:5]}


# ---------------------------------------------------------------- assemble

def context(article, corp):
    code, filed = article["company"]["stock_code"], article["date"]
    h = history(code)
    if not h:
        return {}
    before = [r for r in h if r["date"] < filed]
    base = before[-1] if before else h[0]
    last = h[-1]
    year_ago = next((r for r in h if r["date"] >= (date.fromisoformat(last["date"]) - timedelta(days=365)).isoformat()), h[0])
    market = {"코스피": "KOSPI", "코스닥": "KOSDAQ"}.get(article["company"]["market"])
    st = latest_statement(corp)
    qs = quarters(corp)
    funds = article["funds"]["total"]
    ttm_rev = sum(q["revenue"] or 0 for q in qs[-4:]) if len(qs) >= 4 and all(q["revenue"] is not None for q in qs[-4:]) else None

    ctx = {
        "asof": last["date"],
        "price": {"close": last["close"], "marcap": last["marcap"], "shares": last["shares"],
                  "high_1y": max(r["close"] for r in h if r["date"] >= year_ago["date"]),
                  "low_1y": min(r["close"] for r in h if r["date"] >= year_ago["date"]),
                  "ret_1y": round((last["close"] / year_ago["close"] - 1) * 100, 1)},
        "series": [[r["date"], r["close"]] for r in h[-130:]],
        "reaction": {"base_date": base["date"], "base_close": base["close"], "last_date": last["date"],
                     "last_close": last["close"], "stock": round((last["close"] / base["close"] - 1) * 100, 2),
                     "market": market_move(base["date"], last["date"], market) if market and last["date"] > base["date"] else None,
                     "market_name": article["company"]["market"]},
        "shares_3y": {"from_date": h[0]["date"], "from": h[0]["shares"], "to": last["shares"],
                      "pct": round((last["shares"] / h[0]["shares"] - 1) * 100, 1) if h[0]["shares"] else None},
        "scale": {"marcap": round(funds / base["marcap"] * 100, 1) if base["marcap"] else None,
                  "cash": round(funds / st["cash"] * 100, 1) if st and st.get("cash") else None,
                  "revenue": round(funds / ttm_rev * 100, 1) if ttm_rev else None,
                  "marcap_value": base["marcap"], "marcap_date": base["date"],
                  "cash_value": st and st.get("cash"), "revenue_value": ttm_rev},
        "statement": st,
        "quarters": qs,
        "insiders": insiders(corp, filed),
    }
    last4 = qs[-4:]
    ttm_net = sum(q["net"] for q in last4) if len(last4) == 4 and all(q.get("net") is not None for q in last4) else None
    eq = st and st.get("equity")
    mc = last["marcap"]
    ctx["valuation"] = {
        "asof": last["date"], "marcap": mc, "ttm_net": ttm_net, "equity": eq,
        "per": round(mc / ttm_net, 1) if mc and ttm_net and ttm_net > 0 else None,
        "pbr": round(mc / eq, 2) if mc and eq and eq > 0 else None,
        "roe": round(ttm_net / eq * 100, 1) if ttm_net is not None and eq and eq > 0 else None,
        "equity_period": st and st.get("period"),
    }
    if st and st.get("ocf") is not None and st.get("cash"):
        monthly = st["ocf"] / st["months"]
        ctx["runway"] = {"monthly_ocf": round(monthly), "months": round(st["cash"] / -monthly, 1) if monthly < 0 else None}
    return ctx
