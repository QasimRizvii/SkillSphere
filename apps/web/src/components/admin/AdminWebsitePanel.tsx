import type {
  ContactSubmissionDto,
  PlatformCmsContentDto,
  PlatformCmsStateDto,
} from "@skillsphere/shared-types";
import { CheckCircle2, Eye, Globe2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormControls";

interface AdminWebsitePanelProps {
  cmsDraft: PlatformCmsContentDto;
  cmsState: PlatformCmsStateDto | null;
  contacts: ContactSubmissionDto[];
  busy: boolean;
  onChange: (next: PlatformCmsContentDto) => void;
  onPreview: () => void;
  onSaveDraft: () => void;
  onPublishLive: () => void;
  onUpdateContact: (id: string, status: ContactSubmissionDto["status"]) => void;
}

export function AdminWebsitePanel({
  cmsDraft,
  cmsState,
  contacts,
  busy,
  onChange,
  onPreview,
  onSaveDraft,
  onPublishLive,
  onUpdateContact,
}: AdminWebsitePanelProps) {
  const faqItems = cmsDraft.faqItems ?? [];
  const navbarLinks = cmsDraft.navbarLinks ?? [];
  const footerLinks = cmsDraft.footerLinks ?? [];
  const highlights = cmsDraft.aboutHighlights ?? [];
  const staticPages = cmsDraft.staticPages ?? {
    privacyPolicy: "",
    termsOfService: "",
    refundPolicy: "",
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text-main">
                Website Management, SEO &amp; Policies
              </h2>
              <p className="text-xs text-text-secondary">
                Edit Homepage Hero, Banners, About, Contact, FAQs, Navigation links, SEO meta tags,
                and static policy text.
                {cmsState?.publishedAt
                  ? ` Last published: ${new Date(cmsState.publishedAt).toLocaleString()}`
                  : ""}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={onPreview}>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Preview Draft
            </Button>
          </div>

          <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-bg p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
              Homepage Hero &amp; Announcement Banner
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Hero Eyebrow"
                value={cmsDraft.heroEyebrow}
                onChange={(e) => onChange({ ...cmsDraft, heroEyebrow: e.target.value })}
              />
              <Input
                label="Hero Title"
                value={cmsDraft.heroTitle}
                onChange={(e) => onChange({ ...cmsDraft, heroTitle: e.target.value })}
              />
            </div>
            <Textarea
              label="Hero Subtitle"
              rows={2}
              value={cmsDraft.heroSubtitle}
              onChange={(e) => onChange({ ...cmsDraft, heroSubtitle: e.target.value })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Primary CTA Label"
                value={cmsDraft.heroPrimaryCtaLabel}
                onChange={(e) => onChange({ ...cmsDraft, heroPrimaryCtaLabel: e.target.value })}
              />
              <Input
                label="Secondary CTA Label"
                value={cmsDraft.heroSecondaryCtaLabel}
                onChange={(e) => onChange({ ...cmsDraft, heroSecondaryCtaLabel: e.target.value })}
              />
            </div>
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-text-main">
                <input
                  type="checkbox"
                  checked={cmsDraft.noticeBannerEnabled}
                  onChange={(e) => onChange({ ...cmsDraft, noticeBannerEnabled: e.target.checked })}
                />
                Show top announcement banner across public pages
              </label>
              <Input
                label="Announcement Banner Text"
                value={cmsDraft.noticeBannerText}
                onChange={(e) => onChange({ ...cmsDraft, noticeBannerText: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-bg p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-text-secondary">
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              SEO Metadata &amp; Social Preview
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Default SEO Title"
                value={cmsDraft.seoTitle ?? ""}
                onChange={(e) => onChange({ ...cmsDraft, seoTitle: e.target.value })}
                placeholder="SkillSphere AI — Global Learning Platform"
              />
              <Input
                label="OG Share Image URL (optional)"
                value={cmsDraft.seoOgImageUrl ?? ""}
                onChange={(e) => onChange({ ...cmsDraft, seoOgImageUrl: e.target.value || null })}
                placeholder="https://... or /og-cover.png"
              />
            </div>
            <Textarea
              label="Default SEO Meta Description"
              rows={2}
              value={cmsDraft.seoDescription ?? ""}
              onChange={(e) => onChange({ ...cmsDraft, seoDescription: e.target.value })}
            />
          </div>

          <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-bg p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
              Pricing, Footer, About &amp; Contact Copy
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Pricing Transparency Note"
                value={cmsDraft.pricingNote}
                onChange={(e) => onChange({ ...cmsDraft, pricingNote: e.target.value })}
              />
              <Input
                label="Footer Tagline"
                value={cmsDraft.footerTagline}
                onChange={(e) => onChange({ ...cmsDraft, footerTagline: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="About Page Heading"
                value={cmsDraft.aboutHeading ?? ""}
                onChange={(e) => onChange({ ...cmsDraft, aboutHeading: e.target.value })}
              />
              <Input
                label="Contact Page Heading"
                value={cmsDraft.contactHeading ?? ""}
                onChange={(e) => onChange({ ...cmsDraft, contactHeading: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Textarea
                label="About Mission Statement"
                rows={2}
                value={cmsDraft.aboutMission ?? ""}
                onChange={(e) => onChange({ ...cmsDraft, aboutMission: e.target.value })}
              />
              <Textarea
                label="Contact Intro"
                rows={2}
                value={cmsDraft.contactIntro ?? ""}
                onChange={(e) => onChange({ ...cmsDraft, contactIntro: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Support Hours"
                value={cmsDraft.supportHours ?? ""}
                onChange={(e) => onChange({ ...cmsDraft, supportHours: e.target.value })}
              />
              <Textarea
                label="About Highlights (one per line, max 6)"
                rows={2}
                value={highlights.join("\n")}
                onChange={(e) =>
                  onChange({
                    ...cmsDraft,
                    aboutHighlights: e.target.value
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 6),
                  })
                }
              />
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-bg p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
              Static Policies (Privacy, Terms, Refund)
            </h3>
            <Textarea
              label="Privacy Policy Summary"
              rows={2}
              value={staticPages.privacyPolicy}
              onChange={(e) =>
                onChange({
                  ...cmsDraft,
                  staticPages: { ...staticPages, privacyPolicy: e.target.value },
                })
              }
            />
            <Textarea
              label="Terms of Service Summary"
              rows={2}
              value={staticPages.termsOfService}
              onChange={(e) =>
                onChange({
                  ...cmsDraft,
                  staticPages: { ...staticPages, termsOfService: e.target.value },
                })
              }
            />
            <Textarea
              label="Refund Policy Summary"
              rows={2}
              value={staticPages.refundPolicy}
              onChange={(e) =>
                onChange({
                  ...cmsDraft,
                  staticPages: { ...staticPages, refundPolicy: e.target.value },
                })
              }
            />
          </div>

          {/* FAQ Builder */}
          <div className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                CMS FAQ Items ({faqItems.length}/20)
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={faqItems.length >= 20}
                onClick={() =>
                  onChange({
                    ...cmsDraft,
                    faqItems: [
                      ...faqItems,
                      { question: "New FAQ Question?", answer: "Clear answer for learners." },
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add FAQ
              </Button>
            </div>
            <div className="space-y-2">
              {faqItems.map((item, idx) => (
                <div
                  key={`faq-${idx}`}
                  className="space-y-2 rounded-lg border border-border-subtle bg-surface-card p-3"
                >
                  <div className="flex items-start gap-2">
                    <div className="flex-1">
                      <Input
                        label={`Question ${idx + 1}`}
                        value={item.question}
                        onChange={(e) => {
                          const next = [...faqItems];
                          next[idx] = { ...item, question: e.target.value };
                          onChange({ ...cmsDraft, faqItems: next });
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove FAQ ${idx + 1}`}
                      onClick={() =>
                        onChange({
                          ...cmsDraft,
                          faqItems: faqItems.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                    </Button>
                  </div>
                  <Textarea
                    label="Answer"
                    rows={2}
                    value={item.answer}
                    onChange={(e) => {
                      const next = [...faqItems];
                      next[idx] = { ...item, answer: e.target.value };
                      onChange({ ...cmsDraft, faqItems: next });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                  Navbar Links ({navbarLinks.length}/8)
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={navbarLinks.length >= 8}
                  onClick={() =>
                    onChange({
                      ...cmsDraft,
                      navbarLinks: [...navbarLinks, { label: "Explore", to: "/courses" }],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </Button>
              </div>
              {navbarLinks.map((lnk, idx) => (
                <div key={`nav-${idx}`} className="grid grid-cols-12 items-end gap-2">
                  <div className="col-span-5">
                    <Input
                      label="Label"
                      value={lnk.label}
                      onChange={(e) => {
                        const next = [...navbarLinks];
                        next[idx] = { ...lnk, label: e.target.value };
                        onChange({ ...cmsDraft, navbarLinks: next });
                      }}
                    />
                  </div>
                  <div className="col-span-5">
                    <Input
                      label="Route (/...)"
                      value={lnk.to}
                      onChange={(e) => {
                        const next = [...navbarLinks];
                        next[idx] = { ...lnk, to: e.target.value };
                        onChange({ ...cmsDraft, navbarLinks: next });
                      }}
                    />
                  </div>
                  <div className="col-span-2 flex justify-end pb-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete navbar link ${idx + 1}`}
                      onClick={() =>
                        onChange({
                          ...cmsDraft,
                          navbarLinks: navbarLinks.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                  Footer Links ({footerLinks.length}/12)
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={footerLinks.length >= 12}
                  onClick={() =>
                    onChange({
                      ...cmsDraft,
                      footerLinks: [...footerLinks, { label: "Courses", to: "/courses" }],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </Button>
              </div>
              {footerLinks.map((lnk, idx) => (
                <div key={`ftr-${idx}`} className="grid grid-cols-12 items-end gap-2">
                  <div className="col-span-5">
                    <Input
                      label="Label"
                      value={lnk.label}
                      onChange={(e) => {
                        const next = [...footerLinks];
                        next[idx] = { ...lnk, label: e.target.value };
                        onChange({ ...cmsDraft, footerLinks: next });
                      }}
                    />
                  </div>
                  <div className="col-span-5">
                    <Input
                      label="Route (/...)"
                      value={lnk.to}
                      onChange={(e) => {
                        const next = [...footerLinks];
                        next[idx] = { ...lnk, to: e.target.value };
                        onChange({ ...cmsDraft, footerLinks: next });
                      }}
                    />
                  </div>
                  <div className="col-span-2 flex justify-end pb-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete footer link ${idx + 1}`}
                      onClick={() =>
                        onChange({
                          ...cmsDraft,
                          footerLinks: footerLinks.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button type="button" variant="outline" disabled={busy} onClick={onSaveDraft}>
              Save Draft
            </Button>
            <Button type="button" variant="primary" disabled={busy} onClick={onPublishLive}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Publish Live
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Contact Form Support Inbox */}
      <Card>
        <CardContent className="space-y-4">
          <div>
            <h2 className="text-base font-bold text-text-main">
              Contact Form Submissions ({contacts.length})
            </h2>
            <p className="text-xs text-text-secondary">
              Public inquiries submitted via the Contact page.
            </p>
          </div>
          {contacts.length === 0 ? (
            <p className="text-xs text-text-secondary">No contact submissions received yet.</p>
          ) : (
            <div className="space-y-3">
              {contacts.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                >
                  <div className="max-w-2xl space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-text-main">{c.subject}</strong>
                      <Badge
                        tone={
                          c.status === "resolved"
                            ? "teal"
                            : c.status === "in_progress"
                              ? "blue"
                              : "amber"
                        }
                      >
                        {c.status}
                      </Badge>
                      <Badge tone="neutral">{c.category}</Badge>
                    </div>
                    <p className="text-text-secondary">
                      {c.fullName} ({c.email}) • {new Date(c.createdAt).toLocaleString()}
                    </p>
                    <p className="text-text-main">{c.message}</p>
                  </div>
                  <div className="w-40">
                    <Select
                      label="Ticket Status"
                      value={c.status}
                      onChange={(e) =>
                        onUpdateContact(c.id, e.target.value as ContactSubmissionDto["status"])
                      }
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </Select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
