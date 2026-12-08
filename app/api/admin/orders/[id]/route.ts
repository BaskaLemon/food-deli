import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUSES } from "@/lib/orders";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const body = await req.json().catch(() => null);
    const status = body?.status;

    if (!ORDER_STATUSES.includes(status)) {
      return Response.json(
        { error: `Status must be one of ${ORDER_STATUSES.join(", ")}` },
        { status: 400 },
      );
    }

    const existing = await prisma.food_orders.findUnique({ where: { id } });
    if (!existing) {
      return Response.json({ error: "Order not found" }, { status: 404 });
    }

    const order = await prisma.food_orders.update({
      where: { id },
      data: { status },
    });

    return Response.json(order);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Failed to update order" }, { status: 500 });
  }
}
