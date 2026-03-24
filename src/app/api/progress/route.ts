import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get("courseId");
    if (!courseId) return NextResponse.json({ error: "courseId required" }, { status: 400 });

    const progress = await prisma.userProgress.findUnique({
      where: { userId_courseId: { userId: session.user.id, courseId } },
    });

    return NextResponse.json(progress || {});
  } catch (error) {
    console.error("Get progress error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { courseId, completionStatus, score, totalTime, suspendData, lessonLocation } =
      await req.json();

    if (!courseId) return NextResponse.json({ error: "courseId required" }, { status: 400 });

    const progress = await prisma.userProgress.upsert({
      where: { userId_courseId: { userId: session.user.id, courseId } },
      update: { completionStatus, score, totalTime, suspendData, lessonLocation },
      create: {
        userId: session.user.id,
        courseId,
        completionStatus,
        score,
        totalTime,
        suspendData,
        lessonLocation,
      },
    });

    // If completed, mark enrollment as complete
    if (completionStatus === "passed" || completionStatus === "completed") {
      await prisma.enrollment.updateMany({
        where: { userId: session.user.id, courseId, completedAt: null },
        data: { completedAt: new Date() },
      });
    }

    return NextResponse.json(progress);
  } catch (error) {
    console.error("Save progress error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
