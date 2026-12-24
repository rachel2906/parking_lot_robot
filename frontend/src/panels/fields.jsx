import { CircleHelp } from "lucide-react"

import { TERMS } from "@/algorithms/terms"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export function Term({ id, children }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-0.5 rounded-sm text-left"
        >
          {children}
          <CircleHelp className="size-3 shrink-0 opacity-60" />
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={4}
        collisionPadding={12}
        className="max-w-64 text-[13px] leading-snug font-medium text-pretty"
      >
        {TERMS[id]}
      </TooltipContent>
    </Tooltip>
  )
}

export function Hint({ text, children }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={4}
        collisionPadding={12}
        className="max-w-60 text-[13px] leading-snug font-medium"
      >
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

export function Field({ label, term, value, children }) {
  return (
    <div className="grid min-w-0 gap-1">
      <div className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
        {term ? <Term id={term}>{label}</Term> : <h3>{label}</h3>}
        {value !== undefined && (
          <span className="font-bold tabular-nums">{value}</span>
        )}
      </div>
      {children}
    </div>
  )
}

export function InlineField({ label, children }) {
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
      <h3 className="text-[13px] font-semibold">{label}</h3>
      {children}
    </div>
  )
}

export function RangeField({
  label,
  term,
  value,
  min,
  max,
  step = 1,
  format = (current) => current.toLocaleString("vi-VN"),
  onChange,
}) {
  return (
    <Field label={label} term={term} value={format(value)}>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
        aria-label={label}
        className="py-1.5"
      />
    </Field>
  )
}

export function SelectField({ label, value, options, className, onChange }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        size="sm"
        className={cn(
          "w-full min-w-0 gap-1 px-2 text-[13px] font-semibold [&>span]:truncate",
          className
        )}
        aria-label={label}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function EmptyNote({ children }) {
  return (
    <p className="rounded-md bg-secondary px-3 py-2.5 text-[13px] text-muted-foreground">
      {children}
    </p>
  )
}
