"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getCurrentUser, type UserProfile } from "@/lib/auth";

const publicPaths = ["/login", "/register"];
const adminAllowedPaths = ["/admin/dashboard", "/admin", "/profil"];

export default function AuthShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const isPublicPath = publicPaths.includes(pathname);

  useEffect(() => {
    let active = true;

    async function checkAuth() {
      setIsChecking(true);
      try {
        const profile = await getCurrentUser();
        if (!active) return;
        setCurrentUser(profile);

        if (!isPublicPath && !profile) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
          return;
        }

        if (!isPublicPath && profile?.role === "admin") {
          const isAllowed = adminAllowedPaths.some((path) =>
            pathname.startsWith(path),
          );
          if (!isAllowed) {
            router.replace("/admin/dashboard");
            return;
          }
        }
      } catch (error) {
        console.error("Gagal memeriksa autentikasi:", error);
        if (active && !isPublicPath) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        }
      } finally {
        if (active) setIsChecking(false);
      }
    }

    void checkAuth();
    return () => {
      active = false;
    };
  }, [isPublicPath, pathname, router]);

  if (isChecking && !isPublicPath) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm font-medium text-slate-500">
          Memeriksa hak akses...
        </p>
      </div>
    );
  }

  if (isPublicPath) return <main className="min-h-screen">{children}</main>;

  return (
    <>
      <Navbar />
      <main>{children}</main>
      {currentUser?.role === "admin" ? (
        <footer className="border-t border-slate-800 bg-slate-900 py-6 text-center text-xs text-slate-400">
          Panel Administrator MotoFix Pro • Terproteksi &amp; Rahasia
        </footer>
      ) : (
        <Footer />
      )}
    </>
  );
}
