import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit") ?? 10) || 10),
    );
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where = {
      ...(from &&
        to && {
          created_at: {
            gte: new Date(from),
            lte: new Date(new Date(to).setHours(23, 59, 59, 999)),
          },
        }),
    };

    const [orders, total] = await Promise.all([
      prisma.food_orders.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { created_at: "desc" },
        include: {
          food_order_items: { include: { dishes: true } },
          // Never send password hashes to the browser, even to admins.
          users: { select: { id: true, email: true, phone: true, address: true } },
        },
      }),
      prisma.food_orders.count({ where }),
    ]);

    return Response.json({ orders, total });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}
