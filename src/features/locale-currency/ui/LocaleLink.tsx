"use client";

import { type ComponentPropsWithoutRef, forwardRef } from "react";
import Link from "next/link";

import { toLocalePath } from "@/shared/i18n/locale-path";

import { useLocaleCurrency } from "../model/LocaleProvider";

interface LocaleLinkProps extends Omit<ComponentPropsWithoutRef<typeof Link>, "href"> {
  href: string;
}

/** next/link that stays in the visitor's language: opens the /en address when there is one. */
export const LocaleLink = forwardRef<HTMLAnchorElement, LocaleLinkProps>(
  function LocaleLink({ href, ...props }, ref) {
    const { locale } = useLocaleCurrency();
    return <Link ref={ref} href={toLocalePath(href, locale)} {...props} />;
  },
);
