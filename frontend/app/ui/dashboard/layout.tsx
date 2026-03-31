"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  TrendingDown,
  FileText,
  Settings,
} from "lucide-react";

/** Served from `public/Logo.png` — URL is `/Logo.png` */
const LOGO_SRC = "/Logo.png";

const links = [
  { path: "/", icon: LayoutDashboard, label: "Dashboard" },
  { path: "/tires", icon: Package, label: "Tires" },
  { path: "/price-drops", icon: TrendingDown, label: "Price Drops" },
  { path: "/job-logs", icon: FileText, label: "Job Logs" },
  { path: "/settings", icon: Settings, label: "Settings" },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen w-full">
      <aside className="fixed left-0 top-0 z-20 flex h-screen w-52 flex-col bg-slate-800">
        <div className="mx-4 flex h-40 shrink-0 items-center justify-center border-b border-slate-700/80 px-2">
          <Image
            src={LOGO_SRC}
            alt="Logo"
            width={200}
            height={80}
            className="h-auto max-h-32 w-auto max-w-[180px] object-contain"
            priority
          />
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <nav className="space-y-2" data-testid="sidebar-nav">
            {links.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.path;
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`sidebar-link w-full rounded-md text-slate-200 no-underline hover:bg-slate-700/80 hover:text-white ${active ? "active bg-slate-700" : ""}`}
                  data-testid={`nav-link-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <Icon className="size-5" aria-hidden />
                  <span className="leading-none">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>
      <main
        className="ml-52 min-h-screen flex-1 overflow-y-auto p-6 md:p-6"
        data-testid="main-content"
      >
        {children}
      </main>
    </div>
  );
}
