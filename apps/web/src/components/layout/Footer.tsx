import { Link } from "react-router-dom";
import { Globe2, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { BRAND } from "@/constants/brand";
import { FOOTER_COLUMNS } from "@/data/navigation";
import { usePlatformStore } from "@/store/platformStore";

export function Footer() {
  const settings = usePlatformStore((s) => s.settings);
  const cms = usePlatformStore((s) => s.cms);
  const siteName = settings?.siteName || BRAND.name;
  const tagline = settings?.tagline || BRAND.tagline;
  const supportEmail = settings?.supportEmail || BRAND.supportEmail;
  const supportPhone = settings?.supportPhone || "";
  const copyrightEntity = settings?.copyrightEntity || siteName;
  const description = cms?.footerTagline || BRAND.description;
  const cmsFooterLinks = cms?.footerLinks ?? [];

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#0B0B0B] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#6C63FF]/70 to-transparent"
      />
      <Container className="py-14 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2.5 rounded-lg focus:outline-none">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#6C63FF] text-white">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-white">{siteName}</span>
            </Link>
            <p className="mt-3 text-sm font-semibold text-teal-400">{tagline}</p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-neutral-400">{description}</p>

            <div className="mt-5 space-y-2.5 text-xs text-neutral-400">
              <a
                href={`mailto:${supportEmail}`}
                className="inline-flex items-center gap-2 text-neutral-300 transition-colors hover:text-white"
              >
                <Mail className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                {supportEmail}
              </a>
              {supportPhone ? <p className="text-neutral-400">{supportPhone}</p> : null}
              {cmsFooterLinks.length > 0 ? (
                <div className="flex flex-wrap gap-3 pt-1">
                  {cmsFooterLinks.map((lnk) => (
                    <Link
                      key={`${lnk.to}-${lnk.label}`}
                      to={lnk.to}
                      className="text-xs text-neutral-300 underline-offset-2 hover:text-white hover:underline"
                    >
                      {lnk.label}
                    </Link>
                  ))}
                </div>
              ) : null}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-neutral-300">
                  <Globe2 className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                  Global EdTech Platform
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-neutral-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#8B83FF]" aria-hidden="true" />
                  Sandbox Billing Active
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.title}>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                  {column.title}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        className="text-sm text-neutral-400 transition-colors duration-150 hover:text-white"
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

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 text-xs text-neutral-400 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {copyrightEntity}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to="/privacy" className="transition-colors hover:text-white">
              Privacy Policy
            </Link>
            <Link to="/terms" className="transition-colors hover:text-white">
              Terms of Service
            </Link>
            <Link to="/refund-policy" className="transition-colors hover:text-white">
              Refund Policy
            </Link>
            <Link to="/contact" className="transition-colors hover:text-white">
              Support
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
