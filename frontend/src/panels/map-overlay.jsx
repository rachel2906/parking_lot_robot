import { CircleAlert, Crosshair, TriangleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const LEGEND = [
  { label: "Ô trống", swatch: "bg-slot-free/60 ring-1 ring-white" },
  { label: "Có xe", swatch: "bg-[#f0455a]" },
  { label: "Vật cản", swatch: "bg-[#ff7a1f]" },
  { label: "Đường đi", swatch: "bg-[#2fd3ff]" },
]
const SEARCH_LEGEND = [{ label: "Đã mở rộng", swatch: "bg-explored" }]
const FRONTIER_LEGEND = [{ label: "Hàng chờ", swatch: "bg-frontier" }]
const OLD_ROUTE_LEGEND = [
  {
    label: "Đường cũ",
    swatch:
      "bg-[radial-gradient(circle,#ff8b97_2px,transparent_2.5px)] bg-[length:6px_6px]",
  },
]

export function MapLegend({ hasSearch, hasFrontier, hasOldRoute }) {
  const items = [
    ...LEGEND,
    ...(hasSearch ? SEARCH_LEGEND : []),
    ...(hasFrontier ? FRONTIER_LEGEND : []),
    ...(hasOldRoute ? OLD_ROUTE_LEGEND : []),
  ]
  return (
    <ul className="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto flex w-max max-w-full flex-wrap justify-center gap-x-3 gap-y-0.5 rounded-md bg-asphalt-deep/90 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white max-sm:hidden">
      {items.map(({ label, swatch }) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={cn("h-2.5 w-4 rounded-xs", swatch)} />
          {label}
        </li>
      ))}
    </ul>
  )
}

export function AlertBanner({ alert }) {
  if (!alert) return null
  const isDanger = alert.tone === "danger"
  const isGood = alert.tone === "success"
  const Icon = isGood ? CircleAlert : TriangleAlert
  return (
    <div
      role="status"
      className={cn(
        "pointer-events-none absolute top-1 left-1/2 z-10 flex w-max max-w-[min(34rem,calc(100%-1rem))] -translate-x-1/2 items-start gap-2 rounded-md px-3 py-2 text-sm leading-snug",
        isDanger
          ? "bg-stop text-white"
          : isGood
            ? "bg-go text-white"
            : "bg-frontier text-foreground"
      )}
    >
      <Icon className="mt-0.5 size-4.5 shrink-0" />
      <p>
        <strong className="font-bold">{alert.title}.</strong> {alert.detail}
      </p>
    </div>
  )
}

export function PickerBanner({ picker, onCancel }) {
  return (
    <div className="absolute top-1 left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-3 rounded-md bg-taxi py-1.5 pr-1.5 pl-3 text-sm font-bold">
      <Crosshair className="size-4.5" />
      {picker.label}
      <Button variant="outline" size="xs" onClick={onCancel}>
        Hủy
      </Button>
    </div>
  )
}
