import { readFile } from "node:fs/promises";
import postgres from "postgres";
if (!process.env.DATABASE_MIGRATION_URL)
	throw Error("Set DATABASE_MIGRATION_URL for the migration job");
const sql = postgres(process.env.DATABASE_MIGRATION_URL, {
	ssl: { rejectUnauthorized: true },
	max: 1,
});
try {
	const schema = await readFile(
		new URL("./schema.sql", import.meta.url),
		"utf8",
	);
	await sql.begin(async (tx) => {
		await tx.unsafe(schema);
	});
	console.log("Schema v1 ready");
} finally {
	await sql.end();
}
