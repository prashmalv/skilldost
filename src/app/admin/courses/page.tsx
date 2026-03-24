"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Course {
  id: string;
  title: string;
  description: string;
  status: string;
  category: string | null;
  duration: string | null;
  createdAt: string;
  scormPath: string | null;
  _count: { enrollments: number };
}

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchCourses = () => {
    fetch("/api/courses?all=true")
      .then((r) => r.json())
      .then((data) => {
        setCourses(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => { fetchCourses(); }, []);

  const handlePublish = async (courseId: string, publish: boolean) => {
    setActionLoading(courseId);
    const res = await fetch(`/api/courses/${courseId}/publish`, {
      method: publish ? "POST" : "DELETE",
    });
    if (res.ok) fetchCourses();
    else {
      const err = await res.json();
      alert(err.error || "Action failed");
    }
    setActionLoading(null);
  };

  const handleDelete = async (courseId: string, title: string) => {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    setActionLoading(courseId);
    await fetch(`/api/courses/${courseId}`, { method: "DELETE" });
    setCourses((prev) => prev.filter((c) => c.id !== courseId));
    setActionLoading(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Courses</h1>
          <p className="text-gray-600 mt-1">Manage all your SCORM courses.</p>
        </div>
        <Link
          href="/admin/courses/new"
          className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors"
        >
          + New Course
        </Link>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl shadow-sm p-6 animate-pulse h-24" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl shadow-sm">
          <div className="text-5xl mb-4">📭</div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No courses yet</h3>
          <Link
            href="/admin/courses/new"
            className="px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors inline-block mt-2"
          >
            Create Your First Course
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Course
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  SCORM
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Enrolled
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {courses.map((course) => (
                <tr key={course.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-medium text-gray-900">{course.title}</p>
                      <p className="text-sm text-gray-500 mt-0.5">{course.category || "—"}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={course.status} />
                  </td>
                  <td className="px-6 py-4">
                    {course.scormPath ? (
                      <span className="text-green-600 text-sm font-medium">✓ Uploaded</span>
                    ) : (
                      <span className="text-gray-400 text-sm">Not uploaded</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {course._count.enrollments}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/courses/${course.id}`}
                        className="text-sm text-blue-600 hover:underline font-medium"
                      >
                        Edit
                      </Link>
                      {course.status === "PUBLISHED" ? (
                        <button
                          onClick={() => handlePublish(course.id, false)}
                          disabled={actionLoading === course.id}
                          className="text-sm text-yellow-600 hover:underline font-medium disabled:opacity-50"
                        >
                          Unpublish
                        </button>
                      ) : (
                        <button
                          onClick={() => handlePublish(course.id, true)}
                          disabled={actionLoading === course.id || !course.scormPath}
                          className="text-sm text-green-600 hover:underline font-medium disabled:opacity-50"
                          title={!course.scormPath ? "Upload SCORM first" : ""}
                        >
                          Publish
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(course.id, course.title)}
                        disabled={actionLoading === course.id}
                        className="text-sm text-red-600 hover:underline font-medium disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PUBLISHED: "bg-green-50 text-green-700",
    DRAFT: "bg-yellow-50 text-yellow-700",
    ARCHIVED: "bg-gray-100 text-gray-600",
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${styles[status] || styles.DRAFT}`}>
      {status}
    </span>
  );
}
