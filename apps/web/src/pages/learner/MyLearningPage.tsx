import { PageMeta } from "@/components/common/PageMeta";
import { StudentLearningWorkspace } from "@/components/learning/StudentLearningWorkspace";
import { LinkButton } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useAuthStore } from "@/store/authStore";

export function MyLearningPage() {
  const user = useAuthStore((state) => state.user);
  if (!user) return null;

  return (
    <>
      <PageMeta
        title="My Learning"
        description="Track your enrolled SkillSphere courses, resume recent lessons, check quiz scores, and download verified certificates."
      />

      <section className="border-b border-border-subtle bg-surface-card py-12">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Student Learning Workspace"
            eyebrowTone="violet"
            title="My Learning"
            description="Pick up where you stopped, review recent quiz results, track live classes, and access your earned certificates."
            action={
              <div className="flex flex-wrap gap-2">
                <LinkButton to="/courses" variant="outline" size="sm">
                  Explore Courses
                </LinkButton>
                <LinkButton to="/ai-hub" variant="outline" size="sm">
                  AI Tutor
                </LinkButton>
                <LinkButton to="/dashboard" variant="ghost" size="sm">
                  Account Overview
                </LinkButton>
              </div>
            }
          />
        </Container>
      </section>

      <section className="py-10 sm:py-12">
        <Container>
          <StudentLearningWorkspace />
        </Container>
      </section>
    </>
  );
}
