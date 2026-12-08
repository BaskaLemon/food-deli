// Resets the test database to a known state before the end-to-end run.
// Usage: DATABASE_URL=postgres://... node tests/e2e/seed.mjs
import { readFileSync } from "node:fs";
import pg from "pg";
import bcrypt from "bcrypt";

const { admin: ADMIN } = JSON.parse(
  readFileSync(new URL("./fixtures.json", import.meta.url), "utf8"),
);

const CATEGORIES = [
  "Appetizers",
  "Salads",
  "Pizzas",
  "Lunch Favorites",
  "Main Dishes",
  "Side Dish",
  "Brunch",
  "Desserts",
  "Beverages",
  "Fish & Sea Foods",
];

const DISHES = [
  { id: "dish-khuushuur", name: "Khuushuur", price: "12.50", category: 1 },
  { id: "dish-tsuivan", name: "Tsuivan", price: "15.00", category: 5 },
  { id: "dish-suutei-tsai", name: "Suutei Tsai", price: "2.00", category: 9 },
];

export async function seed() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      'TRUNCATE "food_order_items", "food_orders", "dishes", "categories", "users", "password_reset_tokens" RESTART IDENTITY CASCADE',
    );

    for (const [i, name] of CATEGORIES.entries()) {
      await client.query('INSERT INTO "categories" (id, name) VALUES ($1, $2)', [i + 1, name]);
    }
    await client.query(
      `SELECT setval(pg_get_serial_sequence('"categories"', 'id'), $1)`,
      [CATEGORIES.length],
    );

    for (const dish of DISHES) {
      await client.query(
        'INSERT INTO "dishes" (id, name, description, price, image_url, category_id) VALUES ($1, $2, $3, $4, $5, $6)',
        [dish.id, dish.name, `${dish.name} for testing`, dish.price, "/food-bike.jpg", dish.category],
      );
    }

    await client.query(
      'INSERT INTO "users" (id, email, password, role) VALUES ($1, $2, $3, $4)',
      ["admin-1", ADMIN.email, await bcrypt.hash(ADMIN.password, 10), "ADMIN"],
    );

    await client.query("COMMIT");
    console.log(`Seeded ${CATEGORIES.length} categories, ${DISHES.length} dishes and 1 admin.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seed().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
