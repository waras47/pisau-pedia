"use client";

import { useState } from "react";

import { Container } from "@/shared/ui/Container";

import { mainNav } from "@/entities/navigation";

import { LocaleLink } from "@/features/locale-currency";

export function MegaMenu() {
  const [openLabel, setOpenLabel] = useState<string | null>(null);

  return (
    <nav
      className="hidden self-stretch lg:flex lg:items-center"
      onMouseLeave={() => setOpenLabel(null)}
      aria-label="Main"
    >
      <ul className="flex h-full items-center gap-8">
        {mainNav.map((item) => (
          <li key={item.label} onMouseEnter={() => setOpenLabel(item.label)}>
            <LocaleLink
              href={item.href}
              className="flex items-center py-5 text-sm font-medium uppercase tracking-widest2 text-foreground transition-colors hover:text-accent"
            >
              {item.label}
            </LocaleLink>
          </li>
        ))}
      </ul>

      {mainNav.map((item) =>
        item.columns && openLabel === item.label ? (
          <div
            key={item.label}
            className="absolute inset-x-0 top-full z-40 border-t border-border bg-surface shadow-lg"
          >
            <Container className={`grid gap-10 py-10 ${item.columns.length >= 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {item.columns.map((column) => (
                <div key={column.title} className="flex flex-col gap-3">
                  <span className="text-xs font-semibold uppercase tracking-widest2 text-muted-foreground">
                    {column.title}
                  </span>
                  <ul className="flex flex-col gap-2.5">
                    {column.links.map((link) => (
                      <li key={link.href}>
                        <LocaleLink
                          href={link.href}
                          className="text-sm text-foreground/90 transition-colors hover:text-accent"
                        >
                          {link.label}
                        </LocaleLink>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </Container>
          </div>
        ) : null,
      )}
    </nav>
  );
}
