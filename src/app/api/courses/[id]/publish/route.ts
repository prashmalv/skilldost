import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const course = await prisma.course.findUnique({ where: { id } });
    if (!course) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (!course.scormPath) {
      return NextResponse.json(
        { error: "Cannot publish: no SCORM content uploaded" },
        { status: 400 }
      );
    }

    const updated = await prisma.course.update({
      where: { id },
      data: { status: "PUBLISHED" },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Publish course error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const updated = await prisma.course.update({
      where: { id },
      data: { status: "DRAFT" },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Unpublish course error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
