import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir("public", { recursive: true });
const grad = (id, a, b) =>
	'<linearGradient id="' +
	id +
	'" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="' +
	a +
	'"/><stop offset="1" stop-color="' +
	b +
	'"/></linearGradient>';
function cube(x, y, size, ticker, face, side, ink, mark) {
	const w = 100,
		h = 53,
		d = 105;
	return `<g transform="translate(${x} ${y}) scale(${size})" stroke-linejoin="round"><ellipse cx="3" cy="172" rx="108" ry="24" fill="#586256" opacity=".21" filter="url(#shadow)"/><path d="M0 0L100 53 0 106 -100 53Z" fill="url(#top)" stroke="#dadfd4" stroke-width="5"/><path d="M-100 53L0 106V211L-100 158Z" fill="${face}" stroke="${face}" stroke-width="5"/><path d="M0 106L100 53V158L0 211Z" fill="${side}" stroke="${side}" stroke-width="5"/><path d="M-96 55L0 106 96 55 M0 108V205" stroke="#ffffff" opacity=".65" stroke-width="2" fill="none"/><g transform="matrix(1 .53 0 1 -100 53)"><rect x="19" y="18" width="63" height="67" rx="15" fill="#eef0e7" opacity=".7" stroke="${ink}"/><text x="50" y="65" text-anchor="middle" font-family="Arial" font-size="43" font-weight="bold" fill="${ink}">${mark}</text></g><g transform="matrix(1 -.53 0 1 0 106)"><text x="50" y="66" text-anchor="middle" font-family="Arial" font-size="21" font-weight="bold" fill="#f7f8f1">${ticker}</text></g></g>`;
}
const poster = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620" viewBox="0 0 650 448"><defs>${grad("top", "#fffef6", "#cbd5c9")}<filter id="shadow" x="-50%" width="200%" y="-90%" height="290%"><feGaussianBlur stdDeviation="10"/></filter><pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".8" fill="#93a394"/></pattern></defs><rect width="650" height="448" rx="24" fill="#eaf0e8"/><rect width="650" height="448" fill="url(#dots)" opacity=".7"/>${cube(378, 25, 0.88, "ETH", "#d5c5dc", "#9785a1", "#62596c", "♦")}${cube(190, 84, 1.06, "SOL", "#b8cfb9", "#7e9a82", "#3d6351", "≋")}${cube(488, 188, 0.82, "BTC", "#d3d4c7", "#979b8e", "#626857", "₿")}${cube(317, 231, 0.91, "USDC", "#c5d6cb", "#869d91", "#475e53", "$")}</svg>`;
await sharp(Buffer.from(poster))
	.webp({ quality: 86 })
	.toFile("public/coins.webp");
const icon = Buffer.from(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#294b39"/><path d="m32 8 23 13v23L32 57 9 44V21Zm0 25L9 21m23 12 23-12M32 33v24m6-23 11-6m-11 12 11-6m-11 12 11-6" fill="none" stroke="#eff4e9" stroke-width="3" stroke-linejoin="round"/></svg>',
);
for (const [size, name] of [
	[32, "icon"],
	[180, "touch"],
])
	await sharp(icon)
		.resize(size, size)
		.png()
		.toFile("public/" + name + ".png");
const icons = await Promise.all(
	[16, 32, 48].map((size) => sharp(icon).resize(size, size).png().toBuffer()),
);
const head = Buffer.alloc(54);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(3, 4);
let pos = 54;
icons.forEach((b, i) => {
	const k = 6 + 16 * i;
	head[k] = head[k + 1] = [16, 32, 48][i];
	head.writeUInt16LE(1, k + 4);
	head.writeUInt16LE(32, k + 6);
	head.writeUInt32LE(b.length, k + 8);
	head.writeUInt32LE(pos, k + 12);
	pos += b.length;
});
await writeFile("public/favicon.ico", Buffer.concat([head, ...icons]));
