"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import Link from "next/link";

interface Course {
  id: string;
  title: string;
  description: string;
  category: string | null;
  duration: string | null;
  scormPath: string | null;
  status: string;
}

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch(`/api/courses/${id}`).then((r) => r.json()),
      session ? fetch("/api/enrollments").then((r) => r.json()) : Promise.resolve([]),
    ]).then(([courseData, enrollments]) => {
      setCourse(courseData.id ? courseData : null);
      if (Array.isArray(enrollments)) {
        setEnrolled(enrollments.some((e: { course: { id: string } }) => e.course.id === id));
      }
      setLoading(false);
    });
  }, [id, session]);

  const handleEnroll = async () => {
    if (!session) return;
    setEnrolling(true);
    const res = await fetch("/api/enrollments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: id }),
    });
    if (res.ok) setEnrolled(true);
    setEnrolling(false);
  };

  const handleLaunch = () => {
    if (!course?.scormPath) return;
    setLaunching(true);
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-2/3 mb-4" />
        <div className="h-4 bg-gray-200 rounded w-1/3 mb-8" />
        <div className="h-48 bg-gray-200 rounded-2xl" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Course not found</h2>
        <Link href="/courses" className="text-blue-600 hover:underline">
          Back to courses
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* SCORM Player */}
      {launching && course.scormPath && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-gray-900">Course Player</h2>
            <button
              onClick={() => setLaunching(false)}
              className="text-sm text-gray-500 hover:text-red-600"
            >
              Close Player
            </button>
          </div>
          <ScormPlayer courseId={id} scormPath={course.scormPath} />
        </div>
      )}

      {/* Course Info */}
      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <div className="h-48 bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center">
          <span className="text-6xl">📖</span>
        </div>
        <div className="p-8">
          <div className="flex flex-wrap gap-2 mb-4">
            {course.category && (
              <span className="text-sm font-medium text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
                {course.category}
              </span>
            )}
            {course.duration && (
              <span className="text-sm text-gray-600 bg-gray-100 px-3 py-1 rounded-full">
                ⏱ {course.duration}
              </span>
            )}
          </div>

          <h1 className="text-3xl font-bold text-gray-900 mb-4">{course.title}</h1>
          <p className="text-gray-600 text-lg leading-relaxed mb-8">{course.description}</p>

          <div className="flex gap-4">
            {!session ? (
              <Link
                href={`/login?callbackUrl=/courses/${id}`}
                className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors"
              >
                Sign in to Enroll
              </Link>
            ) : !enrolled ? (
              <button
                onClick={handleEnroll}
                disabled={enrolling}
                className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {enrolling ? "Enrolling..." : "Enroll for Free"}
              </button>
            ) : !launching ? (
              <button
                onClick={handleLaunch}
                disabled={!course.scormPath}
                className="px-6 py-3 bg-green-600 text-white font-semibold rounded-xl hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                {course.scormPath ? "▶ Launch Course" : "Content not available"}
              </button>
            ) : null}

            {enrolled && !launching && (
              <span className="flex items-center text-green-600 font-medium">
                ✓ Enrolled
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ScormPlayer({ courseId, scormPath }: { courseId: string; scormPath: string }) {
  useEffect(() => {
    // Inject SCORM API shim into the iframe via postMessage when it loads
    const handleMessage = async (event: MessageEvent) => {
      if (event.data?.type === "SCORM_COMMIT") {
        await fetch("/api/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courseId, ...event.data.data }),
        });
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [courseId]);

  return (
    <div className="bg-black rounded-2xl overflow-hidden" style={{ height: "600px" }}>
      <iframe
        src={scormPath}
        className="w-full h-full border-0"
        allow="fullscreen"
        title="Course Player"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
      />
    </div>
  );
}
