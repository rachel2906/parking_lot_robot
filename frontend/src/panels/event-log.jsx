import { cn } from "@/lib/utils"

const TONE_BAR = {
  info: "bg-input",
  success: "bg-go",
  warning: "bg-frontier",
  danger: "bg-stop",
}

export function EventLog({ events, unit, limit = 60 }) {
  const recent = events.slice(-limit).reverse()
  if (recent.length === 0) return null
  return (
    <section className="grid grid-cols-1 gap-1.5">
      <h3 className="text-[13px] font-semibold">Diễn biến</h3>
      <ol className="grid grid-cols-1 gap-1">
        {recent.map((event) => (
          <li
            key={event.id}
            className="grid grid-cols-[4px_1fr] gap-2 rounded-sm text-[13px] leading-snug"
          >
            <span className={cn("rounded-full", TONE_BAR[event.tone])} />
            <span>
              <span className="flex items-baseline justify-between gap-2 font-semibold">
                {event.title}
                <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                  {unit} {event.at}
                </span>
              </span>
              <span className="text-muted-foreground">{event.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
