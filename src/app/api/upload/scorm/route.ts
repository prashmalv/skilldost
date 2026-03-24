import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadBuffer } from "@/lib/azure-storage";
import AdmZip from "adm-zip";

const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB

function getContentType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    html: "text/html",
    htm: "text/html",
    js: "application/javascript",
    css: "text/css",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    json: "application/json",
    xml: "application/xml",
    mp4: "video/mp4",
    mp3: "audio/mpeg",
    pdf: "application/pdf",
    woff: "font/woff",
    woff2: "font/woff2",
    ttf: "font/ttf",
  };
  return mimeTypes[ext || ""] || "application/octet-stream";
}

function findScormEntryPoint(entries: { entryName: string }[]): string | null {
  const names = entries.map((e) => e.entryName);
  // Prefer imsmanifest.xml standard entry points
  const candidates = [
    "index.html",
    "index.htm",
    "story.html",
    "story.htm",
    "scorm.html",
    "launch.html",
  ];
  for (const c of candidates) {
    if (names.find((n) => n.toLowerCase() === c || n.toLowerCase().endsWith("/" + c))) {
      return names.find((n) => n.toLowerCase() === c || n.toLowerCase().endsWith("/" + c)) || null;
    }
  }
  // Fall back to first HTML file
  return names.find((n) => n.toLowerCase().endsWith(".html") || n.toLowerCase().endsWith(".htm")) || null;
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File;
    const courseId = formData.get("courseId") as string;

    if (!file || !courseId) {
      return NextResponse.json({ error: "File and courseId are required" }, { status: 400 });
    }

    if (!file.name.endsWith(".zip")) {
      return NextResponse.json({ error: "Only ZIP files are accepted" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File too large (max 500MB)" }, { status: 400 });
    }

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

    // Upload original ZIP
    const zipBuffer = Buffer.from(await file.arrayBuffer());
    const zipBlobName = `courses/${courseId}/package.zip`;
    await uploadBuffer(zipBlobName, zipBuffer, "application/zip");

    // Extract and upload each file
    const zip = new AdmZip(zipBuffer);
    const entries = zip.getEntries().filter((e) => !e.isDirectory);

    let entryPoint: string | null = null;
    const entryPointFile = findScormEntryPoint(entries);

    for (const entry of entries) {
      const entryBuffer = entry.getData();
      const blobName = `courses/${courseId}/content/${entry.entryName}`;
      const contentType = getContentType(entry.entryName);
      await uploadBuffer(blobName, entryBuffer, contentType);

      if (entry.entryName === entryPointFile) {
        const accountName = process.env.AZURE_STORAGE_ACCOUNT_NAME;
        const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || "scorm-content";
        entryPoint = `https://${accountName}.blob.core.windows.net/${containerName}/${blobName}`;
      }
    }

    // Update course with SCORM paths
    const accountName = process.env.AZURE_STORAGE_ACCOUNT_NAME;
    const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || "scorm-content";
    const zipUrl = `https://${accountName}.blob.core.windows.net/${containerName}/${zipBlobName}`;

    const updated = await prisma.course.update({
      where: { id: courseId },
      data: {
        scormZipPath: zipUrl,
        scormPath: entryPoint,
      },
    });

    return NextResponse.json({
      success: true,
      scormPath: updated.scormPath,
      filesUploaded: entries.length,
    });
  } catch (error) {
    console.error("SCORM upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
