# UnwindVector demo script

**Track** Trading & Financial Markets

**Target duration** 2 minutes 40 seconds

| Time | Screen | Narration |
| --- | --- | --- |
| 0:00–0:25 | Guest rehearsal receipt with baseline and stress | “A visible market price can tell me very little about how much cash I could raise. This receipt compares the same sale before and after outside liquidity leaves the pool.” |
| 0:25–0:55 | Live rehearsal form and read-only wallet lookup | “I can paste a public demo wallet address, choose a supported market, and use the observed balances or enter an amount manually. The app reads balances and models a sale into USDC.” |
| 0:55–1:30 | Cash floor, ledger, and eligible-pool comparison if available | “I set the cash floor and the fraction of outside liquidity that leaves. Each action updates the reserves for the next step. The receipt shows whether my modeled cash still meets the floor.” |
| 1:30–2:03 | Open receipt evidence | “CoinGecko supplies discovery, market marks, and activity where available. Solana supplies confirmed reserve and fee state. I can see the pool identifier, snapshot time, slot, and the age of the reference prices.” |
| 2:03–2:28 | Run the Treasury practice example | “Load the worked example and review the cash bridge. Against a 187 USDC floor, the same redemption and sale produces 190.91 USDC at baseline and 184.62 under stress.” |
| 2:28–2:40 | README and terminal | “The user guide covers live CoinGecko prices, Solana token quotes, liquidity pools, and wallet activity.” |

Record the live sequence only after the intended deployment passes a complete guest wallet-to-receipt run. Use a designated public demonstration wallet. Describe pool coverage and observed trade evidence as measured in that release. Use the practice sequence alone for a local progress recording and label the data synthetic.

## Listing draft

UnwindVector helps Solana traders and liquidity providers rehearse an exit into USDC. It combines CoinGecko market context with confirmed Raydium pool state on Solana to compare a baseline exit and a hypothetical reduction in liquidity. An ordered receipt shows how reserve changes affect modeled cash, costs, and the user's cash floor. A labeled practice example runs without provider credentials.

Add public app and video links after checking them signed out and receiving publication approval for those materials. Use the public GitHub repository for the short user guide. [Trading & Financial Markets listing](https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data)
