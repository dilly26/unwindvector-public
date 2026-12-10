# UnwindVector - Private build, security and plan

**Owner · Dilip Kumar Mahato**
**Updated · 10 December 2026, India time**
**Target · Long Tail, Trading & Financial Markets**
**Deliverable · Public responsive web app, server-side analytics, reproducible source repository and ≤3-minute demo. This planning document is private.**

**Competition priority** · First prove one live, read-only wallet-to-USDC rehearsal. Then show the same position across up to five verified pools and publish a small, honestly scoped recent-trade validation sample. These are build targets. Real pool coverage, endpoint entitlement, measured accuracy and originality relative to other entries still need verification.

## Product direction and launch use case · 10 December update

The 11 December release plan in [plan.md](plan.md) covers the live CoinGecko explorer, wallet-approved Jupiter token swaps, Raydium liquidity pool discovery and fee share, Solana Explorer activity, and the revised Liquidity Provider and Treasury workflows. It governs the current release. Only the short end-user README is published to the public GitHub repository. Keep source code, this plan, operational setup and test evidence private.

The product helps a Solana holder decide how much of a position to convert to USDC and understand how liquidity affects the outcome. The first useful run starts with a user choosing a supported pool, entering their own holdings and limits, and comparing the resulting cash across current and reduced-liquidity conditions. A liquidity provider can enter the LP units they hold and the units they want to redeem. A treasury user can enter starting USDC and a target to see a modeled cushion or shortfall. Each result leads to an editable amount, a calculation ledger and source records.

### Simple manual-entry workflow

Use **Unwind Preview** as the customer-facing name for the calculation workspace, and **Run preview** for its primary action. Keep the existing API path and stored receipt versions compatible. The separate `USER_GUIDE.md` explains the workflow for end users.

1. Choose **Spot trader**, **Liquidity provider** or **Treasury**, then choose a live pool or the separately identified fictional practice pool.
2. Enter token holdings, LP units held and units to redeem where relevant, cash target, outside liquidity withdrawal and maximum sale cost. Visible position and limit fields start empty. Zero is an explicit entry where a field does not apply. Reading a public wallet may show observed balances for reference, while the user enters the amounts to assess.
3. Optional advanced settings describe starting USDC, percentage of tokens sold, an earlier outside sale, cost buffer and USDC/USD haircut. Explain the initial assumptions alongside their editable controls. Validate decimals and percentages in context and identify missing or unsupported inputs.
4. Run the calculation. Show modeled USDC, the cash target outcome, sale cost, source and scenario next to each other. Give a clear action such as changing the size or reviewing the ledger. Mark the fictional example and live pool data by their actual sources. Changing an input invalidates the displayed result until it is recalculated.
5. Replace the old methodology paragraph with a concise **How to use the calculator** guide covering choosing a pool, entering amounts, and comparing the results. Use positive, practical wording: “Review the cash comparison, fees and source times to decide what to do next.”

### Live market indicators and outcome quality

The market panel displays CoinGecko Solana pool names, base-token USD price, 24-hour change, 24-hour volume, reported reserves, and available buy/sell counts. When live configuration is active, refresh every 60 seconds while the page is visible, with a manual refresh and the time of the last successful check. Display an error and identify retained data as potentially outdated after an unsuccessful refresh. The displayed check time is an app retrieval time; do not present it as an exchange execution timestamp. Verify pool program, pair, mints, source freshness and supported configuration before using a selected pool for a calculation. CoinGecko market coverage and execution support can differ.

For a useful outcome, show the largest tested position meeting the user's entered conditions, or explain why the available evidence is incomplete. Profit-oriented analysis requires the user's actual entry cost, size, all relevant fees and a defined observation period. A future signal must disclose its calculation, data age and coverage, identify transaction costs, and be tested against out-of-sample outcomes before it is presented as an actionable profit indicator. Track precision, recall, false signals, latency and realized net outcomes without inventing results. The 60-second market refresh is an ordinary monitoring interval and is not a high-frequency trading system.

### Verified calculation and release acceptance

- Keep token, USDC and LP quantities in atomic integer units. Enforce mint precision and the supported u64 range, distinguish zero from missing data, preserve the locked LP floor and reject unspendable inventory and zero-output legs.
- Verify each withdrawal and sale against official Raydium CPMM reserve and fee arithmetic, including fee rounding and fee-bucket exclusions. Keep outside and user proceeds in separate ledgers, apply actions in order, and assert conservation at each step. Record the calculation version and preserve previously saved receipts.
- Before a release, reproduce the independent 190.909090 / 184.615384 USDC fixture, compare supported live pool cases with protocol data and fee settings, and test different sizes, decimal precisions, boundary amounts, zero, stale prices, missing timestamps, provider failures and invalid inputs. Treat live authentication, timestamps, quote availability and independent protocol checks as separate evidence. A successful fixture test alone does not establish live execution accuracy.
- Confirm a first-time user can find a market, enter their amounts, read the outcome and locate the ledger on desktop and mobile. Check keyboard access, accessible labels, error messages, source attribution and the last-check indicator.
- Production readiness requires a configured CoinGecko key, Solana RPC, shared quota storage and a verified eligible pool; OCI access, domain, HTTPS and external smoke tests; and a documented privacy and security review. Preserve a clear live-unavailable state during an upstream outage. The public repository and demo must meet the competition's submission requirements.

## Codex execution brief

Open this private plan as task context while working in the dedicated **UnwindVector** repository. Keep it outside the repository and outside the application or Docker build context. Use this brief to begin the Codex task.

> Implement UnwindVector using this plan. Inspect the workspace and applicable project instructions first. Build the paper rehearsal engine and a complete fixture workflow. Then implement the verified live provider path, read-only wallet lookup, OCI deployment artifacts and public submission materials. Run tests and fix failures as you go. When secure credentials and authorized infrastructure are available, verify a real live run and deploy the tested release. Return the public HTTPS URL and release SHA after an external smoke test. Report the exact blocker for any step that cannot run and finish the independent work.

| Gate              | Codex action and required evidence                                                                                                                                                                                                                                                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository        | Use its own project folder, dependency lockfile and distinct repository. Inspect the directory before changing files. Record actual build dates and do not import LaunchTrace source or data.                                                                                                                                                                          |
| Fixture engine    | Implement deterministic bigint state transitions. Run the integer oracle fixtures before UI or live integration. Verify 190.909090 and 184.615384 USDC for the included zero-fee case and never show fixture values as live.                                                                                                                                           |
| Live path         | Read secrets from the chosen environment only. Run the entitled CoinGecko and Solana smoke checks, verify at least one pool, and complete a signed-out wallet-to-receipt run with visible source times. Record redacted verification.                                                                                                                                  |
| Release package   | Produce working source, README, .env.example, tests and deploy configs. Keep staged file paths and built image free of plans, credentials and private input. Execute clean install, unit, browser and production-build checks.                                                                                                                                         |
| Deployment        | OCI is the intended host. Verify current authentication, assigned VM, DNS and approval for any public or paid changes that require it. On a VM shared with LaunchTrace, attach only the UnwindVector app behind its own Caddy host config and loopback port. Check for existing services before changing listener configuration. Preserve verified rollback artifacts. |
| Public submission | Test the public links signed out. Prepare a video script, capture the required screenshots, and use the Trading listing. Publication and actual submission occur only when authorized and applicable platform access is available.                                                                                                                                     |

Missing CoinGecko access should block claims about live data, and missing OCI access should block deployment. Neither blocks the fixture workflow, app build, tests, deploy package or submission draft. Use honest statuses in the handoff. Ask for credential or console setup through a secure environment or user-controlled sign-in flow.

## 1. Start here

UnwindVector answers **“How much USDC could I recover if this Solana position had to be unwound into a thinner pool?”** A trader enters a position size and cash floor. The app takes one verified Solana pool snapshot, computes the baseline and applies a hypothetical liquidity withdrawal before replaying the same user action. The result shows starting cash, projected proceeds, shortfall or cushion and the step that changed it. CoinGecko supplies market discovery, reference marks and relevant historical context. Raydium accounts read from Solana supply the actual vault balances and fee configuration.

The differentiator is an **ordered reserve replay with an auditable exit receipt**. Each swap or LP withdrawal changes the reserves used by the next action. The same engine serves a spot trader, an LP and a treasury operator. The primary demo needs one working Solana pool and one compelling position. Use the UnwindVector name and slug consistently. Verify the domain and the repo name before securing them, and treat name uniqueness as an availability check rather than a trademark claim.

### First decisions and dependencies

| Item              | Choice and verification                                                                                                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Form factor       | One responsive web app, with mobile and desktop layouts. Browser guest flow opens without an account.                                                                                                                                                                                                                           |
| Track             | Trading & Financial Markets for this product. Analytics is viable only if the main output changes to a recurring, sourced research product readers can share. Enter the project once.                                                                                                                                           |
| Cloud             | OCI Compute in your tenancy's home region, single Ubuntu LTS VM to start. Public HTTPS through Caddy, loopback-only app ingress, private application cache. Use A1 Flex if shape, image and allocation are available.                                                                                                           |
| OCI access        | The last known state is MFA recovery. Confirm the reset through the existing official Oracle support channel, enroll a new factor and a supported recovery method, then verify an authenticated console session. Use the approved ownership-verification channel for any account details. Start all local work now.             |
| Domain            | Use a hostname you control. Point its A record to the OCI IPv4 address, and create AAAA only after IPv6 routing and security are verified. Check reserved public IPv4 availability and any cost before allocation.                                                                                                              |
| Live providers    | One authorized CoinGecko API key and a Solana mainnet RPC service with enough throughput. Check each endpoint with your actual entitlement. Keep keys out of public tools, code, screenshots and this file.                                                                                                                     |
| Launch scope      | Paper rehearsal. The app never requests a seed phrase, holds funds, signs results, assembles swap transactions or sends orders. No login needed for the core path.                                                                                                                                                              |
| Cost and capacity | Before launching, check existing resources, Always Free labels, home-region availability, expected compute/IP/storage/DNS/egress costs and plan limits. Set a budget alert if available and inspect charges. Oracle may reclaim idle free compute. Keep a rebuild path and avoid purchasing capacity without your own decision. |

[OCI Free Tier](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm) · [Always Free resource details](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) · [Oracle MFA factor reset](https://docs.oracle.com/en-us/iaas/Content/Identity/users/reset-authentication-factors-user-accounts.htm)

## 2. Rules, ideas and dates

| Organizer requirement                                                      | How the submission satisfies it                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Individuals and teams worldwide subject to the platform and regional terms | Confirm account standing and eligibility in both policies. Verify any entrant-specific eligibility and prize receipt questions with the organizer.                                                                                                                                                                                                                                 |
| Build 1–15 Dec 2026                                                       | Keep dated commits and a release tag during the build window. If using existing code, describe the clearly separate feature built from 1 Dec in the README. Credit original assets and dependencies.                                                                                                                                                                               |
| One project, one track                                                     | Submit UnwindVector under Trading. Teams can enter different projects in different tracks and win once per track. One prize per project.                                                                                                                                                                                                                                           |
| CoinGecko data central                                                     | CoinGecko identifies active candidates from discovery and recent trades, supplies reference marks for the cost ceiling and selects validation trades. Show the supported candidate count, recent activity and source times. Use the Solana snapshot for protocol arithmetic.                                                                                                       |
| Meaningful Solana use                                                      | Read and verify supported mainnet pool, program, config, vault and mint state. Read-only wallet address lookup is part of the guest workflow. Trading permits paper trading and either mainnet or devnet. Reporting profits is unnecessary.                                                                                                                                        |
| Public demo and source                                                     | Submit the live OCI HTTPS URL and public GitHub source. A no-UI entry may use its repo as the demo under the rules. Judges can open this app without login.                                                                                                                                                                                                                        |
| README                                                                     | Setup, placeholder-only .env.example, how CoinGecko and Solana are used, 2–4 screenshots/GIFs and the applicable work-window statement. Put supplemental public documentation in the repo.                                                                                                                                                                                        |
| Video                                                                      | Anyone-with-link access on YouTube, Loom or X, maximum 3 minutes. Check viewing signed out.                                                                                                                                                                                                                                                                                        |
| Attribution                                                                | Display linked CoinGecko or GeckoTerminal credit according to the source and guide wherever market data appears, including charts and generated output. Credit RPC separately. Use official assets if displaying sponsor logos.                                                                                                                                                    |
| Judging                                                                    | Demonstrate one concrete user decision, core use of CoinGecko, reproducible installation, meaningful Solana integration and a clear UX. Trading emphasizes accurate numbers and visible risk. Analytics emphasizes original, accurate and shareable insight.                                                                                                                       |
| Exclusions                                                                 | Working build and original engine required. Mockups and concept-only videos are insufficient. Superficial CoinGecko use, lightly reskinned templates/Builder Kit recipes, leaked keys, fabricated results and entering one project in multiple tracks can disqualify.                                                                                                              |
| Analyst key and public updates                                             | Claim one key for this project. Published allowance is 500k calls and 500 RPM with REST and WebSocket through 31 Dec. No key sharing, publication, sale, data resale, abuse or limit circumvention. Webhooks are outside complimentary access. Posting progress with @coingecko_api and @superteam is encouraged. Keep private implementation detail and credentials out of posts. |

| Date                                     | UTC          | India        | Nepal        |
| ---------------------------------------- | ------------ | ------------ | ------------ |
| Complimentary Analyst application closes | 12 Dec 23:59 | 13 Dec 05:29 | 13 Dec 05:44 |
| Internal submission target               | 14 Dec 12:30 | 14 Dec 18:00 | 14 Dec 18:15 |
| Official submissions close               | 15 Dec 23:59 | 16 Dec 05:29 | 16 Dec 05:44 |

Results are scheduled for 22 Dec. Prizes are 3,000 / 2,000 / 1,250 USDC for places 1–3 plus one-year Lite plans valued at $5,988 each. Places 4–5 get one-year Analyst plans valued at $1,548 each. Plan prizes activate under the winner's CoinGecko account, with the account email due via private form within 14 days of announcement and activation scheduled by 15 Jan 2027. A current paying customer uses a new account for the award. The subscription cannot be redeemed, transferred, paused, extended or rolled over. Fair-use and API terms apply. Places can remain unawarded.

[Trading listing](https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data) · [Analytics listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data) · [Event home](https://superteam.fun/earn/hackathon/long-tail) · [Builder Kit and deadline](https://faint-thicket-5vqq.here.now/start/index.html) · [Analyst access form](https://tally.so/r/4arjxO) · [Regional requirements](https://support.coingecko.com/hc/en-us/articles/51759637961881-Excluded-Countries-List) · [Platform terms](https://superteam.fun/earn/terms-of-use.pdf) · [Data attribution](https://brand.coingecko.com/resources/attribution-guide)

### All sponsor ideas and their relevance

| Prompt                                    | Data and decision for UnwindVector                                                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Analytics · Launchpad survival           | Pool creation and OHLCV. Separate study requiring launch cohorts, a precise activity/liquidity definition, and follow-up coverage at 7/30 days.     |
| Analytics · Narrative rotation           | Categories and historic market caps. Separate study with a documented denominator and category-overlap handling.                                    |
| Analytics · Live chart embeds            | Pool/coin OHLCV and holder history. Later shareable research view if data rights and retention permit it.                                           |
| Analytics · Public treasury company risk | Holdings, purchases, reference marks and company valuation. Separate from the user-entered USDC cash-floor check.                                   |
| Analytics · Daily market recap           | Movers, trending pools, global figures and Coin Insights. Separate generator that labels explanations and source evidence.                          |
| Trading · Survivorship-aware backtester  | Historical pools/trades and point-in-time selection. Later research extension with explicit fee and cost assumptions.                               |
| Trading · LP planner                     | Pool discovery, reserves and OHLCV. Incorporate LP redemption and liquidation first. Add fee income and impermanent-loss modeling after validation. |
| Trading · Funding and basis              | Derivatives data and spot price. Later dedicated module with contract and interval normalization.                                                   |
| Trading · Execution-quality report       | Trades and candles. Incorporate pre-trade benchmark and pool impact now. Consider post-trade fill comparisons later.                                |
| Trading · Tokenized-asset premium        | RWA and external reference prices. Later, with issuer/mint verification and aligned market hours and marks.                                         |

If you choose Analytics instead, build the **Solana Exit Liquidity Brief** generator. Run a documented stress scenario on a fixed eligible pool basket and produce a dated table of proceeds changes, median/range, missingness and source links. Ship the running generator plus its sample output. Take one track decision before recording and submitting.

## 3. Product scope and screens

### Trader job, model signal and action

| User need               | Input and result                                                                                                                                             | Follow-up action                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Position sizing         | Enter token amount and optional cost ceiling. Show projected USDC, pool impact, reference gap and the requested/half/quarter size comparison when available. | Select a smaller tested amount and rerun. “Largest tested” applies only to the three evaluated sizes. |
| Liquidity disappearance | Set outside LP withdrawal percentage. Show starting and stressed reserves and incremental effect on the user's sale.                                         | Raise or lower shock size and review the ledger.                                                        |
| LP unwind               | Enter LP units, redemption fraction and fraction of withdrawn tokens sold. Show withdrawn USDC, token proceeds, downstream swap and residual tokens.         | Compare partial and full exits under the same snapshot.                                                 |
| Treasury cash floor     | Enter starting spendable USDC, selected inventory and target. Show modeled ending cash after an explicit optional cost buffer.                               | Inspect remaining exposure, excluded balances and gap.                                                  |
| Trust and freshness     | Show source age and coverage, one pool address and slot, the origin of each input, fees and assumptions.                                                     | Refresh snapshot or review offline practice while live data is unavailable.                             |

Treat these as product hypotheses. Before publishing user validation claims, record one short task tryout from each available role or label the reviewer a proxy. Capture what the reviewer understood, any mistakes interpreting impact versus fees, and their actual time to result.

**Must ship** · Read-only wallet lookup and manual entry, at least one verified actively traded Raydium CPMM token/USDC pool, CoinGecko discovery and recent activity, token/USDC reference marks and cost-ceiling check, outside-liquidity withdrawal, user sale, cash-floor comparison, ordered ledger, source evidence, labeled offline practice and a static original 3D-style poster. Keep the guest path and wallet lookup independent of authentication. A dated live capture can support the video when labeled with its capture time. Practice fixtures stay in the practice route.

**Build next, in this order** · Compare up to 3–5 eligible pools for the exact same token mint/USDC pair, validate a small CoinGecko-sourced recent-trade sample, add LP redemption followed by sale, then add the trader size ladder if time permits. One or two qualifying pools are valid fallback coverage. Wallet lookup reports observed balances at a slot and surfaces frozen/unsupported holdings. Native SOL and wrapped SOL are distinct. Read balances on explicit request and keep raw addresses out of logs and storage.

**Later** · Interactive WebGL/React Three Fiber, earlier-sale stress, OHLCV views, private saved runs, optional login, multiple pool engines, routed quote comparison, notifications and longer-term analytics. A useful and polished single-market product can meet the hackathon judging criteria without these dependencies.

### Frontend and copy

| Surface        | Composition and copy                                                                                                                                                                                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing        | Wordmark, hero **“See what you can cash out.”**, one sentence **“Rehearse a Solana exit before liquidity changes.”**, primary **Try live example**, secondary **Try practice**, one realistic 3D coin-cube scene.                                                 |
| Unwind Preview | Compact segmented **Trade / LP / Treasury** where implemented. Visible labels **Market**, **Position size**, **Cash floor**, **Liquidity removed**. Put denomination/unit beside each field. CTA **Run preview**. Show optional controls on disclosure. |
| Results        | Matched **Baseline** and **Stress** cards with identical numerical scales. Bold projected USDC first, then **Short by 2.38 USDC** or **Cash floor met**. Label **Modeled** near the result. Price impact, reference gap and network costs use their own labels. |
| Details        | One **View calculation** drawer with source timestamps, slot, market ID, steps, fees and assumptions. Keep relevant attribution beside the data.                                                                                                                                        |
| Errors         | **Price unavailable · Refresh** or **Pool snapshot stale · Retry**. Preserve inputs and accessible inline errors. Mark practice prominently. Confirm value changes on rerun via a polite live region.                                                                           |

**Visual direction.** Warm pearl canvas #F7F8F4, white controls, deep charcoal #202521, muted gray-green #4D5650 with sage and lilac selection and rose shortfall. Avoid dark blue and orange throughout. Use Inter or Geist with tabular numerals. Soft shadows, ample spacing and a responsive two-column desktop layout put the decision first. Mobile shows market, amount and CTA before the decorative scene. Use a clear focus ring and descriptive/visible labels. Any positive or negative status has text and an icon or shape.

**3D asset brief.** Build an original Blender scene with four subtly frosted ceramic cubes, brushed silver bevels, embossed neutral SOL, ETH, BTC and USDC lettering, soft studio lights and contact shadows. Render a compressed WebP/AVIF poster as the first-load visual. ETH/BTC cubes are decorative; use “Solana” near the market selector and only show verified supported mints in the picker. Archive editable original assets and their provenance privately or publish selected licensed assets. For the hackathon ship the poster as a normal image. Export a simplified GLB after submission if interaction adds value. Use a lazy-loaded scene with modest textures, capped DPR, reduced-motion handling and the poster as fallback. No price, form control or accessibility label belongs only in WebGL. Aim for a 150 KB initial poster budget, ≥4.5:1 regular-text and ≥3:1 essential UI contrast, keyboard operability, 200% zoom and measured mobile LCP below 2.5 s under a documented profile. Measure before publishing claims.

## 4. Architecture and repository

One Next.js App Router and TypeScript project supplies the UI and first-party JSON API. Use a supported Node LTS line pinned across CI, Docker and local development. The replay engine depends only on validated domain inputs and can run in tests without credentials. CoinGecko and RPC adapters live in server-only modules. An internal Valkey container holds quota counters and, where allowed, bounded short-lived public market cache. No personal database is needed for the guest release.

```mermaid
flowchart TD
  U["Guest browser"] -->|HTTPS| C["Caddy on OCI"]
  C -->|Loopback| A["Next.js UI and API"]
  A --> M["Data validation"]
  A --> V["Internal Valkey quota"]
  M --> G["CoinGecko REST"]
  M --> S["Solana RPC"]
  M --> E["Deterministic replay"]
  E --> A
```

| Path to build                                  | Responsibility                                                                                           |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| src/app and src/components                     | Homepage, forms, results, accessible evidence and lazy scene.                                            |
| src/app/api/markets and src/app/api/rehearsals | Bounded read endpoints and rehearsal orchestration.                                                      |
| src/server/providers                           | CoinGecko and Solana adapters with timeouts, validation, redaction and budgets.                          |
| src/server/pools                               | Verified supported pools, account mapping, canonical mints and chain validation.                         |
| src/domain/replay                              | Atomic arithmetic, wallet and outside ledger, signed benchmark and versioning.                           |
| fixtures and tests                             | Synthetic pool state, sanitized public evidence if permitted, engine/contract/e2e checks.                |
| public and deploy                              | Optimized original art assets, Dockerfile/Compose, Caddy example, public deployment notes.               |
| README.md and .env.example                     | Public onboarding and placeholders. Keep environment files and this plan outside the public source tree. |

### HTTP contract

| Endpoint               | Behavior                                                                                                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET /api/markets       | Return at most curated supported markets with mint, display label and market metadata. Treat names/icons as untrusted. No provider tokens in query URLs, redirects or responses.                                                                   |
| POST /api/rehearsals   | Strict JSON with market ID, mode, amount decimal strings, optional LP units and stress percentages, cash floor and optional buffer. Rebuild effective pool state on server. Return both scenario results with receipt/version and source evidence. |
| GET /api/health/live   | Cheap process liveness. No dependency calls, credentials or internals.                                                                                                                                                                             |
| GET /api/health/ready  | Cheap internal check of effective configuration/cache readiness. Prefer loopback for the detailed version. Monitor genuine provider success separately through one quota-bounded synthetic rehearsal.                                              |
| POST /api/wallets/read | Required bounded guest lookup of supported SPL accounts. Validate the address, use the configured RPC, return source slots and coverage. Private, no-store. Keep the address out of logs and public share links.                                   |

**API outcomes** · 400 malformed schema, 413 size cap, 415 unsupported content type, 422 invalid market/amount or unsupported pool state, 429 client quota with retry information, 503 unavailable dependency or evidence. Report field errors and stable public reason codes. Differentiate an incomplete verdict caused by a stale mark from a failed pool snapshot. Put limits on string length, decimal places, u64 range, action count and total latency. Treat unknown numeric fields as absent evidence instead of defaulting to zero.

**Receipt** · Use engine/schema version, scenario convention, retrieval timestamps, data status, chain commitment/slot, network/program/pool/mints and exact normalized inputs. Include before/after balances, excluded holdings and fee buckets. Use deterministic input-and-snapshot fingerprint with stable ordering for repeatability. Do not publish fingerprints of private wallet runs or allow them to be enumerated. Return only evidence useful for verification. No implied trade execution or prescriptive trade signals.

## 5. Data wiring and model

1. **CoinGecko discovery.** Query eligible token top pools or the pool-by-address endpoint. Check network and mint relationships against RPC. Pin one verified market ID. CoinGecko volume/liquidity fields give context. They cannot substitute for exact program balances.
2. **Price benchmark.** Fetch token and Solana USDC together from GET /onchain/simple/networks/solana/token_price/{addresses} on the authorized base URL. For complimentary Pro credentials use the x-cg-pro-api-key header server-side. Verify response shape, positive values, both addresses, timestamp availability and consistent provider context. Compute token USDC mark from token USD divided by USDC USD. Handle a missing or stale mark with an unavailable benchmark. Initial token/USDC threshold is 5 minutes subject to data suitability. Record last trade plus fetch time, and avoid interpreting a recent fetch as a recent trade.
3. **Pool snapshot.** Discover dependent accounts from the pool, then re-read the pool/config/vaults/mints together via getMultipleAccounts at a consistent commitment; verify those addresses still agree. Compare context with a current trusted head at the same commitment. Start with a 30-second retrieval limit and a configured maximum slot lag validated on the RPC used. Reject future or contradictory metadata. Recheck in tests that mode and provenance survive serialization.
4. **Supported configuration.** Validate program owner, Raydium layout and pool flags, both SPL mint programs, vault mint/authority and fee settings. Require canonical Circle USDC by mint. Exclude Token-2022, lending/leveraged positions, CLMM, pools with creator fees enabled and unresolved cases in the first engine. Subtract accrued protocol, fund and creator fee buckets from vault balances exactly. Use program internal LP supply and the protocol-verified locked floor. The documentation reports 100 locked *atomic* units for this CPMM program.
5. **Apply withdrawals and sales.** Use BigInt for arbitrary-safe intermediate products and bound serialized quantities to the underlying supported ranges. An outside withdrawal removes floor(h × outside spendable LP) and credits only the outside actor. Compute withdrawal amounts pro rata using current internal LP supply and protocol rounding. The user's LP action credits their wallet and reduces the reserve/LP state. An exact-input user sale subtracts the rounded trade fee before calculating output and adds gross input minus protocol/fund portions back into the net reserve. The LP share remains in the pool. Preserve invariant checks where appropriate, advance reserve state after each action and compare with independently calculated exact-in and withdrawal cases under the pinned program layout. Reject overspending, impossible order and positive sales that round to zero output. Keep before/after balances for both actors.
6. **Separate the cost measures.** Pool impact compares the sale's fee-free average to the pre-leg marginal rate for that same pool. Reference gap bps uses marked token input versus modeled USDC output and can be negative. Fee splits are already reflected in swap output. Report known fees without deducting them twice. Market benchmark and pool marginal price can diverge. Mark unmodeled network/account/priority costs as unknown or accept a clearly named user cost buffer. For fixed USDC floors use ending modeled USDC minus that buffer. Retain residual tokens separately.
7. **Stress scenario.** Clone the same snapshot and starting holdings into each scenario. Run outside withdrawal before the modeled user steps. Add an optional earlier sell later. Keep original CoinGecko marks fixed for baseline and stress reference-gap comparison and show any separately documented shocked mark as its own measure. Every scenario is hypothetical and carries its assumptions. Spot size tests do not represent a routed quote.
8. **Historical context.** Add a correctly oriented completed OHLCV window only if the actual plan and pool support it. Print period, coverage and quote denomination. Omit unobserved intervals instead of filling them by guess. Candles contextualize price changes, while liquidity shock acts on reserves. Do not infer historical on-chain depth directly from candles.

**Exact zero-fee fixture with six decimals.** Start with 1,100 units of each reserve and internal supply of 1,100 LP units. Use an illustrative 100 LP-unit lock, 100 user LP units and no initial user cash. Baseline withdrawal returns 100 token + 100 USDC. Selling the token returns 90.909090 USDC. If outsiders first remove half their 900 available LP units, the user's redemption still returns 100 token + 100 USDC, while the sale returns 84.615384 USDC. Net outputs are 190.909090 and 184.615384 USDC. A 187 USDC floor is met at baseline. Stress misses by 2.384616 USDC, displayed as **2.38 USDC**. Fixture scale and fee-free assumptions are synthetic. Separately validate real atomic fees and locked floor.

### Competition proof from CoinGecko trades

**Candidate gate on 11 Dec.** Test the entitled CoinGecko pool-trades endpoint using the actual key. Discover by token mint, gather activity and reserve context, and confirm the canonical USDC pair, both mint programs, active swap status, creator-fee flag, valid vault/fee state and a real recent trade. Predefine the activity window and minimum threshold for the demo and show how many candidates were dropped and why. Start with at least one successfully attributed trade in the preceding 24 hours and document the latest observed timestamp. If CPMM exclusions leave one eligible match, show one supported pool and omit comparative claims.

**Same-position comparison.** Compare the same input mint, amount, output mint, pool freshness criterion, cash floor, reference marks and proportional outside-withdrawal scenario. Run a fresh, independent simulation per pool. Order by stressed proceeds, show the baseline, reference gap and recent trading activity, and label the best modeled exit “among verified pools.” CoinGecko activity determines which markets enter the comparison. Its mark determines the cause and magnitude of any difference from the cost ceiling. The common mark alone does not change the raw proceeds order for the same pair. No route splitting, cross-token comparisons or assumption that 24-hour volume represents executable depth. With one eligible pool, show the baseline/stress result. With two, label the two-pool comparison. Only claim the number evaluated.

**Recent-trade validation.** CoinGecko's pool-trades endpoint returns up to 300 trades from the past 24 hours without pagination/lookback options. Its documented Analyst options can extend paging/lookback when entitled. Use up to five recent direct exact-input swaps from a fixed time window, selected under a declared eligibility rule. Match the CoinGecko transaction hash, pair and direction to the Raydium instruction and verified vault/account records. Exclude transactions with ambiguous multi-leg routing or pool mutations unless exact per-instruction state can be isolated. Exact prediction needs both pre-swap net reserves and pre-swap fee buckets/config at the relevant transaction boundary. Solana getTransaction can aid matching and amount reconstruction, but pre-token-balance metadata alone does not establish the pre-swap fee buckets. Prefer archived state, a verifiable reconstruction, or a prospective capture with deterministic proof of no intervening relevant mutations. Use exact base units and publish modeled output, observed output, signed error in atomic units and absolute error in bps, transaction/time and coverage. If exact pre-state is unavailable, show an **observed-trade reconciliation** of CoinGecko and Solana quantities and run independent protocol fixtures for engine correctness. Label the number skipped and the reasons. Do not use current reserves to simulate a past fill or treat this calibration sample as strategy backtesting.

[CoinGecko Trades by Pool Address](https://docs.coingecko.com/reference/pool-trades-contract-address) · [Solana getTransaction](https://solana.com/developers/docs/rpc/http/gettransaction)

**Provider reliability.** Use bounded connections/timeouts, handle 401/403 as provider configuration failures, 429 with Retry-After plus backoff and bounded retries for transient failures. Coalesce concurrent reads. Set initial shared CoinGecko caps below entitlement, for example 60 RPM and 2,000 calls/day, then revise using telemetry. Count every outbound attempt. Reserve capacity for verification and critical traffic. Apply cache TTL and retention based on endpoint rights. Valkey enforces atomic time-window counters with expiry and durable append-only persistence where needed. If the shared limiter is unavailable, block new live requests and keep practice independent. Never turn private receipts into public cache entries.

[CoinGecko REST docs](https://docs.coingecko.com/) · [Onchain guide](https://docs.coingecko.com/docs/querying-onchain-data) · [Token marks](https://docs.coingecko.com/reference/onchain-simple-price) · [Pool candles](https://docs.coingecko.com/reference/pool-ohlcv-contract-address) · [Solana account RPC](https://solana.com/developers/docs/rpc/http/getmultipleaccounts) · [Circle USDC mint registry](https://developers.circle.com/stablecoins/usdc-contract-addresses) · [Raydium accounts](https://docs.raydium.io/products/cpmm/accounts) · [Raydium swap and fee math](https://docs.raydium.io/products/cpmm/math)

## 6. Security and privacy requirements

Security gates reduce risk and must be tested on the real deployment. One VM is a single point of failure, and live readings depend on external providers. The app shows modeled outcomes under defined input assumptions.

| Risk                                     | Control and acceptance proof                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloud takeover                           | Restore MFA and validate recovery. Cloud console protected by strong MFA, minimal roles and dedicated compartment. Host SSH key with local passphrase. Use root only for administration; use a dedicated non-root app UID. Review OCI audit logs and IAM renewal/recovery.                                                                                                                                                                          |
| Public port exposure                     | OCI stateful rules permit inbound 80/443 from the public internet and 22 only from your verified admin /32 while needed. Review subnet security lists as well as NSGs because allow rules can combine. Retain necessary control-plane/network behavior and remove broad SSH allows. Only the host proxy is public. App host bind 127.0.0.1; Valkey has no host port. Check host listening sockets and permitted/denied paths from a second network. |
| OCI metadata and internal requests       | Use IMDSv2-only after image compatibility is verified. Guest input never becomes an outbound host, URL or redirect. Keep adapters on configured HTTPS hosts including a fixed RPC origin. Deny redirects to loopback, private and link-local targets. Keep application egress away from instance metadata via network policy if adopting instance principals. For launch avoid tenancy-level runtime permissions.                                   |
| Key leakage                              | Environment-specific CoinGecko and RPC secrets in an owner-restricted host configuration outside the repo and build context. No NEXT_PUBLIC_ secrets, build args, cloud-init, shell transcripts or logs. OCI Vault is an upgrade path with scoped instance principal permissions, tested rotation and monitoring. Users with privileged host access can inspect runtime credentials, so restrict SSH and Docker administration.                     |
| Cross-site/script and UI supply chain    | First-party scripts/assets. Use Next-compatible per-response nonce CSP with dynamic rendering on nonce pages, test production in report-only before enforcement, and deny object sources, framing and third-party scripts unless a documented need exists. Set nosniff, restrictive referrer/permissions policy and HSTS after public TLS is stable. Treat API text as text. No untrusted HTML, unchecked external images or permissive CORS.       |
| API abuse                                | Body-size cap while reading, request/time ceilings, strict content type/schema, same-origin POST handling, per-client and shared upstream quotas and cheap health checks. Strip or ignore caller-supplied proxy headers at the trusted ingress and accept forwarding headers only from the app's loopback proxy. Prevent quota evasion through untrusted IP headers.                                                                                |
| Numerical or evidence misrepresentation  | Freshness gates, independent integer fixtures, immutable receipt assumptions and safe provider errors. No fabricated results, fake PnL or claims of exact executable quotes. Practice and live results visibly distinct at every entry point, including video.                                                                                                                                                                                      |
| Private data                             | No ads or analytics that capture inputs. Do not persist guest holdings/addresses. Redact parameters and auth from metrics, app logs and proxy logs. Body-bearing responses carry private, no-store; disable third-party sharing/embeds from private runs by default. Use scoped IAM and encrypted storage/backups where relevant.                                                                                                                   |
| Dependency/host compromise               | Pin base images and lock deps, scan source/history and released images for secrets and vulnerabilities, review exceptions, install approved security updates, run app cap_drop ALL plus no-new-privileges, read-only file system with narrowly writable temp paths and no Docker socket. Images built by you on a trusted runner.                                                                                                                   |
| Credential incident or arithmetic defect | Disable affected live functionality, triage privately, rotate/revoke secrets and redeploy the clean build. Re-run health and live/parity tests. Preserve sanitized time-stamped evidence. Coordinate with organizers if a leaked contest key or fabricated result affects eligibility.                                                                                                                                                              |

### Privacy of this document and future user accounts

- Keep plan.md in a private owner-only location, outside the application repo, Docker context, web root, release archives, screenshots, CI artifacts and contest materials. On Windows, verify directory access in file properties and use an account-only encrypted location or device encryption as available. On Linux, use owner-only 0700 directory and 0600 file modes. Store a private encrypted backup if one is needed. This file contains no actual credentials or tenancy identifiers.
- The competition requires a public repository. Publish an allowlisted source tree and a separate public README only after reviewing the staged files, prior Git history, image layers and public assets. Ignore rules help prevent accidental additions. They do not remove tracked paths or previous history. If a private planning artifact ever enters source history, build the public repository with clean, verified history and retain truthful work-window evidence.
- For optional saves after launch, use Wallet Standard message sign-in with domain/URI binding, expiring single-use server nonce, atomic consumption and signature verification. Use short-lived hashed server sessions and Secure, HttpOnly, SameSite cookies, CSRF protection and ownership checks per record. Add private Postgres with no public listener, a least-privilege app role and migration-only credentials. Encrypt private payloads with a vetted envelope-encryption implementation using OCI Vault keys, maintain key version and authenticated owner/record metadata, and test restore and deletion. Login is never required to evaluate the public example.
- Use private recordings and files until ready to release. Before recording, close console, browser devtools and secret-bearing tabs. Use a sandbox/default profile to record. Ensure private account data is out of the frame.

[OCI NSGs](https://docs.oracle.com/en-us/iaas/Content/Network/Concepts/networksecuritygroups.htm) · [OCI security rules](https://docs.oracle.com/en-us/iaas/Content/Network/Concepts/securityrules.htm) · [Metadata versions](https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/gettingmetadata.htm) · [Instance principals](https://docs.oracle.com/en-us/iaas/Content/Identity/Tasks/callingservicesfrominstances.htm) · [Docker and firewalls](https://docs.docker.com/engine/network/packet-filtering-firewalls/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## 7. Build, run, debug and test locally

### Setup on Windows

1. Install/verify Git, VS Code and a supported Node LTS build. Use a pinned exact Node version after confirming the chosen Next.js release and ARM container support. Docker Desktop with WSL2 is optional for inner-loop development and needed locally only if you're building/testing containers there. Keep the project separate from your private notes directory.
2. Scaffold a current Next.js TypeScript App Router project with ESLint and commit the lockfile. Choose a supported Next version, document it and update the security-patched version before launch. Set scripts **dev**, **lint**, **typecheck**, **test**, **test:e2e**, **verify:live**, **build**, **start**. Once pinned, run npm ci for repeatable installation. Keep fixtures available without a key.
3. Use .env.example with blank placeholders. Put local values in ignored .env.local. Fixtures should be the documented safe default when no credentials are configured. The live test runs only when opted in and uses a trusted shell. A separate UI status exposes source mode and data age.
4. Implement the engine and tests before integrating the UI. Wire fixture route first, then run one actual server-only lookup for your candidate. Render the result with evidence and no placeholder “live” numbers.
5. Add the live endpoint budget and error paths, then the interface poster and progressive enhancement. Validate build on the target Linux architecture or an equivalent CI runner before deploying. Keep repository visibility private until audit.

### Configuration checklist

| Setting                                                         | Local and CI                                                                                            | Production OCI                                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| APP_ORIGIN                                                      | http://localhost:3000 for the default local port                                                        | Exact public HTTPS origin. Use it for same-origin validation and absolute links.                     |
| LIVE_ENABLED                                                    | false by default                                                                                        | true only after provider and route smoke passes. The practice route works independently.             |
| COINGECKO_API_KEY, SOLANA_RPC_URL                               | Blank in template. Inject only for approved live checks. Treat URL as sensitive if it contains a token. | Runtime secrets. Store on the VM outside the repo with owner-only access.                            |
| MARKET_ALLOWLIST                                                | Synthetic ID in fixtures. Pin confirmed pool addresses separately.                                      | Approved mainnet pool addresses only. Validate canonical USDC mint and supported program at runtime. |
| MARKET_MAX_AGE_SECONDS, POOL_MAX_AGE_SECONDS, POOL_MAX_SLOT_LAG | Test freshness and exact boundaries.                                                                    | Start with 300 s and 30 s respectively, plus slot lag tuned to the RPC.                              |
| QUOTA_PER_MINUTE, QUOTA_PER_DAY, CACHE_URL                      | Use isolated test counters or run a throwaway local Valkey service.                                     | Start with 60/min and 2,000/day for CoinGecko; internal authenticated Valkey URL with no host port.  |

Treat these variable names as the app contract. Fail startup/readiness on malformed settings and test that fixtures remain reachable with live disabled. If live provider credentials are missing, return a clear live-unavailable state and leave the public practice workflow usable. Never commit non-placeholder values to the template.

```powershell
# After creating the project, lockfile, env template and scripts above
git status --short
node --version
npm --version
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Fresh terminal for verification after editing the local configuration outside screenshots and logs:

```powershell
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run start
# Run separately from trusted shell against configured test credentials
npm run verify:live
```

Use one running server per chosen port. The default local port is 3000. Run e2e using Playwright's managed test server or a separately documented base URL. CI must be able to run the entire default fixture suite without cloud keys. Run live smoke separately, throttled and with sanitized output.

### Acceptance matrix

| Check                        | Pass condition                                                                                                                                                                                                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fixture                      | Exact six-decimal values in §5, swap outputs monotonic with input, decreasing average execution rate for a larger sale; deterministic replay and no double-counted asset across actors.                                                                                                    |
| Independent numerical parity | Compare both mint orientations, small/large trade, fees/splits, LP lock and reserve deductions against pinned upstream program cases or separately constructed golden data. Verify precision at zero, one base unit, maximum supported amount and fractional display round-trip boundaries. |
| Live provider contract       | Record candidate addresses and slot, confirmed pair/base orientation, timestamps, status, source credits and validated layout. Price 401/429 and RPC error appear as safe states. Provider outage never creates an apparent live result.                                                    |
| User workflow                | Guest enters amount/cash floor, compares baseline and stress and finds source times/step ledger. Test mobile at 360 px, zoom, keyboard, screen reader announcement, reduced motion and WebGL-off or context lost.                                                                           |
| Abuse and privacy            | Own-host integration tests verify unsupported market inputs, oversized payload, batching and concurrency caps, invalid content type, provider redirects rejected, no leaked keys and no raw wallet addresses in telemetry.                                                                  |
| Build and deploy             | Clean clone, same Node version, test/build success, architecture matches VM, app/caches private, public HTTPS and app URL accessible logged out. Run production liveness and full live/practice flows from a second network.                                                                |
| Recovery                     | Keep a tested prior image, switch to it in preview or on a controlled canary and rerun smoke. Validate restoring private configuration without printing it and show offline practice if upstream access expires.                                                                            |

### Diagnose from narrowest cause

| Symptom                     | Check and resolution                                                                                                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Live data fails locally     | Run the redacted provider smoke. Confirm environment selection, plan entitlement, header name, RPC health, candidate identity and the request timestamps. A 401/403 calls for entitlement or credential review. A 429 calls for budget/backoff review. |
| Reserve mismatch            | Verify base/quote orientation, atomic decimals, vault owner, program config and fee buckets. Compare the internal LP supply and current slot. Re-evaluate pinned protocol tests before reopening the affected market.                                  |
| UI works in dev only        | Reproduce with npm run build and npm run start, inspect browser console and Caddy/Node logs locally. Verify standalone static and public asset copies, APP_ORIGIN, CSP nonce, asset routes and client/server module boundaries.                        |
| OCI unreachable             | In the console validate instance running, route/IGW, effective subnet+NSG rules, SSH source IP, host firewall state and IP/DNS. Confirm host key fingerprint using a trusted console path before first SSH connection.                                 |
| 502                         | Verify loopback bind and app container readiness, right platform, environment and memory limits. Check Caddy service status.                                                                                                                           |
| TLS renewal or cert failure | Verify the public hostname resolves to the VM, both applicable DNS records are correct, 80/443 reachable, Caddy has writable TLS state and time is correct. Use ACME staging for repeated preflight checks, then switch to production certs.           |
| Memory or disk pressure     | Check container stats, disk and bounded log growth. Build off-host on CI if VM cannot build reliably. Keep enough free disk while retaining the last good image and secure backup.                                                                     |

## 8. Oracle Cloud deployment runbook

### A. Restore tenancy, build network and provision VM

- [ ] Verify MFA recovery and access to the home region. Confirm compartment, real free shape limits, budget and eligible image. Use a dedicated compartment such as unwindvector. A reasonable initial A1 allocation is 1 OCPU and 6 GB RAM within available entitlement. If A1 is unavailable, check availability domains and a suitable approved alternate OCI shape; verify x86/ARM image compatibility. If OCI cannot be provisioned, complete and rehearse locally and treat public deployment as blocked. Change the hosting requirement only if you choose to.
- [ ] Create a VCN such as 10.42.0.0/16 and an IPv4 public subnet such as 10.42.10.0/24, with an internet gateway and default route. Attach a dedicated NSG to the VM VNIC. Preserve necessary supporting traffic and document rules for DNS, updates, provider HTTPS and certificate renewal. Set CIDRs only after checking overlaps with existing networks.
- [ ] Create the Ubuntu LTS VM with the correct architecture, SSH public key, and verified home-region resource eligibility. Keep the private key on your PC. Enable required IMDSv2 after confirming image support. A private subnet with front-door load balancer and OCI Bastion is a later production topology or an alternative if you already have a tested configuration. The one-VM design has no public database.
- [ ] Add the host firewall as a second layer. Verify an explicit SSH allow for your actual admin IP before enabling it. Keep the first working session open and test a second connection before tightening SSH settings. Disable root/password login after raising the key-auth gate with sshd -t and successful new connection. The cloud NSG remains the outer boundary even when Docker manages local rules.
- [ ] Install operating-system security updates and the supported Docker Engine/Compose and Caddy packages for that Ubuntu version. Use vendor package repositories with verified signing keys. Verify service versions, automatic security patch configuration, disk headroom and no external listener for app/cache ports. Limit who can administer Docker. Configure log rotation and check TLS time synchronization.

[OCI networking rules](https://docs.oracle.com/en-us/iaas/Content/Network/Concepts/securityrules.htm) · [OCI Bastion](https://docs.oracle.com/en-us/iaas/Content/Bastion/Concepts/bastionoverview.htm) · [Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/) · [Caddy installation](https://caddyserver.com/docs/install)

### B. Build a reproducible artifact

1. Build the Next standalone server in a multi-stage container. In the final image copy standalone output, .next/static and public with the proper ownership. Run node server.js as non-root with HOSTNAME=0.0.0.0 inside the app container and PORT=3000. Next server binds only via the restricted host port mapping. Validate writable temp/cache needs in integration tests. Set the container healthcheck to the local liveness route, with startup grace.
2. Pin release images with a trusted digest or an immutable stored SHA. Generate OCI host architecture w/ uname -m and choose linux/arm64 for A1 or linux/amd64 for E2 AMD. Build a clean tagged commit or fully tested release candidate on trusted CI or local Docker. CI with registry uses a narrowly scoped publishing identity. Keeping pre-release images private avoids accidental public publication.
3. If you choose a manual transfer for the hackathon, run image build and save from WSL or a secure build runner. Use a clean source tree and .dockerignore to exclude .git, local env files, private plans, build output and dumps. Confirm environment values are injected at runtime. Record the image ID and archive checksum. Replace angle-bracket metavariables before running shell commands.

```bash
# Build machine, inside the checked out clean app repository
git status --short
release_sha=$(git rev-parse --short=12 HEAD)
docker buildx build --platform linux/arm64 \
  -t "unwindvector:$release_sha" --load .
docker image inspect "unwindvector:$release_sha" \
  --format '{{.Id}} {{.Architecture}}'
docker save "unwindvector:$release_sha" -o "unwindvector-$release_sha.tar"
sha256sum "unwindvector-$release_sha.tar" > "unwindvector-$release_sha.tar.sha256"
# Transfer the archive and checksum using SSH/SCP to a private VM directory
```

### C. Compose and HTTPS wiring

Create /opt/unwindvector for reviewed deploy configuration and /etc/unwindvector for runtime settings. Keep private configuration owner-readable only and out of any publicly rooted folder. An operator must be able to read Compose's referenced env_file using the chosen privilege model. Configure Compose along these lines:

| Service property  | Required setting                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compose app image | Reference the reviewed release tag or digest via release.env. Separate release.env from secret runtime.env.                                                                                                                                                                                                                                                                                                                                                           |
| App port          | 127.0.0.1:3000:3000 using supported patched Docker. Explicitly verify there is no public TCP 3000.                                                                                                                                                                                                                                                                                                                                                                    |
| App env_file      | /etc/unwindvector/runtime.env with APP_ORIGIN, COINGECKO_API_KEY, SOLANA_RPC_URL, enabled markets, live-mode setting, cache auth settings, thresholds and quotas. Put real values only in the secret file.                                                                                                                                                                                                                                                            |
| Cache             | Pin a supported Valkey image. Join an internal Compose network with the app. No host ports. Use authenticated ACL config outside source and authorize only cache/quota operations. Add persistent volume for budget counters with an explicit TTL and append-only durability setting. Budget cap survives restart. Cache persistence of market responses is allowed only with verified provider rights, otherwise keep market data in app memory with its own expiry. |
| Networks          | App has external egress and internal cache access. Cache joins only the internal network.                                                                                                                                                                                                                                                                                                                                                                             |
| Hardening         | For app, non-root, read-only filesystem where compatible, tmpfs for writable temp, cap_drop ALL, no-new-privileges, CPU/memory/PID bounds, no Docker socket and bounded driver log size/count. Select realistic limits for the VM and validate headroom under own-host workload.                                                                                                                                                                                      |
| Restart policy    | unless-stopped, with healthcheck and explicit readiness verification. Persist only required data and monitor VM restarts.                                                                                                                                                                                                                                                                                                                                             |

Caddy host site example after substituting a real, controlled hostname. Implement nonce-sensitive CSP in Next.js application middleware or proxy for the pinned release, so the app and page share the same nonce. Keep direct app traffic on loopback.

```caddyfile
unwindvector.example.com {
    encode zstd gzip
    header {
        X-Content-Type-Options nosniff
        Referrer-Policy strict-origin-when-cross-origin
        Permissions-Policy "camera=(), microphone=(), geolocation=()"
        X-Frame-Options DENY
    }
    reverse_proxy 127.0.0.1:3000
}
```

Configure a production CSP and an application body cap before launch. Enable HSTS once public TLS works and is monitored. Review ingress from an external network and lock in actual admin SSH access before closing the initial console session. Set optional detailed health to loopback/private. Ensure proxy logs with wallet or upstream sensitive data are disabled or sanitized.

```bash
# VM, from the directory where the archive and checksum were uploaded
read -r -p 'Verified release SHA used in archive name: ' release_sha
sha256sum -c "unwindvector-$release_sha.tar.sha256"
sudo docker load -i "unwindvector-$release_sha.tar"
cd /opt/unwindvector
sudo docker compose --env-file release.env config --quiet
sudo docker compose --env-file release.env up -d
sudo docker compose --env-file release.env ps
curl -fsS http://127.0.0.1:3000/api/health/live
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
```

Set release_sha on the VM to the verified deployment tag. Keep release.env owner-only and pointed at that loaded image. Check external release from your local machine on HTTPS, then run a complete live and practice flow. Record commit SHA, image ID/digest, config revision, timestamp, verified public URL and release smoke result. Store only sanitized evidence in the public repo.

[Next.js deployment](https://nextjs.org/docs/app/getting-started/deploying) · [Caddy HTTPS](https://caddyserver.com/docs/automatic-https) · [Docker Compose](https://docs.docker.com/compose/)

### D. Monitor, rollback and recover

- **Smoke after deploy** · Check HTTP→HTTPS redirect, certificate chain, headers, data provenance, accessible mobile layout, source freshness, app/cache external port isolation, rate limits and secret-free responses. Run a known practice receipt and a real current one. Check links signed out. Get an actual live result before calling deployment successful.
- **Routine monitoring** · Coarse uptime, live rehearsal success rate, p95 latency, provider 401/429, stale mark count, quota use, memory/disk/CPU and certificate expiry. Capture redacted logs only, and cap retention. Alarm from a synthetic live check that respects quota and never uses a private wallet.
- **New deploy fails** · Pause release, identify health/log failure and stop exposing broken results. Restore recorded known-good image/config with current safe secrets, recreate the app and re-run the smoke tests. Do not overwrite budget storage, and do not resurrect revoked credentials. Retain compatible migrations and avoid automatic destructive rollbacks for future persisted user data.
- **VM disappears** · Rebuild from reviewed deployment files and known artifact, restore only approved encrypted data, restore public IP/DNS and TLS, then re-run checks. Target a documented restore time such as under two hours after an allocation is available. Test the rebuild in a controlled plan before promising recovery time.
- **Before 31 Dec** · Confirm post-key endpoint entitlement, data rights and expected cost by 28 Dec. Switch to verified authorized credentials or serve a visible live-unavailable state and offline practice. A possible prize plan begins later and should not be assumed available as a bridge.
- **Production expansion** · Add a private subnet for app/services, tightly scoped administration through OCI Bastion, OCI Vault secret retrieval with restricted instance principals and tested emergency operations, and a second verified compute node only when budget/availability justify it. Keep plan.md private at every stage.

## 9. Solo build schedule and submission

| When (IST) | Work                                                                                                                                                                                          | Exit proof                                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 10 Dec     | Claim Analyst access if pending, continue Oracle recovery, secure hostname, initialize repo and build synthetic engine case.                                                                  | Private repo with reproducible tests and outcomes. OCI access status recorded.                               |
| 11 Dec     | Verify CoinGecko recent-trade entitlement, confirm at least one active eligible token/USDC pool and record the candidate count. Implement fees, reserves, source gating and token sale.       | Independent fixtures and one authorized provider smoke with timestamp, recent trade and Solana slot.         |
| 12 Dec     | Finish guest wallet lookup, live wallet-to-USDC rehearsal, attribution and practice. Provision OCI if access is restored. Add comparison or recent-trade evidence after the core path passes. | Live wallet-to-receipt locally, one known-good fixture, exact coverage count and target-architecture build.  |
| 13 Dec     | Freeze the core, finish the static poster, deploy and smoke-test OCI, then record. If Oracle access or capacity blocks the public link, make the host decision before recording.              | Signed-out live and practice runs, documented trade-validation coverage, privacy audit and 2–4 screenshots. |
| 14 Dec     | Publish sanitized repo and public video after verification and submit by 18:00 IST.                                                                                                           | Official confirmation and recorded public links.                                                             |
| 15 Dec     | Buffer for fixes and fresh signed-out checks.                                                                                                                                                 | URLs, source credit and demo remain accessible through cutoff.                                               |

If the schedule slips, retain wallet lookup, the one-pool baseline/stress loop, verified CoinGecko activity and attribution, practice, the static poster, security controls and the submission package. Defer extra pools when coverage or time is limited. Keep OCI as the intended host. The rules require a working public link, which gives you the option to approve a managed HTTPS fallback if OCI recovery or allocation blocks the entry. Run the same signed-out smoke and security checks on whichever host you approve. Keep secrets server-side and enforce a shared upstream quota on a multi-instance fallback. Move on-site hardening features that are unnecessary for the chosen host out of the critical path while retaining tested runtime controls. If there is no live authorized market, show an explicit live-unavailable state and do not present practice as a working live competition entry.

### Public README and video

Public README outline: product question, live and practice quickstart, supported market and assumptions, setup steps from a clean clone, test/build commands, placeholder environment, **How CoinGecko API is used**, **How Solana is used**, 2–4 screenshots/GIFs, source attribution, limitations and 1 Dec disclosure if applicable. Add a link to the demo and a map to the engine tests.

| Video time | Shot and voiceover topic                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Open directly on a real wallet-size exit decision. Show the baseline, outside-liquidity withdrawal, shortfall and the ledger step that caused it. |
| 0:20–0:55 | Open a public demo address with supported balances. Select an amount and cash floor and rerun.                                                    |
| 0:55–1:30 | Explain reserve updates and compare eligible pools if coverage supports it. Show the same amounts, pair and stress assumptions.                   |
| 1:30–2:10 | Inspect CoinGecko discovery, recent trades and the trade validation coverage. Open the Solana slot, fees and model assumptions.                   |
| 2:10–2:45 | Show labeled practice, then the repo install/test path. End with app and repository links.                                                        |

### Final submission gate

- [ ] Verified account/track, cutoff, public OCI link and public GitHub URL in a signed-out browser.
- [ ] Real wallet-to-receipt path, qualifying pool count, CoinGecko recent-trade evidence and clearly labeled practice fixture. State which historical trades could be replayed exactly and which were reconciled only.
- [ ] Secret, sensitive-data and private-document review of source/history, build output, container artifacts, screenshots and recording.
- [ ] README includes all organizer fields and fixes from clean-clone testing.
- [ ] ≤3-minute video viewable signed out and data properly attributed.
- [ ] Submit once in Trading & Financial Markets. Capture confirmation and retain a local sanitized release record.

**Submission draft** · “UnwindVector helps Solana traders and liquidity providers rehearse an exit into USDC. Using CoinGecko market marks and verified Raydium pool state on Solana, it compares a normal exit with a liquidity shock. A step-by-step receipt shows how changes to the pool affect modeled cash, costs and the user's cash floor.”

**Execution status** · Planning deliverable only. Oracle sign-in recovery, live market verification, credentials, DNS, application implementation, runtime security checks, production deployment and submission require the actual environ1ment and release evidence. The illustrative configuration uses placeholders and must be adapted and tested before use.
