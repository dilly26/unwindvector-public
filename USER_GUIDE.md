# UnwindVector user guide

UnwindVector helps you explore Solana markets and preview how a token sale or liquidity withdrawal could affect the amount of USDC you receive. **Unwind Preview** compares the same position under two pool conditions and shows the steps behind each result.

## Open the app

Visit the address supplied by your operator. If the app is running on your computer, open [http://localhost:3000](http://localhost:3000).

You can explore and use Unwind Preview without connecting a wallet. The practice example uses a fictional pool and token. Live pool data requires the app operator to configure the market-data and Solana services.

## Explore markets

Open **Coin explorer** to browse ranked cryptocurrencies, search by name or ticker, and change the display currency. Select a coin for its market statistics, short project overview, and price history. Move across the chart with a mouse or touch, scroll horizontally over the chart, or focus it and use the arrow keys. Switch periods to see longer histories. Use the star to add a coin to the watchlist saved in this browser. A delay message appears if the app has to show the last available data.

### Solana pools

1. Open the home page and find **Explore live pools**.
2. When live data is configured, the list loads and refreshes every 60 seconds while the page is visible. Use **Refresh prices** to request an update.
3. Review the pool's base-token USD price, 24-hour change, volume, reported reserves and available buy/sell counts. The last-check time shows when the app last received the list.
4. Choose **Select** to use a pool in Unwind Preview. The app checks whether the pool is supported when you run the calculation.

Market data is supplied by CoinGecko. If a refresh fails, use the displayed message and last-check time to assess the information on screen.

## Use Unwind Preview

1. Choose your role. **Spot trader** models a token sale. **Liquidity provider** adds an LP redemption. **Treasury** combines holdings with a USDC or USD cash target.
2. Choose **Practice example** to explore the calculator or **Live pool** to enter a supported Raydium CPMM pool address. Live calculations currently use a direct token/USDC pair with supported classic SPL settings.
3. Enter your values:
   - **Token holdings** is the amount of the selected token to include.
   - **LP units held** is your LP balance. **LP units to redeem** is the portion you want to withdraw.
   - **Cash floor** is the amount of USDC, or the USD equivalent if selected, that you want available after the modeled actions and buffer.
   - **Outside LP withdrawal** is the percentage of eligible outside liquidity removed in the stress scenario.
   - **Maximum sale cost** is the maximum difference you accept between the token's reference value and modeled sale proceeds, expressed as a percentage.
4. Enter zero when a field does not apply. In practice mode, **Load worked example** fills the Liquidity Provider or Treasury form. In live mode, enter your public address in **Solana Wallet**. Use **Choose a pool for the preview** to change the pool, then select **Read holdings**. Choose **Use wallet balances** to copy the observed amounts into editable fields.
5. Treasury shows starting USDC, the cost buffer and the USD-equivalent option beside the cash floor. Use **Advanced assumptions** for token sale share, an earlier outside sale, and a USDC/USD haircut.
6. Choose **Run preview**. The baseline and stressed cards show modeled cash after the buffer, your cash-floor result and the modeled sale cost. Changing an input clears the result so you can run it again.
7. Liquidity Provider shows the LP units redeemed and remaining, token and USDC released, and the tokens sold or retained. Treasury shows a cash bridge with starting cash, each source of proceeds, and the buffer. Open **View calculation & source evidence** to compare the reference price, reference value, modeled sale proceeds, and sale cost. Live prices must pass the freshness checks for a sale-cost verdict.

For the fictional pool, the illustrated scenario uses 0 token holdings, 100 LP units held, 100 LP units to redeem, a 187 USDC floor, 50% outside LP withdrawal and a 100% maximum sale cost. It produces approximately 190.91 USDC at baseline and 184.62 USDC under stress. You can enter different values to explore another scenario.

## Trading terminal

Choose **Trading terminal** and select your pay and receive tokens. Search either side by name, ticker or mint. Use **Flip token pair** to reverse the direction. Jupiter supplies routes based on the selected Solana tokens, available liquidity and amount.

Use **Solana network** to select Mainnet or Devnet, then choose **Connect wallet** to see the installed Wallet Standard wallets that support your selection. Devnet shows test SOL and activity on the Devnet Explorer. Choose Mainnet for Jupiter quotes, swaps, and liquidity pools.

1. Enter the amount and slippage, then choose **Review paper quote** to see the estimate, minimum output, route and fees without submitting a transaction.
2. For **Live swap**, choose **Connect wallet** and select a compatible Solana mainnet account. Review the live order, select **Sign and submit swap**, then approve the transaction in your wallet. A quoted order expires, so review a new one if it is no longer valid.
3. Follow the result link to Solana Explorer. If the app cannot confirm the outcome, check wallet activity before placing another order. Never enter your recovery phrase into UnwindVector.

## Provide liquidity and watch activity

In the trading terminal, open **Liquidity pools** to explore Raydium CPMM pools or find pools for your selected pair. Review the swap fee, the portion of the fee allocated to LPs and recent pool activity. Connect your wallet to check the LP units it holds in the selected pool. **Add liquidity on Raydium** opens that pool for a wallet-approved deposit. **Manage or withdraw on Raydium** opens the portfolio. LP trading fees accrue in pool reserves and are reflected in what the LP tokens redeem. The 24-hour illustration estimates your share of past fees using your current wallet LP share. It excludes staked LP and does not measure realized earnings.

For the connected wallet, select **Watch wallet activity** to load recent confirmed transactions. Use their links to inspect them in Solana Explorer. Pause or refresh the watcher from the same panel.

## Saving and printing

When private saving has been enabled by the operator, **Private runs** offers wallet sign-in and lets you save, reopen or delete a preview. Saving requires a signed wallet message. You can print a displayed result using **Print receipt**.

## When data is unavailable

If live markets, wallet balances or quotes are unavailable, check the message shown in the app. The operator may need to configure or restore the relevant provider. You can continue using the fictional practice example independently.

The preview uses the inputs, pool state and source times shown in its receipt. Review those details and any unknown network or account costs when using the result to make a decision.
