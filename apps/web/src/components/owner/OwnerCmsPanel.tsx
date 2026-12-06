import type { PlatformCmsContentDto, PlatformCmsStateDto } from "@skillsphere/shared-types";
import { CheckCircle2, Eye, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/FormControls";

interface OwnerCmsPanelProps {
  cmsDraft: PlatformCmsContentDto;
  cmsState: PlatformCmsStateDto | null;
  isOwner: boolean;
  busy: boolean;
  onChange: (next: PlatformCmsContentDto) => void;
  onPreview: () => void;
  onSaveDraft: () => void;
  onPublishLive: () => void;
}

export function OwnerCmsPanel({
  cmsDraft,
  cmsState,
  isOwner,
  busy,
  onChange,
  onPreview,
  onSaveDraft,
  onPublishLive,
}: OwnerCmsPanelProps) {
  const faqItems = cmsDraft.faqItems ?? [];
  const navbarLinks = cmsDraft.navbarLinks ?? [];
  const footerLinks = cmsDraft.footerLinks ?? [];
  const highlights = cmsDraft.aboutHighlights ?? [];

  return (
    <Card>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-text-main">Website Content (CMS)</h2>
            <p className="text-xs text-text-secondary">
              Manage Homepage Hero, Banners, About, Contact, Pricing copy, FAQs, and Navigation
              links.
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

        {/* Hero & Banner */}
        <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-bg p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
            Homepage Hero &amp; Site Announcement Banner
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
            rows={3}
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
              Show top announcement banner across public site
            </label>
            <Input
              label="Announcement Banner Text"
              value={cmsDraft.noticeBannerText}
              onChange={(e) => onChange({ ...cmsDraft, noticeBannerText: e.target.value })}
            />
          </div>
        </div>

        {/* About, Contact, Pricing & Footer */}
        <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-bg p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
            About, Contact, Pricing &amp; Footer Copy
          </h3>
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
              label="Contact Intro Description"
              rows={2}
              value={cmsDraft.contactIntro ?? ""}
              onChange={(e) => onChange({ ...cmsDraft, contactIntro: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Support Hours"
              value={cmsDraft.supportHours ?? ""}
              onChange={(e) => onChange({ ...cmsDraft, supportHours: e.target.value })}
            />
            <Input
              label="Pricing Page Note"
              value={cmsDraft.pricingNote}
              onChange={(e) => onChange({ ...cmsDraft, pricingNote: e.target.value })}
            />
            <Input
              label="Footer Description"
              value={cmsDraft.footerTagline}
              onChange={(e) => onChange({ ...cmsDraft, footerTagline: e.target.value })}
            />
          </div>
          <Textarea
            label="About Highlights (one highlight per line, max 6)"
            rows={3}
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
          {faqItems.length === 0 ? (
            <p className="text-xs text-text-secondary">
              No custom FAQ entries yet. Add items to display on /faq.
            </p>
          ) : (
            <div className="space-y-3">
              {faqItems.map((item, idx) => (
                <div
                  key={`faq-${idx}`}
                  className="space-y-2 rounded-lg border border-border-subtle bg-surface-card p-3"
                >
                  <div className="flex items-start justify-between gap-2">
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
          )}
        </div>

        {/* Navigation & Footer Links */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                Public Navbar Links ({navbarLinks.length}/8)
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={navbarLinks.length >= 8}
                onClick={() =>
                  onChange({
                    ...cmsDraft,
                    navbarLinks: [...navbarLinks, { label: "New Link", to: "/courses" }],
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
                Custom Footer Links ({footerLinks.length}/12)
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
          {isOwner ? (
            <Button type="button" variant="primary" disabled={busy} onClick={onPublishLive}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Publish Live
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
