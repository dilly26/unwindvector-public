# UnwindVector

UnwindVector brings live cryptocurrency prices, Solana token trading and liquidity planning into one app.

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

## Run or deploy

Use Node.js 24. Run `npm ci` and `npm run dev`, then open [localhost:3000](http://localhost:3000). See the [full user guide](USER_GUIDE.md), [Mumbai VM selection plan](deploy/deployment-plan.md), and [cloud deployment runbook](deploy/README.md).
