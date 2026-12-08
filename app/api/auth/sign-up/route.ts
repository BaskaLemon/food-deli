import { nanoid } from "nanoid";
import { hashPassword, signToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isValidEmail, isStrongPassword } from "@/lib/validation";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const { phone, address } = body ?? {};

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "Please enter a valid email" }, { status: 400 });
    }
    if (!isStrongPassword(password)) {
      return NextResponse.json(
        {
          error:
            "Password must be 8-20 characters with an uppercase letter, a lowercase letter, a number and a symbol",
        },
        { status: 400 },
      );
    }

    const existing = await prisma.users.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (existing) {
      return NextResponse.json({ error: "Email already exists" }, { status: 400 });
    }

    const user = await prisma.users.create({
      data: {
        id: nanoid(),
        email,
        password: await hashPassword(password),
        phone,
        address,
        role: "USER",
      },
      // Only return safe fields; the password hash never leaves the server.
      select: { id: true, email: true, role: true },
    });

    const token = signToken({ id: user.id, role: user.role || "USER" });

    return NextResponse.json({ token, user });
  } catch (error) {
    console.error("[SIGN-UP ERROR]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
