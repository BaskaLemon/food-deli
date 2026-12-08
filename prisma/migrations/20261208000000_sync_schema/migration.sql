-- Brings the migration history in line with schema.prisma.
-- Written to be safe on databases that were already updated with `prisma db push`.

-- categories.icon exists in the schema but was never migrated.
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "icon" TEXT;

-- The schema calls the order address column "address"; the first migration named it "delivery_address".
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'food_orders' AND column_name = 'delivery_address'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'food_orders' AND column_name = 'address'
  ) THEN
    ALTER TABLE "food_orders" RENAME COLUMN "delivery_address" TO "address";
  END IF;
END $$;

ALTER TABLE "food_orders" ADD COLUMN IF NOT EXISTS "address" TEXT;
