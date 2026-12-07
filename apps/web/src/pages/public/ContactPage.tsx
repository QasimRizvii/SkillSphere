import { useState } from "react";
import { useForm } from "react-hook-form";
import { CheckCircle2, Clock, Globe2, Mail, Send } from "lucide-react";
import { z } from "zod";
import { PageMeta } from "@/components/common/PageMeta";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BRAND } from "@/constants/brand";
import { ApiClientError } from "@/services/apiClient";
import { submitContactForm } from "@/services/adminService";
import { usePlatformStore } from "@/store/platformStore";

const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter at least 2 characters for your name."),
  email: z.string().trim().email("Please enter a valid email address."),
  inquiryType: z.enum(["learner", "teacher", "institution", "general"]),
  message: z
    .string()
    .trim()
    .min(15, "Please include at least 15 characters so our team has context."),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactPage() {
  const settings = usePlatformStore((s) => s.settings);
  const cms = usePlatformStore((s) => s.cms);
  const siteName = settings?.siteName || BRAND.name;
  const supportEmail = settings?.supportEmail || BRAND.supportEmail;
  const supportPhone = settings?.supportPhone || "";
  const supportAddress = settings?.supportAddress || "";
  const heading = cms?.contactHeading || "Start a conversation with our team";
  const intro =
    cms?.contactIntro ||
    "Reach out for learner support, teacher onboarding questions, copyright inquiries, or institutional partnerships.";
  const supportHours =
    cms?.supportHours || "Within 1–2 business days for educator, compliance, and campus requests.";
  const [submittedValues, setSubmittedValues] = useState<ContactFormValues | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues>({
    defaultValues: {
      fullName: "",
      email: "",
      inquiryType: "general",
      message: "",
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitError(null);
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof ContactFormValues | undefined;
        if (field) {
          setError(field, { type: "manual", message: issue.message });
        }
      }
      return;
    }
    setIsSubmitting(true);
    try {
      await submitContactForm({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        category: parsed.data.inquiryType,
        message: parsed.data.message,
      });
      setSubmittedValues(parsed.data);
    } catch (err) {
      setSubmitError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to send your message right now. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Contact & Support"
        description="Contact SkillSphere support regarding learner help, educator verification, copyright notices, or institutional partnerships."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow={`Contact ${siteName}`}
            eyebrowTone="teal"
            title={heading}
            description={intro}
          />

          <p className="mt-4 rounded-xl border border-brand-accent/25 bg-brand-accent/10 px-4 py-3 text-xs font-medium text-teal-900 dark:border-teal-800/60 dark:bg-teal-950/35 dark:text-teal-200">
            Support Desk Active: Messages submitted here are saved directly to our support inbox.
            You can also email {supportEmail}, or request institutional seat quotes from Pricing.
          </p>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container>
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <Card>
                <CardContent className="space-y-5">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                      <Mail className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-text-main">Direct Support Desk</h2>
                      <a
                        href={`mailto:${supportEmail}`}
                        className="mt-1 inline-block text-sm font-medium text-brand-primary hover:underline"
                      >
                        {supportEmail}
                      </a>
                      {supportPhone ? (
                        <p className="mt-1 text-xs text-text-secondary">{supportPhone}</p>
                      ) : null}
                      {supportAddress ? (
                        <p className="mt-1 text-xs text-text-secondary">{supportAddress}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                      <Clock className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-text-main">Target Response Window</h2>
                      <p className="mt-1 text-sm text-text-secondary">{supportHours}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 text-teal-700">
                      <Globe2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-text-main">
                        Institutional Onboarding
                      </h2>
                      <p className="mt-1 text-sm text-text-secondary">
                        Looking for bulk cohort seats? Submit your campus inquiry directly to our
                        billing desk on the Pricing page.
                      </p>
                      <LinkButton to="/pricing" variant="outline" size="sm" className="mt-3">
                        Request Institutional Quote
                      </LinkButton>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-7">
              <Card className="p-6 sm:p-8">
                {submittedValues ? (
                  <div role="status" className="space-y-4 py-4">
                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700">
                      <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h2 className="text-xl font-bold text-text-main">Message Received</h2>
                    <p className="text-sm leading-relaxed text-text-secondary">
                      Your <strong>{submittedValues.inquiryType}</strong> inquiry for{" "}
                      <strong>{submittedValues.fullName}</strong> has been saved to our support team
                      queue. Response target: <strong>{supportHours}</strong>, or write directly to{" "}
                      <a
                        href={`mailto:${supportEmail}`}
                        className="font-medium text-brand-primary hover:underline"
                      >
                        {supportEmail}
                      </a>
                      .
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSubmittedValues(null);
                        reset();
                      }}
                    >
                      Send Another Message
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Input
                        label="Full name"
                        placeholder="Amina Rahman"
                        required
                        error={errors.fullName?.message}
                        {...register("fullName")}
                      />
                      <Input
                        label="Email address"
                        type="email"
                        placeholder="amina@example.com"
                        required
                        error={errors.email?.message}
                        {...register("email")}
                      />
                    </div>

                    <Select
                      label="Inquiry category"
                      required
                      error={errors.inquiryType?.message}
                      {...register("inquiryType")}
                    >
                      <option value="general">General Platform Question</option>
                      <option value="learner">Learner Experience</option>
                      <option value="teacher">Teacher / Instructor Interest</option>
                      <option value="institution">Institution / Team Partnership</option>
                    </Select>

                    <Textarea
                      label="How can we help?"
                      rows={5}
                      required
                      hint="Minimum 15 characters so our team can assist you quickly."
                      placeholder="Share your learning goals, teaching topic, or support details…"
                      error={errors.message?.message}
                      {...register("message")}
                    />

                    {submitError ? (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      >
                        {submitError}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                      <p className="text-xs text-text-secondary">Direct email: {supportEmail}</p>
                      <Button type="submit" variant="primary" disabled={isSubmitting}>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        {isSubmitting ? "Sending..." : "Send Inquiry"}
                      </Button>
                    </div>
                  </form>
                )}
              </Card>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
