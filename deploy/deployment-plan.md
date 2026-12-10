# UnwindVector on Oracle Cloud Mumbai

## Choose the VM

In OCI, select **India West (Mumbai)**, region `ap-mumbai-1`. In **Compute → Instances → Create instance**, use a dedicated compartment and check which shapes and images the console offers. Mumbai has one availability domain. [Oracle region list](https://docs.oracle.com/en-us/iaas/Content/General/Concepts/regions.htm)

| Choice | Starting size | Image and build platform |
| --- | --- | --- |
| Preferred | `VM.Standard.A1.Flex`, 1 OCPU and 6 GB RAM | Ubuntu 24.04 LTS Arm64, `linux/arm64` |
| More headroom | `VM.Standard.A1.Flex`, 2 OCPUs and 12 GB RAM | Same Arm64 image. Check remaining tenancy entitlement first. |
| Paid fallback | Available AMD or Intel standard Flex shape, 1 OCPU and 8 GB RAM | Ubuntu 24.04 LTS x86-64, `linux/amd64`. Review the console estimate before provisioning. |

Start with a 50 GB boot volume and verify its estimate and quota. Select the **Always Free eligible** option when available. Free compute eligibility depends on the tenancy home region and remaining quota. If Mumbai has no available A1 capacity, review the paid fallback in Mumbai before making a purchase. Build the image off the VM when possible. [Oracle Free Tier limits](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) · [Compute shapes](https://docs.oracle.com/en-us/iaas/Content/Compute/References/computeshapes.htm)

## Set up and launch

1. Create or select a VCN with a public subnet and internet gateway. Use an NSG and host firewall to expose HTTPS and HTTP on TCP 443 and 80. Restrict SSH on TCP 22 to your admin IP and use an SSH key. Keep the app port and Postgres private.
2. Install Docker Engine and Compose on the VM. Point the app's DNS name at its public IP. If the VM already has a reverse proxy, use the shared-host setup and a free loopback port.
3. Build and tag the image from the verified GitHub commit for the selected architecture. Transfer or pull it to the VM. Configure Caddy and the app with the HTTPS origin. Store provider credentials and signing keys on the server, outside Git. Follow the [operator runbook](README.md) for runtime variables, database migrations, Compose commands and rollback.
4. Start with the CoinGecko explorer, Jupiter paper quotes and Raydium directory. Configure the providers for live Unwind Preview and enable wallet-approved swaps once the deployment passes its read-only checks.
5. From another network, verify HTTPS, health, live prices and quotes, liquidity pools, wallet activity and the Treasury practice example. Record the deployed commit and public URL. Add that URL to the project README after it passes. Keep the previous image available for rollback.
