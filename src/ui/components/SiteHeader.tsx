"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/copy/en";
import { Button } from "./Button";
import { HeaderGlass } from "./HeaderGlass";
import { Logo } from "./Logo";
import styles from "./SiteHeader.module.css";

const MENU_ID = "mobile-menu";

const { links } = copy.header;

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <header className={styles.header}>
      <HeaderGlass />
      <div className={styles.bar}>
        <a href={copy.logo.homeHref} aria-label={copy.logo.homeLabel}>
          <Logo size="header" />
        </a>
        <nav className={styles.links} aria-label={copy.header.navLabel}>
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={link.href === pathname ? "page" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <Button href={copy.cta.href} className={styles.cta}>
          {copy.cta.label}
        </Button>
        <button
          ref={toggleRef}
          className={styles.toggle}
          type="button"
          aria-expanded={open}
          aria-controls={MENU_ID}
          aria-label={open ? copy.header.closeMenu : copy.header.openMenu}
          onClick={() => setOpen(!open)}
        >
          <span />
          <span />
        </button>
      </div>
      <div className={styles.menu} id={MENU_ID} hidden={!open}>
        <nav aria-label={copy.header.mobileNavLabel}>
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={link.href === pathname ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <Button href={copy.cta.href} className={styles.menuCta}>
          {copy.cta.label}
        </Button>
      </div>
    </header>
  );
}
