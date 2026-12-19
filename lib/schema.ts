import { sql, type SQL } from "drizzle-orm";
import { customType, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
const ts = (name: string) => timestamp(name, { withTimezone: true });

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameUr: text("name_ur").notNull(),
  nameEn: text("name_en").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    originalLang: text("original_lang", { enum: ["ur", "en"] }).notNull(),
    titleUr: text("title_ur").notNull().default(""),
    titleEn: text("title_en").notNull().default(""),
    excerptUr: text("excerpt_ur").notNull().default(""),
    excerptEn: text("excerpt_en").notNull().default(""),
    bodyUr: text("body_ur").notNull().default(""),
    bodyEn: text("body_en").notNull().default(""),
    translationStatus: text("translation_status", { enum: ["none", "machine", "reviewed"] }).notNull().default("none"),
    coverImageUrl: text("cover_image_url"),
    coverAlt: text("cover_alt"),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    status: text("status", { enum: ["draft", "scheduled", "published"] }).notNull().default("draft"),
    publishAt: ts("publish_at"),
    publishedAt: ts("published_at"),
    readingMinutes: integer("reading_minutes").notNull().default(1),
    viewCount: integer("view_count").notNull().default(0),
    // Titles weigh more than bodies. translate() folds Arabic letter forms into
    // their Urdu equivalents so either keyboard finds the same article.
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      (): SQL => sql`setweight(to_tsvector('simple'::regconfig, translate(title_ur, 'يكىة', 'یکیہ')), 'A') || setweight(to_tsvector('english'::regconfig, title_en), 'A') || setweight(to_tsvector('simple'::regconfig, translate(excerpt_ur, 'يكىة', 'یکیہ')), 'B') || setweight(to_tsvector('english'::regconfig, excerpt_en), 'B') || setweight(to_tsvector('simple'::regconfig, translate(regexp_replace(body_ur, '<[^>]+>', ' ', 'g'), 'يكىة', 'یکیہ')), 'C') || setweight(to_tsvector('english'::regconfig, regexp_replace(body_en, '<[^>]+>', ' ', 'g')), 'C')`,
    ),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (t) => [
    index("articles_search_idx").using("gin", t.searchVector),
    index("articles_status_published_idx").on(t.status, t.publishedAt.desc()),
    index("articles_category_idx").on(t.categoryId),
  ],
);

export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id").notNull().references(() => articles.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => comments.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    body: text("body").notNull(),
    lang: text("lang", { enum: ["ur", "en"] }).notNull(),
    status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
    ipHash: text("ip_hash").notNull(),
    translation: text("translation"), // cached translation into the other language
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("comments_article_idx").on(t.articleId, t.status), index("comments_status_idx").on(t.status, t.createdAt)],
);

export type WordPayload = {
  definitions?: { partOfSpeech: string; text: string }[];
  explanation?: string;
  translation?: string;
};

export const wordLookupCache = pgTable(
  "word_lookup_cache",
  {
    word: text("word").notNull(),
    lang: text("lang", { enum: ["ur", "en"] }).notNull(),
    payload: jsonb("payload").$type<WordPayload>().notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.word, t.lang] })],
);

export const settings = pgTable("settings", { key: text("key").primaryKey(), value: jsonb("value").notNull() });

export type Article = typeof articles.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Comment = typeof comments.$inferSelect;
