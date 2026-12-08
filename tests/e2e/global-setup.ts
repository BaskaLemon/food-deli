// Start every run from the same seeded database.
export default async function globalSetup() {
  const { seed } = await import("./seed.mjs");
  await seed();
}
