# The Light Engine — thelightengine.kr

The Korean market, organised: each day's close by market and sector, the day's filings, and filing articles
written from the numbers in the filing. Facts and labelled calculations only. 투자 권유가 아닙니다.

Built with Astro, GSAP and Lenis. Hosted on Cloudflare Pages.

## Data

- Daily market recap: read at build time from the kstock-data API (`/v1/market`), which a nightly job writes
  from 금융위원회 주식시세정보 (data.go.kr) and 금융감독원 OpenDART. A saved copy in `src/data/market.json`
  keeps the build working if the API cannot be reached.
- Filing articles and the filing feed: written nightly by the kstock-data job and read at build time from its public API (`/v1/articles`). Articles saved in `src/data/articles/*.json` stay published, and `src/data/feed.json` is used if the API cannot be reached. `KSTOCK_API=<url>` points the build at another copy of the API, for testing.
  Keys come from the environment (`OPENDART_API_KEY`, `DATA_GO_KR_KEY`), never from files.

## Commands

```sh
npm install
npm run dev          # local preview at localhost:4321
npm run build        # static site in dist/
AD_PREVIEW=1 npm run build   # show placeholders where ad slots go
```
