"use client";
import { useEffect, useRef, useState } from "react";
import { getWallets } from "@wallet-standard/app";
import bs58 from "bs58";
import { api } from "./client";
export default function PrivateRuns({
	receipt,
	reopen,
}: {
	receipt: any;
	reopen: (r: any) => void;
}) {
	const [list, L] = useState<any[]>([]),
		[owner, O] = useState(""),
		[msg, M] = useState(""),
		[wallet, W] = useState<any>(null),
		[signingIn, setSigningIn] = useState(false),
		[signOutPending, setSignOutPending] = useState(false);
	const sessionGeneration = useRef(0);
	async function act(fn: () => Promise<void>) {
		const generation = sessionGeneration.current;
		try {
			M("");
			await fn();
		} catch {
			if (sessionGeneration.current === generation)
				M(
					"Wallet or private storage unavailable. Retry after checking the connection.",
				);
		}
	}
	async function logout() {
		const generation = ++sessionGeneration.current;
		setSignOutPending(true);
		L([]);
		reopen(null);
		try {
			await api("auth/logout", {});
			if (sessionGeneration.current === generation) {
				O("");
				W(null);
				setSignOutPending(false);
			}
		} catch {
			if (sessionGeneration.current === generation)
				M("Could not revoke this session. Try signing out again.");
		}
	}
	async function signIn() {
		setSigningIn(true);
		const generation = ++sessionGeneration.current;
		try {
			const selected = getWallets()
				.get()
				.find(
					(wallet) =>
						"solana:signMessage" in wallet.features &&
						"standard:connect" in wallet.features,
				);
			if (!selected) throw Error("No wallet");
			const features = selected.features as any;
			const {
				accounts: [account],
			} = await features["standard:connect"].connect();
			const challenge = await api("auth/challenge", { owner: account.address });
			const [signed] = await features["solana:signMessage"].signMessage({
				account,
				message: new TextEncoder().encode(challenge.message),
			});
			await api("auth/verify", {
				owner: account.address,
				nonce: challenge.nonce,
				signature: bs58.encode(signed.signature),
			});
			if (
				!selected.accounts.some(
					(current) => current.address === account.address,
				)
			) {
				await logout();
				return;
			}
			W(selected);
			O(account.address);
			const runs = await api("runs");
			if (sessionGeneration.current === generation) L(runs);
		} catch {
			if (sessionGeneration.current === generation)
				M("Wallet sign-in could not be completed. Try again.");
		} finally {
			setSigningIn(false);
		}
	}
	useEffect(() => {
		if (!wallet) return;
		return wallet.features["standard:events"]?.on("change", (v: any) => {
			if (v.accounts && !v.accounts.some((a: any) => a.address === owner))
				void act(logout);
		});
	}, [wallet, owner]);
	return (
		<section>
			<h2>Private runs</h2>
			{signOutPending ? (
				<button onClick={() => act(logout)}>Finish signing out</button>
			) : !owner ? (
				<button disabled={signingIn} onClick={() => act(signIn)}>
					Sign in with wallet
				</button>
			) : (
				<>
					<button
						disabled={!receipt?.proof}
						onClick={() =>
							act(async () => {
								const generation = sessionGeneration.current;
								await api("runs", {
									receipt,
									requestKey: receipt.fingerprint
										.slice(0, 32)
										.replace(
											/^(........)(....)(....)(....)(............)$/,
											"$1-$2-$3-$4-$5",
										),
								});
								const runs = await api("runs");
								if (sessionGeneration.current === generation) L(runs);
							})
						}
					>
						Save privately
					</button>{" "}
					<button onClick={() => act(logout)}>Sign out</button>
					{list.map((r) => (
						<p key={r.id}>
							<button
								onClick={() =>
									act(async () => {
										const generation = sessionGeneration.current;
										const saved = await api("runs/" + r.id);
										if (sessionGeneration.current === generation) reopen(saved);
									})
								}
							>
								Open {r.created}
							</button>{" "}
							<button
								onClick={() =>
									act(async () => {
										const generation = sessionGeneration.current;
										await api("runs/" + r.id, undefined, "DELETE");
										const runs = await api("runs");
										if (sessionGeneration.current === generation) L(runs);
									})
								}
							>
								Delete run
							</button>
						</p>
					))}
				</>
			)}
			{msg && <p role="alert">{msg}</p>}
		</section>
	);
}
