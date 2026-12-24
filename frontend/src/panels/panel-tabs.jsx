import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export function PanelTabs({ label, value, tabs, header, onChange }) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => onChange(next)}
      className="relative z-10 min-h-0 gap-0 overflow-hidden rounded-lg bg-background"
    >
      {header}
      <TabsList
        aria-label={label}
        className="h-10 w-full shrink-0 rounded-none bg-secondary p-1"
      >
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            className="text-[13px] font-semibold text-muted-foreground data-[state=active]:font-bold data-[state=active]:text-foreground"
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((tab) => (
        <TabsContent
          key={tab.value}
          value={tab.value}
          className="min-h-0 overflow-y-auto p-2.5"
        >
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  )
}
