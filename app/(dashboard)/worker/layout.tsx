"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function WorkerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  const isAllowed = user?.role?.toUpperCase() === "CAPSTER";

  useEffect(() => {
    if (!loading && (!user || !isAllowed)) {
      router.replace("/login");
    }
  }, [loading, user, isAllowed, router]);

  if (loading || !user || !isAllowed) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-paper">
        <p className="text-sm text-graphite">Memuat...</p>
      </div>
    );
  }

  return <>{children}</>;
}
