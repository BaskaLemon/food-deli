import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

/** Returns one of the signed-in user's own orders, with its items. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = requireUser(req);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const order = await prisma.food_orders.findFirst({
      where: { id, user_id: auth.user.id },
      include: { food_order_items: { include: { dishes: true } } },
    });

    if (!order) {
      return Response.json({ error: "Order not found" }, { status: 404 });
    }
    return Response.json(order);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Failed to fetch order" }, { status: 500 });
  }
}
