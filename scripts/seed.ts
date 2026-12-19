import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { readingMinutes } from "../lib/readingTime";
import { articles, categories } from "../lib/schema";
import { seedArticles, seedCategories } from "./seed-data";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. See README.md.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

// Safe to run twice: anything that already exists is left alone.
await db.insert(categories).values(seedCategories).onConflictDoNothing();
const cats = await db.select().from(categories);
for (const [i, { category, cover, ...a }] of seedArticles.entries()) {
  await db.insert(articles).values({
    ...a, coverImageUrl: cover, categoryId: cats.find((c) => c.slug === category)?.id, status: "published",
    readingMinutes: readingMinutes(a.originalLang === "ur" ? a.bodyUr : a.bodyEn), publishedAt: new Date(Date.now() - i * 86_400_000 - 60_000),
  }).onConflictDoNothing();
}
console.log(`Seeded ${seedCategories.length} categories and ${seedArticles.length} articles.`);
await pool.end();
