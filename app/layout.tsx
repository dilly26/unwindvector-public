import "./style.css";
import type { Metadata } from "next";
import { siteOrigin } from "../lib/site-origin";
export const dynamic = "force-dynamic";
const origin = siteOrigin();
export const metadata: Metadata = {
	...(origin ? {metadataBase: new URL(origin), alternates: {canonical: "/"}} : {robots: {index:false, follow:false}}),
	title: "UnwindVector · Solana exit planner",
	description:
		"Preview a withdrawal or token sale and test your USDC cash target.",
	icons: { icon: "/icon.png", apple: "/touch.png" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	);
}
