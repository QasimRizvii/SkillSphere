import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { CertificateVerificationDto } from "@skillsphere/shared-types";
import { Award, CheckCircle2, Download, Printer, Search, ShieldAlert } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import { downloadCertificatePdf, verifyCertificate } from "@/services/learningService";

export function CertificateVerificationPage() {
  const { certificateNumber } = useParams<{ certificateNumber: string }>();
  const navigate = useNavigate();

  const [lookupCode, setLookupCode] = useState(certificateNumber ?? "");
  const [certificate, setCertificate] = useState<CertificateVerificationDto | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(certificateNumber));
  const [error, setError] = useState<string | null>(null);

  const loadCertificate = useCallback(async (code: string) => {
    setIsLoading(true);
    setError(null);
    setCertificate(null);
    try {
      const data = await verifyCertificate(code);
      setCertificate(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Certificate could not be verified. Check the certificate code.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (certificateNumber) {
      setLookupCode(certificateNumber);
      void loadCertificate(certificateNumber);
    }
  }, [certificateNumber, loadCertificate]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupCode.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/certificates/${cleaned}`);
  };

  return (
    <div className="bg-surface-bg py-12 sm:py-16">
      <PageMeta
        title="Verify Certificate"
        description="Publicly verify an official SkillSphere course completion certificate."
      />
      <Container className="max-w-3xl space-y-8">
        <SectionHeading
          as="h1"
          eyebrow="Credential Verification"
          title="SkillSphere Certificate Registry"
          description="Verify certificate authenticity using its unique SkillSphere credential code."
        />

        <form
          onSubmit={handleLookup}
          className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-card p-4 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <Input
              label="Certificate Number"
              placeholder="e.g., SS-2026-AB12CD34"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            <Search className="h-4 w-4" aria-hidden="true" />
            Verify
          </Button>
        </form>

        {isLoading ? (
          <Card>
            <CardContent>
              <p className="text-sm text-text-secondary">Verifying credential...</p>
            </CardContent>
          </Card>
        ) : error ? (
          <Card>
            <CardContent className="flex items-center gap-3 text-red-700">
              <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="text-sm font-medium">{error}</p>
            </CardContent>
          </Card>
        ) : certificate ? (
          <Card className="border-2 border-brand-primary/30 bg-surface-card">
            <CardContent className="space-y-6 p-8 text-center">
              <div className="flex justify-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-primary/10 text-brand-primary">
                  <Award className="h-8 w-8" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-2">
                <Badge tone={certificate.isValid ? "teal" : "amber"}>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {certificate.isValid ? "Verified Credential" : "Revoked Credential"}
                </Badge>
                {!certificate.isValid && certificate.revocationReason ? (
                  <p className="mx-auto max-w-md rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                    Revocation reason: {certificate.revocationReason}
                  </p>
                ) : null}
                <p className="text-xs font-semibold uppercase tracking-widest text-text-secondary">
                  Certificate of Completion
                </p>
                <h2 className="text-2xl font-extrabold text-text-main sm:text-3xl">
                  {certificate.learnerNameSnapshot}
                </h2>
                <p className="text-sm text-text-secondary">has successfully completed</p>
                <p className="text-xl font-bold text-brand-primary">
                  {certificate.courseTitleSnapshot}
                </p>
              </div>

              <div className="grid gap-3 border-t border-border-subtle pt-5 text-xs text-text-secondary sm:grid-cols-3">
                <div>
                  <p className="font-semibold text-text-main">Instructor</p>
                  <p className="mt-0.5">{certificate.instructorNameSnapshot}</p>
                </div>
                <div>
                  <p className="font-semibold text-text-main">Issued Date</p>
                  <p className="mt-0.5">{new Date(certificate.issuedAt).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="font-semibold text-text-main">Certificate ID</p>
                  <p className="mt-0.5 font-mono font-semibold text-text-main">
                    {certificate.certificateNumber}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-2 print:hidden">
                {certificate.isValid ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => void downloadCertificatePdf(certificate.certificateNumber)}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download PDF
                  </Button>
                ) : null}
                <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print Certificate
                </Button>
                <LinkButton to="/courses" variant="ghost" size="sm">
                  Explore Courses
                </LinkButton>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </Container>
    </div>
  );
}
