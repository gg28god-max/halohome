"use client";

/** Finish / size chips in the product buy box. */
import { useState } from "react";

export function VariantChips({ variants, onDark = false }: { variants: string[]; onDark?: boolean }) {
  const [picked, setPicked] = useState(0);
  if (variants.length < 2) {
    return (
      <p className={`text-body-sm ${onDark ? "text-stone" : "text-graphite"}`}>
        Finish <span className={`ml-2 ${onDark ? "text-paper" : "text-ink"}`}>{variants[0]}</span>
      </p>
    );
  }
  return (
    <fieldset>
      <legend className={`mb-3 text-body-sm ${onDark ? "text-stone" : "text-graphite"}`}>
        Finish <span className={`ml-2 ${onDark ? "text-paper" : "text-ink"}`}>{variants[picked]}</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {variants.map((v, i) => (
          <button
            key={v}
            type="button"
            aria-pressed={i === picked}
            onClick={() => setPicked(i)}
            className={`h-10 rounded-full border px-4 text-body-sm font-medium transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${
              i === picked ? "border-paper text-paper" : "border-white/20 text-stone hover:border-white/50 hover:text-paper"
            }`}
          >
            {v}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
