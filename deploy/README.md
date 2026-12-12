# Deploy UnwindVector on OCI

Use an authorized Linux VM with patched Docker Engine and Compose. Verify the VM's architecture, SSH host key and DNS before transferring the release. Permit SSH from the admin address and expose TCP 80 and 443 through the OCI network rules and host firewall. Use the shared VM instructions if a proxy already owns those ports.

## Run locally

Use Node.js 24. Run `npm ci`, then `npm run dev` and open [localhost:3000](http://localhost:3000). Copy `.env.example` to the ignored `.env.local` if you need the provider and feature settings below. Install Chromium with `npx playwright install chromium` before running the full test suite locally.

## Build and transfer the release

From a reviewed clean checkout, run `npm ci` and `npm run verify`. Select a trusted digest for the Node 24 Debian slim base. Set `platform` to `linux/arm64` for an OCI A1 VM or `linux/amd64` for an x86-64 VM. Build using Bash on a trusted machine:

```sh
release=$(git rev-parse HEAD)
docker buildx build --platform "$platform" --build-arg NODE_IMAGE="$node_image" \
  --build-arg RELEASE_SHA="$release" -t "unwindvector:$release" --load .
docker image inspect "unwindvector:$release" --format '{{.Id}} {{.Architecture}}'
docker save -o "unwindvector-$release.tar" "unwindvector:$release"
sha256sum "unwindvector-$release.tar" > "unwindvector-$release.tar.sha256"
```

Transfer the image and checksum over authenticated SSH. Verify the checksum and load the image on the VM. Place the reviewed `compose.yaml` and `deploy/` in the release directory. Keep the private plan and Git history out of public release packages.

## Configure the VM

Run database migrations and live verification from a trusted full checkout of the same release with Node 24 and dependencies installed. The runtime image omits the operator scripts and schema. Run migrations before starting live mode and verify after HTTPS is available.

Use an owner-readable `/etc/unwindvector/runtime.env`. Set `APP_ORIGIN` and `PUBLIC_SITE_ORIGIN` to the exact public HTTPS origin without a trailing slash. Practice mode works with `DATA_MODE=practice`. The app uses Postgres for shared quotas where configured. For separate database roles, grant the runtime role `USAGE` on the application schema and `SELECT`, `INSERT`, and `UPDATE` on `quotas` after migration. Ensure both roles resolve the same schema and can connect with certificate verification.

Coin explorer works independently of Solana. For steady use, set `COINGECKO_DEMO_API_KEY` or `COINGECKO_API_KEY` in the runtime file. The Pro key takes precedence. Live Unwind Preview needs a Pro key, `DATA_MODE=live`, an HTTPS `SOLANA_RPC_URL`, a migrated `DATABASE_URL`, and a verified `LIVE_POOL_ADDRESS` for the initial direct token/USDC pool. Use a separate `DATABASE_MIGRATION_URL` to run `npm run db:migrate`. Keep migrations credentials out of the runtime.

The trading terminal can search tokens and fetch paper quotes through the public Jupiter API. Set `JUPITER_API_KEY` for production traffic and `SOLANA_RPC_URL` for reliable wallet activity and balance reads. Set `ENABLE_LIVE_SWAPS=true` and a server-only `SWAP_SIGNING_KEY` of 32 random bytes encoded as 64 hexadecimal characters to enable wallet-approved mainnet swaps. Use the same signing key across app instances so orders can be submitted to any healthy instance. The key authenticates a short-lived order commitment and cannot sign a wallet transaction. If Postgres is configured, provider budgets use the shared quotas table.

Set `ENABLE_PRIVATE_SAVES=false` for the OCI release. The current AWS KMS authentication uses Vercel OIDC. Enabling private saves on OCI requires compatible workload identity, Postgres permissions, AWS KMS access, an independent `RECEIPT_SIGNING_KEY`, and a hosted save, restore, and delete test. Store signing keys in the host secret management environment.

Create a separate `release.env` with `APP_IMAGE=unwindvector:<verified-commit-sha>`. For a **dedicated VM**, also set `SITE_DOMAIN` to the DNS hostname and `CADDY_IMAGE` to your reviewed Caddy image digest. Start the stack:

```sh
docker compose --env-file release.env config --quiet
docker compose --env-file release.env up -d --wait
```

For a **shared VM with a host Caddy service**, first check `ss -ltn` and choose an unused port. Set `APP_LOOPBACK_PORT` in `release.env` if you choose a port other than 3101. Start the app alone:

```sh
docker compose -f deploy/compose.shared.yaml --env-file release.env config --quiet
docker compose -f deploy/compose.shared.yaml --env-file release.env up -d --wait
```

Install the adapted `Caddyfile.shared.example` as a site block through the host's existing Caddy import layout. Set its hostname and upstream port. Validate the merged Caddy configuration before reloading it. Check the existing sites after reload. On either topology, only the proxy should accept public web traffic.

## Verify and roll back

Run the gates in order for the exact commit and deployment you intend to launch.

| Gate | Pass condition | Evidence to record |
| --- | --- | --- |
| Release build | In a clean checkout with Node.js 24, run `npm ci`, `npm audit --audit-level=high`, and `npm run verify`. Set `UV_VERIFY_COINS_LIVE=1` and `UV_VERIFY_TRADE_LIVE=1` for that run to include the read-only CoinGecko, Jupiter and Raydium browser checks. | Git SHA, test results, Linux image ID or digest, target architecture, and matching image revision label. |
| OCI rollout | Verify the target Compose config, start with `up -d --wait`, and confirm healthy containers. From a separate network, verify HTTP redirects to the exact HTTPS hostname, the certificate is valid, and the app port and database are private. `/api/health/live` confirms process liveness. | Hostname, deployed SHA and image ID, rollout time, and external network check results. |
| Signed-out production smoke | Run **Treasury → Practice example → Load worked example**. Confirm the receipt records 190.909090 USDC baseline and 184.615384 USDC stress. Exercise CoinGecko search and price history, a Jupiter paper quote, the Raydium directory and pool handoff, and the Solana activity watcher using a designated public account. | Receipt values, provider outcomes, and observed feature settings. |
| Live Unwind Preview | If launching this feature, configure the live providers and migrated database. Run `npm run verify:live` with `APP_ORIGIN` set to the public HTTPS origin, `LIVE_POOL_ADDRESS` set to a supported pool, and `LIVE_DEMO_WALLET` set to an explicitly designated public wallet holding at least `LIVE_DEMO_AMOUNT_ATOMIC` base units of the pool token. The command must verify the wallet balances, pool and market evidence, and a complete live receipt. | Redacted verification output and test time. A practice-only launch can leave `DATA_MODE=practice`. |
| Live swaps | Begin with `ENABLE_LIVE_SWAPS=false`. Enable it for a controlled acceptance run only once the preceding gates pass and the operator authorizes a wallet transaction. Confirm the outcome, amounts, and signature in Solana Explorer. Leave the feature disabled in the release until the transaction passes. | Operator approval and transaction signature. Paper quote and fixture tests cover separate paths. |
| Rollback | Retain the previous verified image, release environment, and proxy configuration. On staging, restore those release references, run the same Compose command with `up -d --wait`, and repeat the external smoke checks. Keep runtime secrets and quota data in place. For a first deployment, verify the procedure for taking the public endpoint offline. | Rollback result, prior image reference where applicable, and operator responsible for the decision. |

Launch when all required gates and the gates for advertised features have passed. Record skipped features as disabled. Keep private deployment plans and runtime credentials out of public Git history.
