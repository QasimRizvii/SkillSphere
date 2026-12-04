import { Link } from "react-router-dom";
import { Globe2 } from "lucide-react";
import brandMark from "@/assets/brand-mark.svg";
import { Container } from "@/components/ui/Container";
import { BRAND } from "@/constants/brand";
import { FOOTER_COLUMNS } from "@/data/navigation";

export function Footer() {
  return (
    <footer className="border-t border-border-subtle bg-surface-card">
      <Container className="py-12 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <img src={brandMark} alt="SkillSphere AI logo" className="h-9 w-9 rounded-lg" />
              <span className="text-lg font-bold tracking-tight text-text-main">{BRAND.name}</span>
            </Link>
            <p className="mt-3 text-sm font-semibold text-brand-primary">{BRAND.tagline}</p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-text-secondary">
              {BRAND.description}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface-bg px-3 py-1.5 text-xs font-medium text-text-secondary">
              <Globe2 className="h-3.5 w-3.5 text-brand-accent" aria-hidden="true" />
              Global AI-Powered Learning & Teaching Platform
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-4">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.title}>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-main">
                  {column.title}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        className="text-sm text-text-secondary transition hover:text-brand-primary"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border-subtle pt-6 text-xs text-text-secondary sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} SkillSphere AI. All rights reserved.</p>
          <p>
            Verified Educator Studio, AI Study Engine & Sandbox Payment Mode · Never share real
            credentials in test environments.
          </p>
        </div>
      </Container>
    </footer>
  );
}
