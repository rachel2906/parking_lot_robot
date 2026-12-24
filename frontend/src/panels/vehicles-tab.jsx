import { ChevronDown, Plus, Trash2 } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { describeNeeds } from "@/lot/vehicle-rules"
import { createVehicle, MAX_VEHICLES } from "@/lot/vehicles"
import { VehicleFields } from "@/panels/vehicle-fields"
import { CarArt } from "@/scene/car-art"
import { lookOf } from "@/simulation/fleet"

export function VehiclesTab({ setup, edit }) {
  const [openId, setOpenId] = useState(null)
  const { vehicles } = setup
  const changeVehicles = (update) =>
    edit((current) => ({ ...current, vehicles: update(current.vehicles) }))

  return (
    <div className="grid grid-cols-1 gap-2">
      <h2 className="text-[15px] font-bold">Xe cần xếp chỗ</h2>
      <ul className="grid grid-cols-1 gap-1">
        {vehicles.map((vehicle) => {
          const isOpen = vehicle.id === openId
          return (
            <li key={vehicle.id} className="rounded-md bg-secondary">
              <div className="grid grid-cols-[1fr_auto] items-center">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : vehicle.id)}
                  className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] leading-tight hover:bg-taxi-wash"
                >
                  <svg viewBox="-34 -17 68 34" aria-hidden>
                    <CarArt look={lookOf(vehicle)} />
                  </svg>
                  <span>
                    <strong className="font-bold">{vehicle.id}</strong>{" "}
                    {describeNeeds(vehicle)}
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-4 transition-transform",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Bỏ xe ${vehicle.id}`}
                  onClick={() =>
                    changeVehicles((items) =>
                      items.filter(({ id }) => id !== vehicle.id)
                    )
                  }
                >
                  <Trash2 />
                </Button>
              </div>
              {isOpen && (
                <div className="px-2 pt-1 pb-2">
                  <VehicleFields
                    vehicle={vehicle}
                    gates={setup.map.gates}
                    onChange={(change) =>
                      changeVehicles((items) =>
                        items.map((item) =>
                          item.id === vehicle.id ? { ...item, ...change } : item
                        )
                      )
                    }
                  />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <Button
        variant="outline"
        size="sm"
        disabled={vehicles.length >= MAX_VEHICLES}
        onClick={() =>
          changeVehicles((items) => {
            let number = 1
            while (items.some(({ id }) => id === `V${number}`)) number += 1
            return [...items, createVehicle(`V${number}`)]
          })
        }
      >
        <Plus />
        Thêm xe
      </Button>
    </div>
  )
}
