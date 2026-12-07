import { useEffect } from "react";
import { BRAND } from "@/constants/brand";
import { usePlatformStore } from "@/store/platformStore";

interface PageMetaProps {
  title: string;
  description: string;
}

function setMetaTag(
  selector: string,
  attribute: "name" | "property",
  key: string,
  content: string,
) {
  let element = document.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

export function PageMeta({ title, description }: PageMetaProps) {
  const settings = usePlatformStore((s) => s.settings);
  const cms = usePlatformStore((s) => s.cms);

  useEffect(() => {
    const siteName = settings?.siteName?.trim() || BRAND.name;
    const isHome = title.toLowerCase() === "home" || title === siteName;
    const fullTitle =
      isHome && cms?.seoTitle?.trim() ? cms.seoTitle.trim() : `${title} | ${siteName}`;
    const effectiveDesc =
      isHome && cms?.seoDescription?.trim() ? cms.seoDescription.trim() : description;

    document.title = fullTitle;
    setMetaTag('meta[name="description"]', "name", "description", effectiveDesc);
    setMetaTag('meta[property="og:title"]', "property", "og:title", fullTitle);
    setMetaTag('meta[property="og:description"]', "property", "og:description", effectiveDesc);
    if (cms?.seoOgImageUrl) {
      setMetaTag('meta[property="og:image"]', "property", "og:image", cms.seoOgImageUrl);
    }
    if (settings?.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = settings.faviconUrl;
    }
  }, [
    title,
    description,
    settings?.siteName,
    settings?.faviconUrl,
    cms?.seoTitle,
    cms?.seoDescription,
    cms?.seoOgImageUrl,
  ]);

  return null;
}
