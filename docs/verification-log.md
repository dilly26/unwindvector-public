# UnwindVector verification log

## 11 December 2026

- Node.js 24 passed lint, type checks, 25 unit and integration tests, the standalone production build, and 14 Edge browser tests.
- Live read-only checks covered CoinGecko rankings, search, a coin profile and its chart. Jupiter quoted USDC/SOL, SOL/USDC and USDC/cbBTC. The browser verified the Raydium CPMM pool directory and its provider fee share. Solana RPC returned ten recent confirmed records for a public pool address.
- Wallet fixtures covered pair selection, explicit sign-and-submit approval, rejected tampered or expired orders, LP wallet share, and the activity watcher. Real-money swaps and deposits were outside this run.
- Public GitHub main was verified at `4258e7c038df6fbe3730981970f47b7c20b0a96c` with README.md as its only file. Production hosting and signed-out HTTPS checks remain pending.

## 10 December 2026

Tested the local production build in Edge against CoinGecko Pro, Solana mainnet RPC and a temporary PostgreSQL instance using verified TLS. The run used a read-only public Solana address selected from recent pool activity.

| Check | Result |
| --- | --- |
| Trending markets | The browser rendered all 20 CoinGecko trending Solana pools in the first page. Each row matched the API values for name, price, change, volume, reported reserves and buy/sell counts. |
| Live Unwind Preview | The SOL/USDC Raydium pool snapshot at slot 479808757 was read at 18:31:17 IST. An input of 0.002541082 SOL produced 0.151545 USDC at baseline and 0.151394 USDC with 50% outside liquidity withdrawal. Both outputs matched independent atomic-unit arithmetic. |
| Wallet lookup | The wallet summary returned confirmed data at slot 479808759. The browser also displayed the selected live pool's wallet holdings. |
| Practice | The browser reproduced the 2.38 USDC shortfall in the documented fixture. |
| Automated checks | Lint, type checks, 17 unit and integration tests, the production build and nine browser tests passed. |
| Dependency and secret checks | npm reported zero known dependency advisories. Pattern checks for CoinGecko, AWS, GitHub, private keys and database URLs found zero matches in the scanned source and local Git history. |

## Security fixes

| Finding | Fix |
| --- | --- |
| Wallet challenges lacked a browser binding and accepted addresses before checking whether they were valid signing keys. | Bind challenges to a short-lived secure cookie, verify canonical Ed25519 keys and signatures, and consume challenges atomically. |
| Login and key management requests lacked dedicated shared request limits. | Cap authentication and encryption service requests with PostgreSQL counters and remove expired challenges and sessions. |
| Saved previews accepted client-supplied content with a recognized version. | Authenticate new previews with a server HMAC before saving. Existing encrypted previews remain readable. |
| A pending browser request could restore private data after sign-out. | Invalidate pending results on session changes and keep private data hidden during sign-out. |
| An oversized provider response could blur the cause of a wallet error. | Bound response size, identify oversized wallet lookups explicitly and validate balance slots and token-account ownership. The quote response uses the same bounded reader. |
| The Docker build copied the full context and the migration client did not explicitly require certificate verification. | Copy only application inputs, exclude local settings from the build context and verify the database certificate during migrations. |

The local run covers the trending pools displayed by the current interface and one supported live preview pool. Jupiter live quotes require a configured API key. Production OCI, real KMS, and public HTTPS checks are pending. Private saving requires a server-side `RECEIPT_SIGNING_KEY` in addition to the existing KMS settings.
