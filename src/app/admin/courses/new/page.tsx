"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewCoursePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<"details" | "upload" | "done">("details");
  const [courseId, setCourseId] = useState<string | null>(null);

  // Step 1: Course details
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [duration, setDuration] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  // Step 2: SCORM upload
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const [uploadResult, setUploadResult] = useState<{
    filesUploaded: number;
    scormPath: string;
  } | null>(null);

  // Publishing
  const [publishing, setPublishing] = useState(false);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setDetailsError("");
    setSavingDetails(true);

    const res = await fetch("/api/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, category, duration }),
    });

    const data = await res.json();
    if (!res.ok) {
      setDetailsError(data.error || "Failed to save course");
      setSavingDetails(false);
      return;
    }

    setCourseId(data.id);
    setStep("upload");
    setSavingDetails(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (!selected.name.endsWith(".zip")) {
      setUploadError("Please select a ZIP file containing your SCORM package.");
      return;
    }
    setUploadError("");
    setFile(selected);
  };

  const handleUpload = async () => {
    if (!file || !courseId) return;
    setUploading(true);
    setUploadError("");
    setUploadProgress(0);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("courseId", courseId);

    // Use XMLHttpRequest for progress tracking
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          setUploadProgress(Math.round((e.loaded / e.total) * 90));
        }
      };

      xhr.onload = () => {
        setUploadProgress(100);
        if (xhr.status >= 200 && xhr.status < 300) {
          const result = JSON.parse(xhr.responseText);
          setUploadResult(result);
          resolve();
        } else {
          const err = JSON.parse(xhr.responseText);
          setUploadError(err.error || "Upload failed");
          reject(new Error(err.error));
        }
      };

      xhr.onerror = () => {
        setUploadError("Network error during upload");
        reject(new Error("Network error"));
      };

      xhr.open("POST", "/api/upload/scorm");
      xhr.send(formData);
    }).catch(() => {});

    setUploading(false);
  };

  const handlePublish = async () => {
    if (!courseId) return;
    setPublishing(true);
    const res = await fetch(`/api/courses/${courseId}/publish`, { method: "POST" });
    if (res.ok) {
      setStep("done");
    }
    setPublishing(false);
  };

  const handleSaveDraft = () => {
    router.push("/admin/courses");
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
          <Link href="/admin" className="hover:text-blue-600">
            Admin
          </Link>
          <span>/</span>
          <Link href="/admin/courses" className="hover:text-blue-600">
            Courses
          </Link>
          <span>/</span>
          <span className="text-gray-900">New Course</span>
        </div>
        <h1 className="text-3xl font-bold text-gray-900">Create New Course</h1>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center gap-4 mb-10">
        {(["details", "upload", "done"] as const).map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                step === s
                  ? "bg-blue-600 text-white"
                  : (step === "upload" && s === "details") ||
                    step === "done"
                  ? "bg-green-500 text-white"
                  : "bg-gray-200 text-gray-600"
              }`}
            >
              {(step === "upload" && s === "details") || step === "done" && s !== "done"
                ? "✓"
                : i + 1}
            </div>
            <span className={`text-sm font-medium ${step === s ? "text-gray-900" : "text-gray-400"}`}>
              {s === "details" ? "Course Details" : s === "upload" ? "Upload SCORM" : "Done"}
            </span>
            {i < 2 && <div className="w-8 h-0.5 bg-gray-200 ml-2" />}
          </div>
        ))}
      </div>

      {/* Step 1: Course Details */}
      {step === "details" && (
        <form onSubmit={handleSaveDetails} className="bg-white rounded-2xl shadow-sm p-8 space-y-6">
          {detailsError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {detailsError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Course Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. Introduction to Safety Compliance"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="What will learners gain from this course?"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. Compliance, HR, IT"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Duration
              </label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. 30 minutes"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Link
              href="/admin/courses"
              className="px-5 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={savingDetails}
              className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {savingDetails ? "Saving..." : "Continue →"}
            </button>
          </div>
        </form>
      )}

      {/* Step 2: SCORM Upload */}
      {step === "upload" && (
        <div className="bg-white rounded-2xl shadow-sm p-8 space-y-6">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800">
            <p className="font-medium mb-1">Upload your SCORM package</p>
            <p>
              Upload a ZIP file containing your SCORM 1.2 or SCORM 2004 course. The package will
              be extracted and hosted on Azure Blob Storage.
            </p>
          </div>

          {/* Drop Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${
              file
                ? "border-green-400 bg-green-50"
                : "border-gray-300 hover:border-blue-400 hover:bg-blue-50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip"
              onChange={handleFileSelect}
              className="hidden"
            />
            {file ? (
              <div>
                <div className="text-4xl mb-3">📦</div>
                <p className="font-semibold text-gray-900">{file.name}</p>
                <p className="text-sm text-gray-500 mt-1">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    setUploadResult(null);
                    setUploadProgress(0);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="mt-3 text-sm text-red-600 hover:underline"
                >
                  Remove file
                </button>
              </div>
            ) : (
              <div>
                <div className="text-4xl mb-3">📂</div>
                <p className="font-semibold text-gray-700">
                  Click to upload or drag & drop
                </p>
                <p className="text-sm text-gray-500 mt-1">ZIP file, max 500MB</p>
              </div>
            )}
          </div>

          {uploadError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {uploadError}
            </div>
          )}

          {/* Upload Progress */}
          {uploading && (
            <div>
              <div className="flex justify-between text-sm text-gray-600 mb-2">
                <span>Uploading and extracting SCORM package...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Upload Success */}
          {uploadResult && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <p className="font-medium text-green-800">✅ SCORM package uploaded successfully!</p>
              <p className="text-sm text-green-700 mt-1">
                {uploadResult.filesUploaded} files extracted and hosted on Azure.
              </p>
            </div>
          )}

          <div className="flex justify-between gap-3 pt-2">
            <button
              onClick={handleSaveDraft}
              className="px-5 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Save as Draft
            </button>

            <div className="flex gap-3">
              {!uploadResult ? (
                <button
                  onClick={handleUpload}
                  disabled={!file || uploading}
                  className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {uploading ? "Uploading..." : "Upload SCORM Package"}
                </button>
              ) : (
                <button
                  onClick={handlePublish}
                  disabled={publishing}
                  className="px-5 py-2.5 bg-green-600 text-white font-medium rounded-xl hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  {publishing ? "Publishing..." : "🚀 Publish Course"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Done */}
      {step === "done" && (
        <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
          <div className="text-6xl mb-6">🎉</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Course Published!</h2>
          <p className="text-gray-600 mb-8">
            <strong>{title}</strong> is now live and available to all learners.
          </p>
          <div className="flex gap-4 justify-center">
            <Link
              href="/admin/courses"
              className="px-5 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Manage Courses
            </Link>
            <Link
              href={`/courses/${courseId}`}
              className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors"
            >
              Preview Course
            </Link>
            <Link
              href="/admin/courses/new"
              className="px-5 py-2.5 bg-green-600 text-white font-medium rounded-xl hover:bg-green-700 transition-colors"
            >
              + Add Another
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
