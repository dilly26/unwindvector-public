# UnwindVector user guide

## Try a treasury preview

1. Open **Unwind Preview** and choose **Treasury**.
2. Select **Practice example**, then **Load worked example**.
3. Choose **Run preview**. Compare the cash available under normal conditions with the cash available after other liquidity providers withdraw.
4. In this fictional example, the baseline of 190.91 USDC clears the 187 USDC target. The stressed result of 184.62 USDC falls short by 2.38 USDC.
5. Change **Cash floor** to 180 and run the preview again. The stressed result now exceeds the target by 4.62 USDC.

You can run previews without signing a transaction. A preview never sells tokens or withdraws liquidity.

## Explore coins

1. Open **Coin explorer**. Choose a display currency and search by coin name or ticker.
2. Select a coin and a chart period. Move your pointer or finger along the price line to inspect prices. You can also focus the chart and use the arrow keys.
3. Select the star to save the coin to this browser's watchlist. Select it again to remove the coin.
4. If a delay warning appears, refresh the page before relying on the displayed prices.

## Preview your own position

1. On the home page, find **Explore live pools**. Choose **Load markets** or **Refresh prices** if available.
2. Review the price, volume and reserves. Choose **Select** beside a pool to open **Live pool**. If the pool is unsupported, try another direct token/USDC pool.
3. Choose **Spot trader** to model a token sale, **Liquidity provider** to include a redemption, or **Treasury** to include starting cash and a cash target.
4. Enter amounts manually or paste your **public wallet address** into **Solana Wallet**. Choose **Read holdings**, then **Use wallet balances**. Check the amounts before continuing.
5. Enter zero for amounts that do not apply. Keep **LP units to redeem** at or below the liquidity provider (LP) units you hold.
6. Set the limits below, then choose **Run preview**.

| Field | What to enter |
| --- | --- |
| Cash floor | The minimum cash you want left after costs. Select **Use a USD-equivalent floor** for a dollar target. |
| Outside LP withdrawal | The percentage of other providers' liquidity to remove in the stress scenario. |
| Maximum sale cost | The largest percentage shortfall you will accept between the reference value and modeled sale proceeds. |
| Cost buffer | The USDC amount to set aside for additional costs. |

Compare the baseline and stressed results. Open **View calculation & source evidence** to check the reference prices, proceeds and costs. If a value is unavailable, leave it out of your decision until you can verify it. Choose **Print receipt** to keep a copy.

## Connect a wallet

1. Open **Trading terminal** and choose **Solana network**. Use **Mainnet** for quotes, trading and liquidity pools. Use **Devnet** to check test SOL balances and activity.
2. Choose **Connect wallet**, select a compatible wallet and confirm the account in your wallet. If the list is empty, enable your wallet extension or open the site in your wallet's browser.
3. Check the account and network. Reconnect after switching networks. Choose **Disconnect** when finished.

Never enter a recovery phrase or private key into UnwindVector.

## Review a paper quote

1. On **Mainnet**, choose **Paper trading**. No wallet is required.
2. Select **Pay token** and **Receive token**. Search by name, ticker or token address. Verify each token before continuing.
3. Enter **You pay** and **Slippage tolerance (%)**. Choose **Review paper quote**.
4. Compare the estimated output, minimum output, price impact and fees. Change the amount and request another quote to compare sizes. If no route is available, try a different amount or pair.

Paper quotes do not move funds or create a virtual portfolio.

## Submit a live swap

1. If **Live swap** is available, connect your Mainnet wallet and select that mode.
2. Confirm the pair, amount and slippage tolerance. Choose **Review live swap**.
3. Check the minimum output and fees. Request a fresh quote if the order has expired.
4. Choose **Sign and submit swap** only when ready to use real funds. Review the transaction in your wallet before approving.
5. Open the result in Solana Explorer. If the outcome is unclear, check **Wallet activity** before submitting another swap.

## Manage liquidity

1. On Mainnet, open **Liquidity pools**. Choose **Explore pools** or filter by your selected token pair.
2. Select **Review** beside a pool. Check its liquidity, swap fee and the portion allocated to liquidity providers.
3. Connect your wallet and select **Check my LP position**. The 24-hour fee illustration uses your current share and past activity. It excludes staked LP units and does not guarantee earnings.
4. Choose **Add liquidity on Raydium** or **Manage or withdraw on Raydium**. Review the pool, amounts and fees on Raydium before approving any changes in your wallet.
5. Return to UnwindVector and select **Refresh my LP position**.

## Check wallet activity

Connect the wallet on the network you used. Select **Watch wallet activity**, then **Refresh activity** to check recent confirmed transactions. Open a transaction in Solana Explorer to inspect its status.
