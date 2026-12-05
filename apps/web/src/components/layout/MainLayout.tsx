import { useEffect, type ReactNode } from "react";
import { ScrollToTop } from "@/components/common/ScrollToTop";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { usePlatformStore } from "@/store/platformStore";

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const settings = usePlatformStore((s) => s.settings);
  const cms = usePlatformStore((s) => s.cms);
  const loadPlatformConfig = usePlatformStore((s) => s.loadPlatformConfig);

  useEffect(() => {
    void loadPlatformConfig();
  }, [loadPlatformConfig]);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-surface-bg text-text-main">
      <ScrollToTop />
      {settings?.maintenanceMode ? (
        <div
          role="status"
          className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-900"
        >
          {settings.maintenanceMessage ||
            "Scheduled platform maintenance is active. Some learner actions may be temporarily paused."}
        </div>
      ) : cms?.noticeBannerEnabled && cms.noticeBannerText ? (
        <div
          role="status"
          className="border-b border-brand-primary/20 bg-brand-primary/10 px-4 py-2 text-center text-xs font-medium text-brand-primary"
        >
          {cms.noticeBannerText}
        </div>
      ) : null}
      <Navbar />
      <main id="main-content" className="min-w-0 flex-1" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </div>
  );
}
