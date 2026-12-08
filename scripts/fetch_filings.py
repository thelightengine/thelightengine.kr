"""Turn recent DART rights-offering filings (유상증자결정) into article data for the site.

Every number in an article comes straight from the filing's structured fields (OpenDART piicDecsn).
Computed values (percentages, the implied price) are labelled as calculations on the page.

Usage: OPENDART_API_KEY=... DATA_GO_KR_KEY=... python3 -I scripts/fetch_filings.py [days]
Writes src/data/articles/<rcept_no>.json and src/data/feed.json.
"""

import json
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import enrich  # noqa: E402

API = "https://opendart.fss.or.kr/api/"
VIEWER = "https://dart.fss.or.kr/dsaf001/main.do?rcpNo="
OUT = Path(__file__).resolve().parent.parent / "src" / "data"
MARKETS = {"Y": "코스피", "K": "코스닥"}
MAX_ARTICLES = 6

# Filing types worth showing in a company's history (patterns match report_nm with spaces removed).
HISTORY_TYPES = [
    ("유상증자", "유상증자"),
    ("전환사채권발행", "전환사채(CB) 발행"),
    ("신주인수권부사채권발행", "신주인수권부사채(BW) 발행"),
    ("감자결정", "감자"),
    ("최대주주변경", "최대주주 변경"),
    ("무상증자", "무상증자"),
    ("횡령", "횡령·배임"),
    ("배임", "횡령·배임"),
    ("매매거래정지", "매매거래 정지"),
    ("관리종목", "관리종목"),
]

# Feed (home marquee and index): the filing types the site writes about.
FEED_TYPES = [
    ("유상증자결정", "유상증자"),
    ("전환사채권발행결정", "전환사채 발행"),
    ("신주인수권부사채권발행결정", "신주인수권부사채 발행"),
    ("감자결정", "감자"),
    ("무상증자결정", "무상증자"),
    ("최대주주변경", "최대주주 변경"),
]

PURPOSES = [
    ("fdpp_fclt", "시설자금"),
    ("fdpp_bsninh", "영업양수자금"),
    ("fdpp_op", "운영자금"),
    ("fdpp_dtrp", "채무상환자금"),
    ("fdpp_ocsa", "타법인 증권 취득자금"),
    ("fdpp_etc", "기타자금"),
]


def get(endpoint, **params):
    params["crtfc_key"] = os.environ["OPENDART_API_KEY"]
    url = API + endpoint + ".json?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=30) as r:
        data = json.load(r)
    if data.get("status") not in ("000", "013"):  # 013 = no data
        raise RuntimeError(f"{endpoint}: {data.get('status')} {data.get('message')}")
    return data


def num(s):
    s = (s or "").replace(",", "").strip()
    return int(s) if re.fullmatch(r"-?\d+", s) else None


def ymd(s):
    return f"{s[:4]}-{s[4:6]}-{s[6:8]}"


def clean(name):
    return re.sub(r"\s+", "", name or "")


def list_filings(bgn, end):
    rows, page = [], 1
    while True:
        d = get("list", bgn_de=bgn, end_de=end, pblntf_ty="B", page_count=100, page_no=page)
        rows += d.get("list", [])
        if page >= int(d.get("total_page", 1) or 1):
            return rows
        page += 1


def history(corp_code, rcept_no):
    start = (date.today() - timedelta(days=365 * 5)).strftime("%Y%m%d")
    d = get("list", corp_code=corp_code, bgn_de=start, end_de=date.today().strftime("%Y%m%d"), page_count=100)
    seen, items = set(), []
    for f in d.get("list", []):
        nm = clean(f["report_nm"])
        if f["rcept_no"] == rcept_no or nm.startswith("[기재정정]") or "소유주식변동" in nm:
            continue
        for pat, label in HISTORY_TYPES:
            if pat in nm:
                key = (f["rcept_dt"], label)
                if key not in seen:
                    seen.add(key)
                    items.append({"date": ymd(f["rcept_dt"]), "type": label, "rcept_no": f["rcept_no"],
                                  "url": VIEWER + f["rcept_no"]})
                break
    return items


def article(f):
    corp = f["corp_code"]
    start = (date.today() - timedelta(days=60)).strftime("%Y%m%d")
    detail = next((x for x in get("piicDecsn", corp_code=corp, bgn_de=start,
                                  end_de=date.today().strftime("%Y%m%d")).get("list", [])
                   if x["rcept_no"] == f["rcept_no"]), None)
    if not detail:
        return None
    new = num(detail["nstk_ostk_cnt"])
    before = num(detail["bfic_tisstk_ostk"])
    if not new or not before:
        return None  # preferred-share-only or missing counts: hold for a human
    purposes = [{"label": label, "amount": num(detail[k])} for k, label in PURPOSES if num(detail[k])]
    total = sum(p["amount"] for p in purposes)
    co = get("company", corp_code=corp)
    city = (co.get("adres") or "").split()[0] if co.get("adres") else None
    return {
        "id": f["rcept_no"],
        "kind": "rights_offering",
        "kind_label": "유상증자",
        "kind_meaning": "새 주식을 발행해 자금을 모읍니다. 주식 수가 늘어 기존 주주의 지분율이 낮아집니다(희석).",
        "date": ymd(f["rcept_dt"]),
        "company": {"name": f["corp_name"], "stock_code": f["stock_code"], "market": MARKETS.get(f["corp_cls"]),
                    "name_en": co.get("corp_name_eng"), "city": city, "founded": co.get("est_dt") and co["est_dt"][:4],
                    "homepage": co.get("hm_url")},
        "headline": f"새 주식 {new:,}주 발행을 결정했습니다",
        "method": detail.get("ic_mthn"),
        "par_value": num(detail.get("fv_ps")),
        "shares": {"before": before, "new": new,
                   "pct_of_before": round(new / before * 100, 2),
                   "pct_of_after": round(new / (before + new) * 100, 2)},
        "funds": {"total": total, "purposes": purposes,
                  "implied_price": round(total / new) if total else None},
        "history": history(corp, f["rcept_no"]),
        "source": {"name": "금융감독원 DART 주요사항보고서(유상증자결정)", "rcept_no": f["rcept_no"],
                   "url": VIEWER + f["rcept_no"]},
    } | {"context": None}


def main():
    days = int(sys.argv[1]) if len(sys.argv) > 1 else 7
    end = date.today()
    rows = list_filings((end - timedelta(days=days)).strftime("%Y%m%d"), end.strftime("%Y%m%d"))
    listed = [r for r in rows if r["corp_cls"] in MARKETS and r["stock_code"].strip()]

    feed = []
    for r in listed:
        nm = clean(r["report_nm"])
        if nm.startswith("[기재정정]"):
            continue
        for pat, label in FEED_TYPES:
            if pat in nm:
                feed.append({"date": ymd(r["rcept_dt"]), "company": r["corp_name"], "type": label,
                             "market": MARKETS[r["corp_cls"]], "rcept_no": r["rcept_no"]})
                break

    (OUT / "articles").mkdir(parents=True, exist_ok=True)
    made = []
    for r in listed:
        nm = clean(r["report_nm"])
        if "유상증자결정" not in nm or nm.startswith("[기재정정]") or r["corp_name"] in {a["company"]["name"] for a in made}:
            continue
        a = article(r)
        if a:
            try:
                a["context"] = enrich.context(a, r["corp_code"])
            except Exception as e:  # context is extra; the article stands on the filing alone
                print("context failed", r["corp_name"], e)
            (OUT / "articles" / f"{a['id']}.json").write_text(json.dumps(a, ensure_ascii=False, indent=1))
            made.append(a)
            print("article", a["date"], a["company"]["name"], a["headline"])
        if len(made) >= MAX_ARTICLES:
            break
    (OUT / "feed.json").write_text(json.dumps(feed, ensure_ascii=False, indent=1))
    print(len(feed), "feed items,", len(made), "articles")


if __name__ == "__main__":
    main()
