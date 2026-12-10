"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { BarChart3, Dumbbell, House, Settings, Utensils } from "lucide-react";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/", key: "home", Icon: House },
  { href: "/ernaehrung", key: "nutrition", Icon: Utensils },
  { href: "/training", key: "training", Icon: Dumbbell },
  { href: "/statistik", key: "stats", Icon: BarChart3 },
  { href: "/einstellungen", key: "settings", Icon: Settings },
] as const;

export function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-lg
                 pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {ITEMS.map(({ href, key, Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition",
                  active ? "text-primary" : "text-muted hover:text-text",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition",
                    active && "bg-primary-soft",
                  )}
                >
                  <Icon size={22} strokeWidth={active ? 2.4 : 2} aria-hidden />
                </span>
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
