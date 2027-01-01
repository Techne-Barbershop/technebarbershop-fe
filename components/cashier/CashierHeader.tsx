"use client";

import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import Avatar from "@/components/admin/Avatar";
import { useAuth } from "@/context/AuthContext";

const TITLES: Record<string, string> = {
  "/cashier": "Daftar Reservasi",
  "/cashier/order": "Tambah Order",
};

export default function CashierHeader({
  onMenuClick,
}: {
  onMenuClick: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  
  // Find matching title, allowing for subpaths
  let title = "Kasir";
  if (pathname.startsWith("/cashier/beranda")) {
    title = "Beranda";
  } else if (pathname.startsWith("/cashier/order")) {
    title = "Tambah Order";
  } else if (pathname.startsWith("/cashier/walkin")) {
    title = "Walk In";
  } else if (pathname.startsWith("/cashier/product")) {
    title = "Penjualan Produk";
  } else if (pathname.startsWith("/cashier/pelanggan")) {
    title = "Pelanggan";
  } else if (pathname.startsWith("/cashier/staf")) {
    title = "Staf";
  } else if (pathname.startsWith("/cashier/layanan")) {
    title = "Layanan";
  } else if (pathname.startsWith("/cashier/inventori")) {
    title = "Inventori";
  } else if (pathname === "/cashier") {
    title = "Daftar Reservasi";
  }

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
      <div className="flex h-16 items-center gap-3 px-4 md:gap-4 md:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-black transition active:scale-95 lg:hidden"
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-bold text-black">{title}</h1>
        <div className="ml-auto flex items-center gap-3">
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 transition active:scale-95 hover:bg-gray-50"
          >
            <Icon name="logout" className="h-4.5 w-4.5" />
          </button>
          <Avatar name={user?.name ?? "Kasir"} size="sm" />
        </div>
      </div>
    </header>
  );
}
