import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { OrderValidationError, parseOrderItems, priceOrder } from "@/lib/orders";
import { nanoid } from "nanoid";

export async function GET(req: Request) {
  const auth = requireUser(req);
  if (auth.error) return auth.error;

  try {
    const orders = await prisma.food_orders.findMany({
      where: { user_id: auth.user.id },
      orderBy: { created_at: "desc" },
    });

    return Response.json(orders);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = requireUser(req);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const address = typeof body?.address === "string" ? body.address.trim() : "";
    if (!address) {
      return Response.json(
        { error: "Delivery address is required" },
        { status: 400 },
      );
    }

    const requested = parseOrderItems(body?.items);
    const dishes = await prisma.dishes.findMany({
      where: { id: { in: requested.map((i) => i.dish_id) } },
      select: { id: true, price: true },
    });
    const { items, total } = priceOrder(requested, dishes);

    const order = await prisma.food_orders.create({
      data: {
        id: nanoid(),
        user_id: auth.user.id,
        total_price: total,
        status: "PENDING",
        address,
        food_order_items: {
          create: items.map((item) => ({
            id: nanoid(),
            dish_id: item.dish_id,
            quantity: item.quantity,
            price: item.price,
          })),
        },
      },
    });

    return Response.json(order);
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error(error);
    return Response.json({ error: "Failed to place order" }, { status: 500 });
  }
}
