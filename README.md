# UnwindVector

[Open UnwindVector](https://132.226.184.242/) · [Coin Explorer](https://132.226.184.242/coins) · [Trading Terminal](https://132.226.184.242/trade) · [Unwind Preview](https://132.226.184.242/#planner)

**Public test deployment.** Explore CoinGecko prices and charts, compare Raydium pools and request Jupiter paper quotes. The Live swap option is visible but disabled. The server rejects both order creation and execution. Unwind Preview uses a synthetic practice pool. Live pool discovery and private saves are disabled.

[User guide](USER_GUIDE.md) · [GitHub repository](https://github.com/dilly26/unwindvector-public) · [Deployment guide](deploy/README.md)

Can a treasury raise 187 USDC if other liquidity providers withdraw first? UnwindVector models how an LP redemption changes the reserves available for the next sale.

**Try it without a wallet.** Open **Treasury → Practice example → Load worked example**, then run the preview. The fictional position raises 190.91 USDC normally and 184.62 USDC after the liquidity shock. Change the cash floor to 180 and run again. The stressed position now clears the target by 4.62 USDC.

![UnwindVector position workspace](docs/desk.png)

![Practice receipt comparing baseline and stressed proceeds](docs/comparison.png)

## How CoinGecko API is used

Market data provided by [CoinGecko](https://docs.coingecko.com/) powers coin rankings, price charts and Solana pool discovery. In a configured live preview, token and USDC prices provide a reference for the modeled sale. The receipt compares proceeds with that reference so you can judge the cost of exiting. Practice uses synthetic inputs.

## How Solana is used

Live previews read confirmed Solana pool reserves and fee settings. On Mainnet, select **Connect wallet** to choose a detected compatible wallet. Devnet supports test SOL, SPL and Token-2022 balances, activity and Raydium paper trades. Paper trades record estimates for this session without transferring tokens.

## Explore coins

Open **Coin explorer** to browse live CoinGecko markets or search by coin name or ticker. Pick a currency, open a coin and move across its chart to inspect past prices. Use the star to save a coin to your watchlist.

## Trade on Solana

Open **Trading terminal**, choose the tokens you want to pay and receive, and enter your amount. **Paper trading** lets you check a Jupiter quote, fees and minimum output first. Where **Live swap** is enabled, connect your Solana wallet, review the order and approve it in your wallet. Jupiter needs an available route for the selected pair and amount.

## Provide liquidity

Open **Liquidity pools** to explore Raydium pools or filter by your selected trading pair. Compare liquidity, swap fees and the portion of those fees allocated to LPs. Connect a wallet to check your LP position. Use **Add liquidity on Raydium** or **Manage or withdraw on Raydium** to make changes with your wallet. Your share of eligible trading fees is reflected in what your LP tokens redeem.

## Preview an exit

Open **Unwind Preview** and choose **Liquidity provider** to see what a redemption releases or **Treasury** to compare how much cash you could raise under normal and stressed pool conditions. Try **Load worked example** to see a result before entering your own amounts.

## Check wallet activity

Connect your wallet, then select **Watch wallet activity**. Open a transaction in Solana Explorer to review its on-chain status.

## Hackathon contributions since December 1, 2026

- [Exit calculations](https://github.com/dilly26/unwindvector-public/commit/b556fdb1f9fd48958dc07fcbf742ffd4ba0a22e8) show how much of the token is sold, its reference value, USDC proceeds and sale cost in each scenario. The receipt includes the exact fractions used to check the limits.
- [Solana wallet selection](https://github.com/dilly26/unwindvector-public/commit/04a563028a545450a2bca4a4060d20ecb81954d8) lets users choose a compatible wallet and separates Mainnet and Devnet reads.
- [Devnet balances and Raydium paper trades](https://github.com/dilly26/unwindvector-public/commit/3f1d04e6211354404f8121582e6af472f832618d) let users inspect test balances and record a simulated trade without transferring funds.

## Technology

The app uses Next.js 16, React 19 and TypeScript on Node.js 24. It reads Solana data through RPC, requests quotes from Jupiter and uses Raydium pool data for liquidity estimates. Live Unwind Preview requires CoinGecko Pro, a Solana RPC endpoint, a verified pool and a migrated PostgreSQL database. The OCI deployment guide covers Docker Compose and HTTPS with Caddy.

## Run or deploy

The practice preview runs without keys. For live settings, copy [.env.example](.env.example) to a private .env.local file and follow the runbook. Keep credentials out of Git.

Use Node.js 24. Run `npm ci` and `npm run dev`, then open [localhost:3000](http://localhost:3000). See the [full user guide](USER_GUIDE.md) and [cloud deployment runbook](deploy/README.md).

## Copyright

© 2026 UnwindVector contributors. This notice covers original project contributions. Third-party software, data and trademarks remain subject to their respective rights and terms.
