import {
  Bot,
  ChartColumn,
  CircleParking,
  History,
  ListChecks,
  Navigation,
  Shuffle,
  TriangleAlert,
} from "lucide-react"

import { MAIN_FUNCTIONS } from "@/algorithms/catalog"
import { Hint } from "@/panels/fields"
import { cn } from "@/lib/utils"

const ICONS = {
  scan: CircleParking,
  guide: Navigation,
  arrange: Shuffle,
  allocate: ListChecks,
  adapt: TriangleAlert,
}

export function TopBar({ view, onChange, onCompare, onHistory }) {
  const isManaging = view === "robots"
  return (
    <header className="relative z-10 grid grid-cols-[auto_1fr_auto] items-stretch bg-asphalt-deep text-white max-lg:grid-cols-[auto_1fr]">
      <div className="flex items-center gap-2.5 px-3 py-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-md border-2 border-white bg-sign pt-0.5 text-2xl leading-none font-extrabold">
          P
        </span>
        <h1 className="w-19 text-[15px] leading-tight font-bold">
          Robot bãi đỗ xe
        </h1>
      </div>
      <nav
        aria-label="Chức năng"
        className="grid grid-cols-5 max-lg:order-last max-lg:col-span-2 max-lg:border-t-2 max-lg:border-dashed max-lg:border-white/35"
      >
        {MAIN_FUNCTIONS.map(({ id, title, name, group }) => {
          const key = id
          const Icon = ICONS[key]
          const isActive = view === key
          return (
            <button
              key={id}
              type="button"
              title={name}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onChange(key)}
              className={cn(
                "flex min-w-0 items-center justify-center gap-2 px-1.5 py-2 text-left transition-colors focus-visible:outline-offset-[-4px] focus-visible:outline-taxi max-lg:flex-col max-lg:gap-1 max-lg:text-center lg:border-l-2 lg:border-dashed lg:border-white/35",
                isActive
                  ? "bg-taxi text-foreground focus-visible:outline-sign"
                  : "hover:bg-white/10"
              )}
            >
              <Icon className="size-6 shrink-0 max-[1339px]:size-5 lg:max-[1199px]:hidden" />
              <span className="min-w-0">
                <span className="block text-[15px] leading-tight font-bold max-[1339px]:text-sm max-lg:text-xs lg:whitespace-nowrap lg:max-[1199px]:text-center lg:max-[1199px]:text-[13px]">
                  {title}
                </span>
                <span
                  className={cn(
                    "block truncate text-xs leading-tight max-[1339px]:hidden",
                    isActive ? "text-foreground/75" : "text-white/75"
                  )}
                >
                  {group}
                </span>
              </span>
            </button>
          )
        })}
      </nav>
      <div className="flex items-center justify-end gap-2 px-3 py-2 lg:border-l-2 lg:border-dashed lg:border-white/35">
        <button
          type="button"
          aria-current={isManaging ? "page" : undefined}
          onClick={() => onChange("robots")}
          className={cn(
            "flex h-10 items-center gap-2 rounded-md px-3 text-[15px] font-bold whitespace-nowrap transition-colors",
            isManaging
              ? "bg-taxi text-foreground"
              : "bg-white text-foreground hover:bg-taxi-wash"
          )}
        >
          <Bot className="size-5" />
          Robot Manager
        </button>
        <Hint text="So sánh nhiều thuật toán trên cùng bản đồ">
          <button
            type="button"
            aria-label="So sánh thuật toán"
            onClick={onCompare}
            className="grid size-10 place-items-center rounded-md bg-white/12 transition-colors hover:bg-white/25"
          >
            <ChartColumn className="size-5" />
          </button>
        </Hint>
        <Hint text="Lịch sử các lần mô phỏng">
          <button
            type="button"
            aria-label="Lịch sử mô phỏng"
            onClick={onHistory}
            className="grid size-10 place-items-center rounded-md bg-white/12 transition-colors hover:bg-white/25"
          >
            <History className="size-5" />
          </button>
        </Hint>
      </div>
    </header>
  )
}
