import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { SupportedUiLanguage } from "@skillsphere/shared-types";
import { useAuthStore } from "@/store/authStore";
import { LANGUAGE_META, UI_TRANSLATIONS } from "./translations";

const STORAGE_KEY = "skillsphere.language";

function normalizeLanguage(code: string | undefined | null): SupportedUiLanguage {
  if (code === "hi" || code === "es") return code;
  return "en";
}

interface I18nContextValue {
  language: SupportedUiLanguage;
  setLanguage: (lang: SupportedUiLanguage) => void;
  t: (key: string, fallback?: string) => string;
  coverageInfo: (typeof LANGUAGE_META)[SupportedUiLanguage];
}

const defaultValue: I18nContextValue = {
  language: "en",
  setLanguage: () => {},
  t: (key: string, fallback?: string) => UI_TRANSLATIONS.en[key] ?? fallback ?? key,
  coverageInfo: LANGUAGE_META.en,
};

const I18nContext = createContext<I18nContextValue>(defaultValue);

export function I18nProvider({ children }: { children: ReactNode }) {
  const userLanguage = useAuthStore((s) => s.user?.preferredLanguage);

  const [language, setLanguageState] = useState<SupportedUiLanguage>(() => {
    if (typeof window !== "undefined") {
      return normalizeLanguage(window.localStorage.getItem(STORAGE_KEY));
    }
    return "en";
  });

  useEffect(() => {
    if (userLanguage) {
      const normalized = normalizeLanguage(userLanguage);
      setLanguageState(normalized);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, normalized);
      }
    }
  }, [userLanguage]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((next: SupportedUiLanguage) => {
    const normalized = normalizeLanguage(next);
    setLanguageState(normalized);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    }
  }, []);

  const t = useCallback(
    (key: string, fallback?: string) => {
      return UI_TRANSLATIONS[language][key] ?? UI_TRANSLATIONS.en[key] ?? fallback ?? key;
    },
    [language],
  );

  return (
    <I18nContext.Provider
      value={{
        language,
        setLanguage,
        t,
        coverageInfo: LANGUAGE_META[language],
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
