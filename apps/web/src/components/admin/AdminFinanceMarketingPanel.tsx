import { useState } from "react";
import {
  isPaymentRefundableStatus,
  isPaymentSettledStatus,
  type AdminBroadcastNotificationSummaryDto,
  type BillingPlanConfigDto,
  type CouponDto,
  type CourseCurrency,
  type InstitutionalInquiryDto,
  type MarketingCampaignChannel,
  type MarketingCampaignDto,
  type MarketingCampaignStatus,
  type NotificationBroadcastTarget,
  type PaymentRecordDto,
  type TeacherPayoutDto,
} from "@skillsphere/shared-types";
import { Banknote, Megaphone, Plus, RefreshCw, Send, Tag, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormControls";

interface AdminFinancePanelProps {
  billingConfig: BillingPlanConfigDto | null;
  payments: PaymentRecordDto[];
  payouts: TeacherPayoutDto[];
  coupons: CouponDto[];
  inquiries: InstitutionalInquiryDto[];
  busy: boolean;
  onSaveBillingSettings: (input: {
    proMonthlyInr: number;
    proAnnualInr: number;
    proMonthlyUsd: number;
    proAnnualUsd: number;
    platformCommissionPercent: number;
  }) => Promise<void>;
  onRefundPayment: (paymentId: string, reason: string, amount?: number) => void;
  onCreatePayout: (input: {
    teacherId: string;
    amount: number;
    currency: CourseCurrency;
    payoutMethodSummary: string;
    payoutReference: string;
  }) => Promise<void>;
  onCreateCoupon: (input: {
    code: string;
    description: string;
    discountType: "percent" | "fixed";
    discountValue: number;
    currency: "INR" | "USD" | "ALL";
    applicableTo: "all" | "course" | "subscription";
    minOrderAmount: number;
  }) => Promise<void>;
  onToggleCoupon: (coupon: CouponDto) => void;
  onDeleteCoupon: (couponId: string) => void;
  onUpdateInquiry: (id: string, status: InstitutionalInquiryDto["status"]) => void;
}

export function AdminFinancePanel({
  billingConfig,
  payments,
  payouts,
  coupons,
  inquiries,
  busy,
  onSaveBillingSettings,
  onRefundPayment,
  onCreatePayout,
  onCreateCoupon,
  onToggleCoupon,
  onDeleteCoupon,
  onUpdateInquiry,
}: AdminFinancePanelProps) {
  const [subTab, setSubTab] = useState<"transactions" | "coupons" | "payouts" | "plans" | "leads">(
    "transactions",
  );

  const [proMonthlyInr, setProMonthlyInr] = useState(String(billingConfig?.proMonthlyInr ?? 149));
  const [proAnnualInr, setProAnnualInr] = useState(String(billingConfig?.proAnnualInr ?? 1188));
  const [proMonthlyUsd, setProMonthlyUsd] = useState(String(billingConfig?.proMonthlyUsd ?? 5));
  const [proAnnualUsd, setProAnnualUsd] = useState(String(billingConfig?.proAnnualUsd ?? 48));
  const [commissionPct, setCommissionPct] = useState(
    String(billingConfig?.platformCommissionPercent ?? 20),
  );

  const [refundReason, setRefundReason] = useState("Customer refund requested");
  const [partialRefundAmount, setPartialRefundAmount] = useState("");
  const [payoutTeacherId, setPayoutTeacherId] = useState("");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutCurrency, setPayoutCurrency] = useState<CourseCurrency>("INR");
  const [payoutRef, setPayoutRef] = useState("");

  const [couponCode, setCouponCode] = useState("");
  const [couponDesc, setCouponDesc] = useState("");
  const [couponType, setCouponType] = useState<"percent" | "fixed">("percent");
  const [couponVal, setCouponVal] = useState("15");
  const [couponCurr, setCouponCurr] = useState<"INR" | "USD" | "ALL">("ALL");
  const [couponScope, setCouponScope] = useState<"all" | "course" | "subscription">("all");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: "transactions", label: `Payments (${payments.length})` },
          { id: "coupons", label: `Coupons (${coupons.length})` },
          { id: "payouts", label: `Teacher Payouts (${payouts.length})` },
          { id: "plans", label: "Plan Pricing & Commission" },
          { id: "leads", label: `Enterprise Leads (${inquiries.length})` },
        ].map((t) => (
          <Button
            key={t.id}
            type="button"
            size="sm"
            variant={subTab === t.id ? "primary" : "outline"}
            onClick={() => setSubTab(t.id as typeof subTab)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {subTab === "transactions" ? (
        <Card>
          <CardContent className="space-y-3 p-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Refund Reason (applied when clicking Refund)"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
              <Input
                label="Optional Partial Refund Amount (leave blank for full refund)"
                type="number"
                min="1"
                step="0.01"
                placeholder="Full remaining balance"
                value={partialRefundAmount}
                onChange={(e) => setPartialRefundAmount(e.target.value)}
              />
            </div>
            {payments.length === 0 ? (
              <p className="py-4 text-text-secondary">No transactions recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {payments.map((p) => {
                  const refunded = p.refundedAmount ?? 0;
                  const remaining = Number(Math.max(0, p.grossAmount - refunded).toFixed(2));
                  const customAmt = Number(partialRefundAmount);
                  const requestedAmt =
                    partialRefundAmount.trim() !== "" && Number.isFinite(customAmt) && customAmt > 0
                      ? customAmt
                      : undefined;
                  return (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-text-main">{p.invoiceNumber}</strong>
                          <Badge
                            tone={
                              isPaymentSettledStatus(p.status)
                                ? "teal"
                                : p.status === "refunded" || p.status === "partially_refunded"
                                  ? "amber"
                                  : "neutral"
                            }
                          >
                            {p.status}
                          </Badge>
                          <Badge tone="neutral">
                            {p.provider}
                            {p.mode && p.provider === "razorpay" ? ` (${p.mode})` : ""}
                          </Badge>
                          {p.couponCode ? <Badge tone="violet">{p.couponCode}</Badge> : null}
                        </div>
                        <p className="text-text-secondary">
                          {p.studentName
                            ? `${p.studentName}${p.studentEmail ? ` (${p.studentEmail})` : ""} • `
                            : ""}
                          {p.courseTitle ?? p.planCode ?? p.itemType}
                        </p>
                        <p className="text-text-secondary">
                          Gross: {p.currency === "USD" ? "$" : "₹"}
                          {p.grossAmount}
                          {p.discountAmount && p.discountAmount > 0
                            ? ` (Discount ${p.currency === "USD" ? "$" : "₹"}${p.discountAmount})`
                            : ""}{" "}
                          • Fee {p.platformFeeAmount} / Teacher Net {p.teacherNetAmount} •{" "}
                          {new Date(p.createdAt).toLocaleString()}
                        </p>
                        <p className="font-mono text-[11px] text-text-secondary">
                          Payment ID: {p.providerPaymentId ?? p.id} • Order ID: {p.providerOrderId}
                        </p>
                        {refunded > 0 ? (
                          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            Refunded {p.currency === "USD" ? "$" : "₹"}
                            {refunded} of {p.grossAmount}
                            {p.refundReason ? ` • ${p.refundReason}` : ""}
                          </p>
                        ) : null}
                      </div>
                      {isPaymentRefundableStatus(p.status) && remaining > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => onRefundPayment(p.id, refundReason, requestedAmt)}
                          >
                            {requestedAmt ? `Refund ${requestedAmt}` : "Full Refund"}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {subTab === "coupons" ? (
        <Card>
          <CardContent className="space-y-4 p-4 text-xs">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-main">
              <Tag className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              Create Promotional Coupon
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Coupon Code"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="WELCOME20"
              />
              <Select
                label="Discount Type"
                value={couponType}
                onChange={(e) => setCouponType(e.target.value as "percent" | "fixed")}
              >
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed Amount</option>
              </Select>
              <Input
                label={couponType === "percent" ? "Percent (1–90%)" : "Fixed Value"}
                type="number"
                value={couponVal}
                onChange={(e) => setCouponVal(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Description"
                value={couponDesc}
                onChange={(e) => setCouponDesc(e.target.value)}
                placeholder="Launch discount"
              />
              <Select
                label="Currency"
                value={couponCurr}
                onChange={(e) => setCouponCurr(e.target.value as "INR" | "USD" | "ALL")}
              >
                <option value="ALL">All Currencies</option>
                <option value="INR">INR Only</option>
                <option value="USD">USD Only</option>
              </Select>
              <Select
                label="Applicable To"
                value={couponScope}
                onChange={(e) =>
                  setCouponScope(e.target.value as "all" | "course" | "subscription")
                }
              >
                <option value="all">All Orders</option>
                <option value="course">Course Purchases Only</option>
                <option value="subscription">Pro Subscriptions Only</option>
              </Select>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || couponCode.trim().length < 3}
              onClick={async () => {
                await onCreateCoupon({
                  code: couponCode.trim(),
                  description: couponDesc.trim() || "Promotional discount",
                  discountType: couponType,
                  discountValue: Number(couponVal) || 10,
                  currency: couponCurr,
                  applicableTo: couponScope,
                  minOrderAmount: 0,
                });
                setCouponCode("");
                setCouponDesc("");
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Coupon
            </Button>

            <div className="space-y-2 border-t border-border-subtle pt-3">
              {coupons.length === 0 ? (
                <p className="text-text-secondary">No coupons configured yet.</p>
              ) : (
                coupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="font-mono text-sm text-text-main">{c.code}</strong>
                        <Badge tone={c.isActive ? "teal" : "neutral"}>
                          {c.isActive ? "Active" : "Paused"}
                        </Badge>
                        <Badge tone="blue">
                          {c.discountType === "percent"
                            ? `${c.discountValue}% off`
                            : `${c.discountValue} ${c.currency} off`}
                        </Badge>
                      </div>
                      <p className="text-text-secondary">
                        {c.description} • Scope: {c.applicableTo} • Used {c.usedCount}
                        {c.maxUses ? `/${c.maxUses}` : ""} times
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => onToggleCoupon(c)}
                      >
                        {c.isActive ? "Pause" : "Activate"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => onDeleteCoupon(c.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {subTab === "payouts" ? (
        <Card>
          <CardContent className="space-y-4 p-4 text-xs">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-main">
              <Banknote className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              Record Teacher Payout
            </h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <Input
                label="Teacher User ID"
                value={payoutTeacherId}
                onChange={(e) => setPayoutTeacherId(e.target.value)}
                placeholder="Mongo ObjectId"
              />
              <Input
                label="Amount"
                type="number"
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                placeholder="1000"
              />
              <Select
                label="Currency"
                value={payoutCurrency}
                onChange={(e) => setPayoutCurrency(e.target.value as CourseCurrency)}
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
              </Select>
              <Input
                label="Bank / UPI Transfer Reference"
                value={payoutRef}
                onChange={(e) => setPayoutRef(e.target.value)}
                placeholder="UTR-994021"
              />
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || !payoutTeacherId.trim() || !payoutAmount || !payoutRef.trim()}
              onClick={async () => {
                await onCreatePayout({
                  teacherId: payoutTeacherId.trim(),
                  amount: Number(payoutAmount),
                  currency: payoutCurrency,
                  payoutMethodSummary: "Bank/UPI",
                  payoutReference: payoutRef.trim(),
                });
                setPayoutTeacherId("");
                setPayoutAmount("");
                setPayoutRef("");
              }}
            >
              Record Paid Payout
            </Button>

            <div className="space-y-2 border-t border-border-subtle pt-3">
              {payouts.map((po) => (
                <div
                  key={po.id}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-bg p-3"
                >
                  <div>
                    <strong className="text-text-main">
                      {po.teacherName ?? po.teacherId} • {po.currency === "USD" ? "$" : "₹"}
                      {po.amount}
                    </strong>
                    <p className="text-text-secondary">
                      Ref: {po.payoutReference} • {new Date(po.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Badge tone="teal">{po.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {subTab === "plans" ? (
        <Card>
          <CardContent className="space-y-4 p-4 text-xs">
            <h3 className="text-sm font-bold text-text-main">
              Subscription Pricing &amp; Global Platform Commission
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Pro Monthly (INR ₹)"
                type="number"
                value={proMonthlyInr}
                onChange={(e) => setProMonthlyInr(e.target.value)}
              />
              <Input
                label="Pro Annual (INR ₹)"
                type="number"
                value={proAnnualInr}
                onChange={(e) => setProAnnualInr(e.target.value)}
              />
              <Input
                label="Default Commission (%)"
                type="number"
                value={commissionPct}
                onChange={(e) => setCommissionPct(e.target.value)}
              />
              <Input
                label="Pro Monthly (USD $)"
                type="number"
                value={proMonthlyUsd}
                onChange={(e) => setProMonthlyUsd(e.target.value)}
              />
              <Input
                label="Pro Annual (USD $)"
                type="number"
                value={proAnnualUsd}
                onChange={(e) => setProAnnualUsd(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() =>
                void onSaveBillingSettings({
                  proMonthlyInr: Number(proMonthlyInr),
                  proAnnualInr: Number(proAnnualInr),
                  proMonthlyUsd: Number(proMonthlyUsd),
                  proAnnualUsd: Number(proAnnualUsd),
                  platformCommissionPercent: Number(commissionPct),
                })
              }
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Save Pricing &amp; Commission
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {subTab === "leads" ? (
        <Card>
          <CardContent className="space-y-3 p-4 text-xs">
            <h3 className="text-sm font-bold text-text-main">Institutional Leads</h3>
            {inquiries.length === 0 ? (
              <p className="text-text-secondary">No enterprise inquiries yet.</p>
            ) : (
              inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
                >
                  <div>
                    <strong className="text-text-main">
                      {inq.organizationName} ({inq.seatCount} seats)
                    </strong>
                    <p className="text-text-secondary">
                      {inq.contactName} ({inq.contactEmail}) — {inq.notes}
                    </p>
                  </div>
                  <div className="w-36">
                    <Select
                      label="Lead Status"
                      value={inq.status}
                      onChange={(e) =>
                        onUpdateInquiry(inq.id, e.target.value as InstitutionalInquiryDto["status"])
                      }
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="closed">Closed</option>
                    </Select>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

interface AdminMarketingPanelProps {
  campaigns: MarketingCampaignDto[];
  broadcasts: AdminBroadcastNotificationSummaryDto[];
  busy: boolean;
  onCreateCampaign: (input: {
    name: string;
    channel: MarketingCampaignChannel;
    status: MarketingCampaignStatus;
    headline: string;
    body: string;
    ctaLabel: string;
    ctaLink: string;
    couponCode: string | null;
    targetAudience: "all" | "students" | "teachers";
  }) => Promise<void>;
  onUpdateCampaignStatus: (campaignId: string, status: MarketingCampaignStatus) => void;
  onDeleteCampaign: (campaignId: string) => void;
  onSendBroadcast: (input: {
    target: NotificationBroadcastTarget;
    title: string;
    body: string;
    link: string;
  }) => Promise<void>;
}

export function AdminMarketingPanel({
  campaigns,
  broadcasts,
  busy,
  onCreateCampaign,
  onUpdateCampaignStatus,
  onDeleteCampaign,
  onSendBroadcast,
}: AdminMarketingPanelProps) {
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<MarketingCampaignChannel>("banner");
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Explore Courses");
  const [ctaLink, setCtaLink] = useState("/courses");
  const [couponCode, setCouponCode] = useState("");
  const [audience, setAudience] = useState<"all" | "students" | "teachers">("all");

  const [bTarget, setBTarget] = useState<NotificationBroadcastTarget>("all");
  const [bTitle, setBTitle] = useState("");
  const [bBody, setBBody] = useState("");
  const [bLink, setBLink] = useState("/courses");

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-4 text-xs">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-text-main">Promotional Campaigns</h2>
              <p className="text-text-secondary">
                Launch site banners, homepage promotions, or seasonal campaigns tied to coupons.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Campaign Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Spring Cohort Launch"
            />
            <Select
              label="Channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as MarketingCampaignChannel)}
            >
              <option value="banner">Announcement Banner</option>
              <option value="homepage">Homepage Promo Card</option>
              <option value="email">Email Template</option>
              <option value="in_app">In-App Notice</option>
            </Select>
            <Select
              label="Target Audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value as "all" | "students" | "teachers")}
            >
              <option value="all">All Visitors &amp; Users</option>
              <option value="students">Students</option>
              <option value="teachers">Educators</option>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Save 20% on AI Engineering tracks"
            />
            <Input
              label="Linked Coupon Code (optional)"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="LAUNCH20"
            />
          </div>
          <Textarea
            label="Campaign Body / Copy"
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="CTA Label"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
            />
            <Input label="CTA Link" value={ctaLink} onChange={(e) => setCtaLink(e.target.value)} />
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={
              busy || name.trim().length < 3 || headline.trim().length < 3 || body.trim().length < 5
            }
            onClick={async () => {
              await onCreateCampaign({
                name: name.trim(),
                channel,
                status: "active",
                headline: headline.trim(),
                body: body.trim(),
                ctaLabel: ctaLabel.trim() || "Explore",
                ctaLink: ctaLink.trim() || "/courses",
                couponCode: couponCode.trim() || null,
                targetAudience: audience,
              });
              setName("");
              setHeadline("");
              setBody("");
              setCouponCode("");
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Launch Campaign
          </Button>

          <div className="space-y-2 border-t border-border-subtle pt-3">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-text-main">{c.name}</strong>
                    <Badge tone={c.status === "active" ? "teal" : "neutral"}>{c.status}</Badge>
                    <Badge tone="blue">{c.channel}</Badge>
                    {c.couponCode ? <Badge tone="violet">{c.couponCode}</Badge> : null}
                  </div>
                  <p className="text-text-secondary">
                    {c.headline} • Impressions: {c.impressionsCount} · Clicks: {c.clicksCount}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      onUpdateCampaignStatus(c.id, c.status === "active" ? "paused" : "active")
                    }
                  >
                    {c.status === "active" ? "Pause" : "Activate"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => onDeleteCampaign(c.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-4 text-xs">
          <h3 className="text-sm font-bold text-text-main">
            Real-Time Platform Notification Broadcast
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label="Target Audience"
              value={bTarget}
              onChange={(e) => setBTarget(e.target.value as NotificationBroadcastTarget)}
            >
              <option value="all">All Active Users</option>
              <option value="students">Students Only</option>
              <option value="teachers">Teachers Only</option>
            </Select>
            <Input
              label="Title"
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="Weekend Workshop Open"
            />
            <Input
              label="Destination Link"
              value={bLink}
              onChange={(e) => setBLink(e.target.value)}
              placeholder="/courses"
            />
          </div>
          <Textarea
            label="Message Body"
            rows={2}
            value={bBody}
            onChange={(e) => setBBody(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={busy || bTitle.trim().length < 3 || bBody.trim().length < 5}
            onClick={async () => {
              await onSendBroadcast({
                target: bTarget,
                title: bTitle.trim(),
                body: bBody.trim(),
                link: bLink.trim() || "/dashboard",
              });
              setBTitle("");
              setBBody("");
            }}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send Broadcast
          </Button>

          {broadcasts.length > 0 ? (
            <div className="space-y-1.5 border-t border-border-subtle pt-3">
              {broadcasts.slice(0, 6).map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-lg bg-surface-bg px-3 py-2"
                >
                  <div>
                    <strong className="text-text-main">{b.title}</strong>
                    <span className="ml-2 text-text-secondary">
                      ({b.target} • {b.recipientsCount} recipients)
                    </span>
                  </div>
                  <span className="text-[11px] text-text-secondary">
                    {new Date(b.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
