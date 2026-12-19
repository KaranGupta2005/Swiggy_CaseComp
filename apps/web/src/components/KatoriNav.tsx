"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, ScanLine } from "lucide-react";
import { KatoriLogo } from "./KatoriLogo";

const NAV_LINKS = [
  { href: "/demo", label: "Thali" },
  { href: "/scan", label: "Scan menu" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/pulse", label: "Pulse" }
] as const;

export function KatoriEcosystemBar({ subtitle = "DTU · Hostel dinner" }: { subtitle?: string }) {
  const pathname = usePathname();
  return (
    <header className="v2-header">
      <div className="v2-header-inner">
        <div className="v2-header-left">
          <Link href="/demo" className="v2-brand-link" aria-label="katori home">
            <KatoriLogo size="md" />
          </Link>
          <span className="v2-vbar" aria-hidden="true" />
          <span className="v2-location">
            <MapPin size={16} strokeWidth={2.3} className="v2-pin" aria-hidden="true" />
            <span>{subtitle}</span>
          </span>
        </div>

        <nav className="v2-header-right" aria-label="Navigation">
          <div className="v2-nav-links">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`v2-nav-link${active ? " active" : ""}`}
                >
                  {item.href === "/scan" && <ScanLine size={15} strokeWidth={2.2} aria-hidden="true" />}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
          <Link href="/demo" className="v2-mobile-back">
            Tray
          </Link>
        </nav>
      </div>
    </header>
  );
}
