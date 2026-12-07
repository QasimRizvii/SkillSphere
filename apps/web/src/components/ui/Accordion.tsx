import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/utils/cn";

export interface AccordionEntry {
  id: string;
  title: string;
  content: string;
  meta?: string;
}

interface AccordionProps {
  items: AccordionEntry[];
  defaultOpenId?: string;
}

export function Accordion({ items, defaultOpenId }: AccordionProps) {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId ?? items[0]?.id ?? null);

  useEffect(() => {
    if (openId && !items.some((i) => i.id === openId)) {
      setOpenId(items[0]?.id ?? null);
    }
  }, [items, openId]);

  return (
    <div className="divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-surface-card shadow-xs">
      {items.map((item) => {
        const isOpen = openId === item.id;
        const panelId = `accordion-panel-${item.id}`;
        const buttonId = `accordion-trigger-${item.id}`;

        return (
          <div key={item.id}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition hover:bg-surface-bg/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <div>
                  {item.meta ? (
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-primary">
                      {item.meta}
                    </span>
                  ) : null}
                  <span className="text-base font-semibold text-text-main">{item.title}</span>
                </div>
                <ChevronDown
                  className={cn(
                    "h-5 w-5 shrink-0 text-text-secondary transition-transform duration-200",
                    isOpen && "rotate-180 text-brand-primary",
                  )}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className="px-6 pb-5 text-sm leading-relaxed text-text-secondary"
            >
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}
