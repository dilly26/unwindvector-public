# UnwindVector release plan

Updated 11 December 2026. Keep this plan with the private source and publish only the end-user README in the public GitHub repository.

| Area | User workflow | Release check |
| --- | --- | --- |
| Coin explorer | Search CoinGecko, switch USD, EUR or INR, save a watchlist, and explore one-day to one-year history by dragging, hovering or using the chart keys. Show short project descriptions and source attribution above the content. | Verify a real market list, coin search, project profile and chart. Preserve a visible delay message when the last available data is served. |
| Solana trading | Connect a mainnet wallet. Pick either side by name, ticker or mint and reverse the pair as needed. Use paper mode or review and authorize a live Jupiter route. The terminal overview shows token names and symbols. | Verify real read-only Jupiter quotes, exact-value conversion, and the wallet approval flow in fixtures. Reject altered, expired and unsigned orders. Review a controlled mainnet swap separately with an operator-approved wallet. |
| Liquidity pools | Browse or filter Raydium CPMM pools. Compare liquidity, swap fees and the provider fee share. Check wallet LP units and open the exact pool in Raydium to deposit or manage the position. | Compare fee rates and pool selection against Raydium’s API. Confirm the wallet display and hosted handoff. Actual liquidity instructions are reviewed and approved in Raydium. |
| Explorer activity | Watch recent confirmed transactions for the connected wallet, refresh or pause, and open individual transactions in Solana Explorer. | Validate RPC output, links, refresh behavior and unavailable states without submitting transactions. |
| LP and Treasury previews | Load a worked practice example or enter a position. Review the LP assets released and left over, or trace starting cash, LP proceeds, sale proceeds and the buffer in the Treasury cash bridge. | Check the independent 190.909090 and 184.615384 USDC practice results, role workflows on mobile and desktop, and live-source prerequisites. |
| Release | Build the standalone app and use the private Docker, OCI and rollback instructions. Public GitHub contains the concise user guide. | Verify dependencies, lint, types, tests and the production build. Hosting, real-money smoke checks and public HTTPS validation require the launch environment and authorized operator. |

Operator setup and launch checks are in [deploy/README.md](deploy/README.md). The longer walkthrough is in [USER_GUIDE.md](USER_GUIDE.md).
