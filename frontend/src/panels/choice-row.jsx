import { cn } from "@/lib/utils"

export function ChoiceRow({ label, value, choices, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-muted p-1"
    >
      {choices.map((choice) => {
        const isChosen = choice.value === value
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={isChosen}
            disabled={choice.isDisabled}
            onClick={() => onChange(choice.value)}
            className={cn(
              "rounded-sm px-1 py-1.5 text-[13px] leading-tight font-semibold transition-colors disabled:opacity-40",
              isChosen
                ? "bg-taxi text-foreground"
                : "text-muted-foreground hover:bg-background hover:text-foreground"
            )}
          >
            {choice.label}
          </button>
        )
      })}
    </div>
  )
}
