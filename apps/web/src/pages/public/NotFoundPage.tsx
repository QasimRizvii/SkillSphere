import { ArrowLeft, Compass, Search } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { LinkButton } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export function NotFoundPage() {
  return (
    <>
      <PageMeta
        title="Page Not Found"
        description="The requested SkillSphere AI page could not be found."
      />
      <Container className="flex min-h-[65vh] max-w-lg flex-col items-center justify-center py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-brand-primary">
          404 · Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-text-main sm:text-3xl">
          This route does not exist yet
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
          The page you requested could not be found. Return home or browse our public course
          discovery catalog.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <LinkButton to="/" variant="primary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </LinkButton>
          <LinkButton to="/courses" variant="outline">
            <Search className="h-4 w-4" aria-hidden="true" />
            Explore Courses
          </LinkButton>
        </div>
      </Container>
    </>
  );
}
