import { useState } from "react";
import { useForm } from "react-hook-form";
import { CheckCircle2, Clock, Globe2, Mail, Send } from "lucide-react";
import { z } from "zod";
import { DemoNoticeBanner } from "@/components/common/DemoNoticeBanner";
import { PageMeta } from "@/components/common/PageMeta";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BRAND } from "@/constants/brand";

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
  const [submittedValues, setSubmittedValues] = useState<ContactFormValues | null>(null);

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

  const onSubmit = (values: ContactFormValues) => {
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
    setSubmittedValues(parsed.data);
  };

  return (
    <>
      <PageMeta
        title="Contact & Partnerships"
        description="Contact the SkillSphere AI team regarding learner support, teacher onboarding, or institutional cohorts."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Contact SkillSphere AI"
            eyebrowTone="teal"
            title="Start a conversation with our team"
            description="Reach out for learner questions, educator interest, or institutional cohort partnerships."
          />

          <div className="mt-6">
            <DemoNoticeBanner message="M1 Client-Side Preview Only: This form validates your entries locally in the browser using React Hook Form + Zod. Submitting does not send or store messages—live backend delivery launches in a later milestone." />
          </div>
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
                      <h2 className="text-base font-bold text-text-main">Direct Inquiries</h2>
                      <p className="mt-1 text-sm text-text-secondary">{BRAND.supportEmail}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                      <Clock className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-text-main">Target Response Window</h2>
                      <p className="mt-1 text-sm text-text-secondary">
                        Within 1–2 business days for educator and institutional requests.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 text-teal-700">
                      <Globe2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-text-main">Global Coverage</h2>
                      <p className="mt-1 text-sm text-text-secondary">
                        Supporting asynchronous and multi-timezone live instruction worldwide.
                      </p>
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
                    <h2 className="text-xl font-bold text-text-main">
                      Preview Check Passed (Not Sent)
                    </h2>
                    <p className="text-sm leading-relaxed text-text-secondary">
                      Your <strong>{submittedValues.inquiryType}</strong> entry for{" "}
                      <strong>{submittedValues.fullName}</strong> passed client-side validation.{" "}
                      <strong>No message was sent or stored</strong>—backend contact delivery will
                      be enabled in a future milestone. For direct inquiries right now, use{" "}
                      <span className="font-medium text-text-main">{BRAND.supportEmail}</span>.
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSubmittedValues(null);
                        reset();
                      }}
                    >
                      Reset Preview Form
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
                      placeholder="Share your learning goals, teaching topic, or cohort details…"
                      error={errors.message?.message}
                      {...register("message")}
                    />

                    <div className="flex items-center justify-between gap-4 pt-1">
                      <p className="text-xs text-text-secondary">
                        Client-side validation preview only · No data stored in M1
                      </p>
                      <Button type="submit" variant="primary">
                        <Send className="h-4 w-4" aria-hidden="true" />
                        Validate Inquiry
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
