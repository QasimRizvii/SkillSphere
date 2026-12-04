import { useCallback, useEffect, useState } from "react";
import type { CourseCurrency, PaymentRecordDto, TeacherPayoutDto } from "@skillsphere/shared-types";
import { Banknote, RefreshCw, Settings2 } from "lucide-react";
import { SkillSphereSymbol } from "@/components/brand/SkillSphereLogo";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import {
  createAdminPayout,
  getBillingPlans,
  listAdminPayments,
  listAdminPayouts,
  refundAdminPayment,
  updateAdminBillingSettings,
} from "@/services/billingService";

export function AdminBillingPage() {
  const [proMonthlyInr, setProMonthlyInr] = useState("149");
  const [proAnnualInr, setProAnnualInr] = useState("1188");
  const [proMonthlyUsd, setProMonthlyUsd] = useState("5");
  const [proAnnualUsd, setProAnnualUsd] = useState("48");
  const [commissionPercent, setCommissionPercent] = useState("20");

  const [payments, setPayments] = useState<PaymentRecordDto[]>([]);
  const [payouts, setPayouts] = useState<TeacherPayoutDto[]>([]);

  const [payoutTeacherId, setPayoutTeacherId] = useState("");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutCurrency, setPayoutCurrency] = useState<CourseCurrency>("INR");
  const [payoutRef, setPayoutRef] = useState("");
  const [refundReason, setRefundReason] = useState("Customer refund requested");

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [config, paymentList, payoutList] = await Promise.all([
        getBillingPlans(),
        listAdminPayments(),
        listAdminPayouts(),
      ]);
      setProMonthlyInr(String(config.proMonthlyInr));
      setProAnnualInr(String(config.proAnnualInr));
      setProMonthlyUsd(String(config.proMonthlyUsd));
      setProAnnualUsd(String(config.proAnnualUsd));
      setCommissionPercent(String(config.platformCommissionPercent));
      setPayments(paymentList);
      setPayouts(payoutList);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load billing ledger.");
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveSettings = async () => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      await updateAdminBillingSettings({
        proMonthlyInr: Number(proMonthlyInr),
        proAnnualInr: Number(proAnnualInr),
        proMonthlyUsd: Number(proMonthlyUsd),
        proAnnualUsd: Number(proAnnualUsd),
        platformCommissionPercent: Number(commissionPercent),
      });
      setNotice("Platform pricing & commission settings updated.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Settings update failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleRefund = async (paymentId: string) => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      await refundAdminPayment(paymentId, refundReason.trim() || "Moderator refund");
      setNotice("Payment refunded and associated access reversed.");
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Refund failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreatePayout = async () => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      const payout = await createAdminPayout({
        teacherId: payoutTeacherId.trim(),
        amount: Number(payoutAmount),
        currency: payoutCurrency,
        payoutMethodSummary: "Bank / UPI Settlement",
        payoutReference: payoutRef.trim(),
        notes: "Admin payout settlement",
      });
      setPayouts((prev) => [payout, ...prev]);
      setPayoutAmount("");
      setPayoutRef("");
      setNotice("Teacher payout recorded.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not record payout.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title="Admin · Billing & Payouts"
        description="Configure Pro pricing, platform commission rates, issue refunds, and record teacher payouts."
      />
      <Container className="space-y-6">
        <div className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-card px-3 py-1.5">
          <SkillSphereSymbol variant="light" size={22} alt="SkillSphere Admin Billing" />
          <span className="text-xs font-semibold text-text-main">SkillSphere Admin Operations</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            eyebrow="Financial Operations"
            title="Admin Billing, Refunds & Payouts"
            description="Authoritative commercial settings, auditable transaction ledger, and educator settlements."
          />
          <Button variant="outline" size="sm" onClick={() => void loadAll()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {notice ? (
          <div
            role="status"
            className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
          >
            {notice}
          </div>
        ) : null}
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-text-main">
                  Plan Pricing &amp; Commission
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Pro Monthly (INR)"
                  type="number"
                  value={proMonthlyInr}
                  onChange={(e) => setProMonthlyInr(e.target.value)}
                />
                <Input
                  label="Pro Annual (INR)"
                  type="number"
                  value={proAnnualInr}
                  onChange={(e) => setProAnnualInr(e.target.value)}
                />
                <Input
                  label="Pro Monthly (USD)"
                  type="number"
                  value={proMonthlyUsd}
                  onChange={(e) => setProMonthlyUsd(e.target.value)}
                />
                <Input
                  label="Pro Annual (USD)"
                  type="number"
                  value={proAnnualUsd}
                  onChange={(e) => setProAnnualUsd(e.target.value)}
                />
              </div>
              <Input
                label="Platform Commission (%)"
                type="number"
                value={commissionPercent}
                onChange={(e) => setCommissionPercent(e.target.value)}
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isBusy}
                onClick={() => void handleSaveSettings()}
              >
                Save Pricing Settings
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Banknote className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <h2 className="text-base font-bold text-text-main">Record Teacher Payout</h2>
              </div>
              <Input
                label="Teacher User ID"
                placeholder="Teacher ID from earnings/users"
                value={payoutTeacherId}
                onChange={(e) => setPayoutTeacherId(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Amount"
                  type="number"
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                />
                <Select
                  label="Currency"
                  value={payoutCurrency}
                  onChange={(e) => setPayoutCurrency(e.target.value as CourseCurrency)}
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                </Select>
              </div>
              <Input
                label="Settlement Reference (UTR / TX ID)"
                placeholder="UTR-2026-0001"
                value={payoutRef}
                onChange={(e) => setPayoutRef(e.target.value)}
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isBusy}
                onClick={() => void handleCreatePayout()}
              >
                Record Paid Settlement
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-text-main">Transaction Ledger</h2>
              <div className="w-72">
                <Input
                  label="Default Refund Reason"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                />
              </div>
            </div>
            {payments.length === 0 ? (
              <p className="text-sm text-text-secondary">No transactions recorded yet.</p>
            ) : (
              <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="text-text-main">{p.invoiceNumber}</strong>
                        <Badge tone={p.status === "paid" ? "teal" : "neutral"}>{p.status}</Badge>
                      </div>
                      <p className="mt-1 text-text-secondary">
                        {p.itemType} • {p.currency} {p.grossAmount} (Fee: {p.platformFeeAmount},
                        Teacher Net: {p.teacherNetAmount})
                      </p>
                    </div>
                    {p.status === "paid" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleRefund(p.id)}
                      >
                        Issue Refund
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {payouts.length > 0 ? (
          <Card>
            <CardContent className="space-y-3">
              <h2 className="text-base font-bold text-text-main">Recent Teacher Payouts</h2>
              <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
                {payouts.map((po) => (
                  <div
                    key={po.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"
                  >
                    <div>
                      <strong className="text-text-main">{po.teacherName ?? po.teacherId}</strong>
                      <p className="text-text-secondary">
                        Ref: {po.payoutReference} • {new Date(po.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge tone="teal">
                      {po.currency} {po.amount}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}
      </Container>
    </div>
  );
}
