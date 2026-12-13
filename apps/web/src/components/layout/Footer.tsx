import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { CategoryDto } from "@skillsphere/shared-types";
import { Globe2, Mail, Send, ShieldCheck, Sparkles } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { BRAND } from "@/constants/brand";
import { FOOTER_QUICK_LINKS, FOOTER_SUPPORT_LINKS } from "@/data/navigation";
import { ApiClientError } from "@/services/apiClient";
import { submitContactForm } from "@/services/adminService";
import { listPublicCategories } from "@/services/courseService";
import { usePlatformStore } from "@/store/platformStore";

export function Footer() {
  const settings = usePlatformStore((s) => s.settings);
  const cms = usePlatformStore((s) => s.cms);

  const siteName = settings?.siteName || BRAND.name;
  const tagline = settings?.tagline || BRAND.tagline;
  const supportEmail = settings?.supportEmail || BRAND.supportEmail;
  const copyrightEntity = settings?.copyrightEntity || siteName;
  const description = cms?.footerTagline || BRAND.description;

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterNotice, setNewsletterNotice] = useState<string | null>(null);
  const [newsletterError, setNewsletterError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listPublicCategories()
      .then((cats) => {
        if (active) setCategories(cats);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    setNewsletterNotice(null);
    setNewsletterError(null);
    const trimmed = newsletterEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError("Please enter a valid email address.");
      return;
    }

    setNewsletterBusy(true);
    try {
      await submitContactForm({
        fullName: "Newsletter Subscriber",
        email: trimmed,
        category: "general",
        subject: "SkillSphere Newsletter Subscription",
        message: `Subscribed email address (${trimmed}) to SkillSphere AI course updates.`,
      });
      setNewsletterEmail("");
      setNewsletterNotice("Subscribed! Watch your inbox for curated SkillSphere updates.");
    } catch (err) {
      setNewsletterError(
        err instanceof ApiClientError
          ? err.message
          : "Subscription request failed. Please try again.",
      );
    } finally {
      setNewsletterBusy(false);
    }
  };

  return (
    <footer
      id="footer"
      className="relative overflow-hidden border-t border-white/10 bg-[#17112B] text-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#7138C8] to-transparent"
      />
      <Container className="py-14 sm:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand Summary */}
          <div className="lg:col-span-3">
            <Link to="/" className="inline-flex items-center gap-2.5 rounded-lg focus:outline-none">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5422A8] to-[#7138C8] text-white shadow-sm">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-white">{siteName}</span>
            </Link>
            <p className="mt-3 text-xs font-semibold text-violet-300">{tagline}</p>
            <p className="mt-2.5 text-sm leading-relaxed text-white/70">{description}</p>

            <div className="mt-5 flex items-center gap-2.5">
              <a
                href={`mailto:${supportEmail}`}
                aria-label="Email SkillSphere Support"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#7138C8] hover:bg-[#5422A8] hover:text-white"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                to="/about"
                aria-label="SkillSphere Global Platform"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#7138C8] hover:bg-[#5422A8] hover:text-white"
              >
                <Globe2 className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/verify"
                aria-label="Verify Certificates"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#7138C8] hover:bg-[#5422A8] hover:text-white"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">Quick Links</h2>
            <ul className="mt-4 space-y-2.5">
              {FOOTER_QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="text-sm text-white/70 transition-colors duration-150 hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Dynamic Categories */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">Categories</h2>
            <ul className="mt-4 space-y-2.5">
              {categories.length > 0 ? (
                categories.slice(0, 6).map((cat) => (
                  <li key={cat.id}>
                    <Link
                      to={`/courses?category=${encodeURIComponent(cat.slug)}`}
                      className="text-sm text-white/70 transition-colors duration-150 hover:text-white"
                    >
                      {cat.name}
                    </Link>
                  </li>
                ))
              ) : (
                <li>
                  <Link
                    to="/courses"
                    className="text-sm text-white/70 transition-colors duration-150 hover:text-white"
                  >
                    Browse Catalog
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Column 4: Support */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">Support</h2>
            <ul className="mt-4 space-y-2.5">
              {FOOTER_SUPPORT_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="text-sm text-white/70 transition-colors duration-150 hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 5: Newsletter */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">Newsletter</h2>
            <p className="mt-4 text-sm leading-relaxed text-white/70">
              Subscribe for new course releases, study guides, and SkillSphere AI updates.
            </p>
            <form onSubmit={handleSubscribe} noValidate className="mt-4 space-y-2">
              <div className="flex overflow-hidden rounded-xl border border-white/15 bg-white/10 focus-within:border-[#7138C8]">
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  aria-label="Newsletter subscriber email"
                  placeholder="Enter your email"
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-white placeholder:text-white/50 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={newsletterBusy}
                  className="inline-flex shrink-0 items-center gap-1.5 bg-[#5422A8] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7138C8] disabled:opacity-60"
                >
                  {newsletterBusy ? "..." : "Subscribe"}
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {newsletterNotice ? (
                <p role="status" className="text-xs font-medium text-teal-300">
                  {newsletterNotice}
                </p>
              ) : null}
              {newsletterError ? (
                <p role="alert" className="text-xs font-medium text-amber-300">
                  {newsletterError}
                </p>
              ) : null}
            </form>
          </div>
        </div>

        {/* Bottom Copyright & Payment Strip */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-7 text-xs text-white/60 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {copyrightEntity}. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white/80">
              VISA
            </span>
            <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white/80">
              Mastercard
            </span>
            <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white/80">
              UPI / Razorpay Sandbox
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to="/privacy" className="transition-colors hover:text-white">
              Privacy Policy
            </Link>
            <Link to="/terms" className="transition-colors hover:text-white">
              Terms of Service
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
