export type OrderItemInput = { dish_id: string; quantity: number };

export type PricedItem = { dish_id: string; quantity: number; price: number };

export const MAX_QUANTITY_PER_ITEM = 99;

export const ORDER_STATUSES = ["PENDING", "DELIVERED", "CANCELLED"] as const;

export class OrderValidationError extends Error {}

/** Checks the shape of the client's order request. Prices sent by the client are ignored. */
export function parseOrderItems(raw: unknown): OrderItemInput[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new OrderValidationError("Order must contain at least one item");
  }

  const merged = new Map<string, number>();
  for (const entry of raw) {
    const dishId = (entry as { dish_id?: unknown })?.dish_id;
    const quantity = (entry as { quantity?: unknown })?.quantity;

    if (typeof dishId !== "string" || dishId.length === 0) {
      throw new OrderValidationError("Each item needs a dish_id");
    }
    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_QUANTITY_PER_ITEM
    ) {
      throw new OrderValidationError(
        `Quantity must be a whole number between 1 and ${MAX_QUANTITY_PER_ITEM}`,
      );
    }
    merged.set(dishId, (merged.get(dishId) ?? 0) + quantity);
  }

  return [...merged].map(([dish_id, quantity]) => {
    if (quantity > MAX_QUANTITY_PER_ITEM) {
      throw new OrderValidationError(
        `Quantity must be a whole number between 1 and ${MAX_QUANTITY_PER_ITEM}`,
      );
    }
    return { dish_id, quantity };
  });
}

/**
 * Prices the order from the database's dish prices, so the client cannot change what it pays.
 * Totals are summed in cents to avoid floating-point drift.
 */
export function priceOrder(
  items: OrderItemInput[],
  dishes: { id: string; price: unknown }[],
): { items: PricedItem[]; total: number } {
  const priceById = new Map(
    dishes
      .filter((d) => d.price !== null && d.price !== undefined && d.price !== "")
      .map((d) => [d.id, Number(d.price)]),
  );

  let totalCents = 0;
  const priced = items.map((item) => {
    const price = priceById.get(item.dish_id);
    if (price === undefined || !Number.isFinite(price) || price < 0) {
      throw new OrderValidationError(`Dish ${item.dish_id} is not available`);
    }
    totalCents += Math.round(price * 100) * item.quantity;
    return { ...item, price };
  });

  return { items: priced, total: totalCents / 100 };
}
