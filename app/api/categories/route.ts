import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    const categories = await prisma.categories.findMany({
      orderBy: { id: "asc" },
    });

    return Response.json(categories);
  } catch (error) {
    console.error(error);
    return Response.json(
      { error: "Failed to fetch categories" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();

    const categories = await prisma.categories.createMany({
      data: body,
      skipDuplicates: true,
    });

    return Response.json(categories);
  } catch (error) {
    console.error(error);
    return Response.json(
      { error: "Failed to create categories" },
      { status: 500 },
    );
  }
}
