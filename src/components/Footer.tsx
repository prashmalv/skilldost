import Image from "next/image";

export function Footer() {
  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-sm text-gray-500">
            &copy; {new Date().getFullYear()} SkillDost. All rights reserved.
          </p>
          <a
            href="https://rightleft.ai"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-blue-600 transition-colors"
          >
            <span>Powered &amp; created by</span>
            <Image
              src="https://yt3.googleusercontent.com/AYkmqM1WLvgkcCxgG-ueWKa996bkx8BCipUKDGbqkb7cq8CF4ErBtHGhTu4opnqAEzWrn4s_dg=s160-c-k-c0x00ffffff-no-rj"
              alt="RLAI"
              width={20}
              height={20}
              className="rounded-full"
              unoptimized
            />
            <span className="font-semibold text-blue-600">RLAI</span>
            <span className="text-gray-400">— rightleft.ai</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
