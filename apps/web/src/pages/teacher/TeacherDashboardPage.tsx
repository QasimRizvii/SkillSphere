import { useEffect, useState } from "react";
import type { TeacherProfileDto } from "@skillsphere/shared-types";
import { Award, BookOpen, CalendarClock, CheckCircle2, FileText, Sparkles } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { getMyTeacherProfile } from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";

export function TeacherDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const [profile, setProfile] = useState<TeacherProfileDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getMyTeacherProfile()
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load your educator profile.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!user) return null;

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title="Teacher Dashboard"
        description="Your verified SkillSphere AI educator workspace and dual-capability overview."
      />
      <Container>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            eyebrow="Educator Studio"
            title={`Welcome, ${profile?.displayName ?? user.fullName}`}
            description="Your verified educator capability is active while preserving your full learner workspace."
          />
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton to="/teach/apply" variant="outline" size="sm">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              View Application
            </LinkButton>
            <LinkButton to="/dashboard" variant="outline" size="sm">
              Switch to Learner Dashboard
            </LinkButton>
          </div>
        </div>

        <Card className="mt-6">
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-text-secondary">Loading verified educator profile...</p>
            ) : error ? (
              <p className="text-sm text-red-600">{error}</p>
            ) : profile ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                      <Award className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-text-main">{profile.displayName}</h2>
                      <p className="text-sm text-text-secondary">{profile.headline}</p>
                    </div>
                  </div>
                  <Badge tone="teal">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified Educator
                  </Badge>
                </div>

                <p className="text-sm leading-relaxed text-text-secondary">{profile.bio}</p>

                <div className="flex flex-wrap gap-2">
                  {profile.expertiseAreas.map((area) => (
                    <Badge key={area} tone="violet">
                      {area}
                    </Badge>
                  ))}
                  {profile.languages.map((lang) => (
                    <Badge key={lang} tone="blue">
                      {lang}
                    </Badge>
                  ))}
                </div>

                {profile.qualificationsSummary ? (
                  <p className="text-xs text-text-secondary">
                    <span className="font-semibold text-text-main">Qualifications:</span>{" "}
                    {profile.qualificationsSummary}
                  </p>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <Card>
            <CardContent>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-text-main">Course Authoring Studio</h3>
              <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                Create structured modules, recorded lessons, and assessments once the course
                marketplace milestone opens.
              </p>
              <div className="mt-3">
                <Badge tone="neutral">Coming in M4</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                <CalendarClock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-text-main">Live Cohorts & Sessions</h3>
              <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                Schedule interactive office hours and live mentoring cohorts for enrolled learners.
              </p>
              <div className="mt-3">
                <Badge tone="neutral">Scheduled Milestone</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-text-main">Dual Account Active</h3>
              <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                Learner capability remains enabled ({user.capabilities.learner ? "Active" : "Off"})
                alongside Teacher capability ({user.capabilities.teacher ? "Active" : "Off"}).
              </p>
              <div className="mt-3">
                <Badge tone="teal">Learner + Teacher</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </Container>
    </div>
  );
}
