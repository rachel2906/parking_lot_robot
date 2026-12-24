import { nodeId } from "@/lot/layout"

import { EMPTY_FRAME } from "@/simulation/frame"
import {
  nearestTurn,
  parkedAngle,
  posesAlong,
  queuePose,
} from "@/simulation/motion"

import { scheduleTrips } from "@/simulation/traffic"

const FLEET_DRIVE_MS = 230

function toPose(visitor, pose, phase) {
  return {
    id: visitor.id,
    robotId: visitor.robotId,
    look: visitor.look,
    accent: visitor.accent,
    phase,
    ...pose,
  }
}

export function queuedCars({ lot, visitors, gateByVehicle }) {
  const queueLengths = new Map()
  return visitors.map((visitor) => {
    const gate = gateByVehicle[visitor.id]
    const position = queueLengths.get(gate) ?? 0
    queueLengths.set(gate, position + 1)
    return toPose(visitor, queuePose(lot, gate, position), "waiting")
  })
}

export function markAssignment(visitors, assignment) {
  return visitors.flatMap(({ id, accent }) =>
    assignment[id]
      ? [
          {
            slotId: assignment[id],
            tone: "assigned",
            label: id,
            accent,
          },
        ]
      : []
  )
}

export function buildFleetDrive(context, assignment, shared) {
  const { lot, visitors, gateByVehicle, graph } = context
  const routes = scheduleTrips(
    lot,
    graph,
    visitors.map(({ id }) => ({
      vehicleId: id,
      gate: gateByVehicle[id],
      goal: nodeId(lot.findSlot(assignment[id]).mouth),
    }))
  )
  const plans = routes.map((route, index) => {
    const visitor = visitors[index]
    const poses = posesAlong(lot, route.nodes)
    const last = poses[poses.length - 1]
    last.angle = nearestTurn(
      last.angle,
      parkedAngle(lot.findSlot(assignment[visitor.id]))
    )
    return { visitor, route, poses, gate: gateByVehicle[visitor.id] }
  })
  const lastTick = Math.max(
    ...plans.map(({ route }) => route.departure + route.nodes.length - 1)
  )
  const marks = markAssignment(visitors, assignment)

  return Array.from({ length: lastTick + 1 }, (_, tick) => {
    const cars = plans.map(({ visitor, route, poses, gate }) => {
      const progress = tick - route.departure
      if (progress < 0) {
        const ahead = plans.filter(
          (other) =>
            other.gate === gate &&
            other.route.departure < route.departure &&
            other.route.departure > tick
        ).length
        return toPose(visitor, queuePose(lot, gate, ahead), "waiting")
      }
      const index = Math.min(progress, poses.length - 1)
      return toPose(
        visitor,
        poses[index],
        index === poses.length - 1 ? "parked" : "driving"
      )
    })
    const parkedCount = cars.filter(({ phase }) => phase === "parked").length
    return {
      ...EMPTY_FRAME,
      ...shared,
      durationMs: FLEET_DRIVE_MS,
      narration:
        parkedCount === cars.length
          ? `Cả ${cars.length} xe đã vào đúng ô`
          : `Các robot đang dẫn xe vào ô, đã đỗ ${parkedCount}/${cars.length} xe`,
      cars,
      marks: marks.filter(
        ({ label }) => cars.find(({ id }) => id === label)?.phase !== "parked"
      ),
      routes: plans.flatMap(({ visitor, route }) => {
        const progress = tick - route.departure
        return progress >= 0 && progress < route.nodes.length - 1
          ? [
              {
                id: visitor.robotId,
                accent: visitor.accent,
                nodes: route.nodes.slice(progress),
              },
            ]
          : []
      }),
    }
  })
}
