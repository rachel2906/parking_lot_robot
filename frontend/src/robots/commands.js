import {
  cellOf,
  describePosition,
  isSameCell,
  lotOf,
  nodeId,
} from "@/lot/layout"
import { MAX_ROBOTS } from "@/lot/map-editing"

import {
  applyIncident,
  closeGate,
  openGate,
  repairRobot,
} from "@/robots/incidents"
import {
  changeRobot,
  changeTask,
  changeVehicle,
  findTask,
  heldNodes,
  report,
  toFleetRobot,
  withTask,
} from "@/robots/state"
import { releaseRobot, sendOut } from "@/robots/tasks"

function done(state) {
  return {
    state: { ...state, isSettled: false, quietTicks: 0 },
    refusal: null,
  }
}

function refuse(refusal) {
  return { state: null, refusal }
}

function touch(state) {
  return { ...state, worldVersion: state.worldVersion + 1 }
}

export function robotOn(state, cell) {
  const node = nodeId(cell)
  return state.robots.find((robot) => heldNodes(robot).includes(node)) ?? null
}

export function addFleetRobot(state, cell) {
  if (state.robots.length >= MAX_ROBOTS) {
    return refuse(`Tối đa ${MAX_ROBOTS} robot.`)
  }
  if (!lotOf(state.map).isDrivable(cell)) {
    return refuse("Robot chỉ đứng được trên đường đi.")
  }
  if (state.obstacles.some((item) => isSameCell(item.cell, cell))) {
    return refuse("Ô này đang có vật cản.")
  }
  const other = robotOn(state, cell)
  if (other) {
    return refuse(`${other.id} đang ở ${describePosition(cell)}.`)
  }
  const used = state.robots.map(({ id }) => id)
  let number = 1
  while (used.includes(`R${number}`)) number += 1
  const id = `R${number}`
  return done(
    report(
      {
        ...state,
        robots: [...state.robots, toFleetRobot({ id, cell, priority: 1 })],
      },
      "info",
      `Thêm ${id}`,
      `Đứng chờ ở ${describePosition(cell)}.`
    )
  )
}

export function removeFleetRobot(state, robotId) {
  const robot = state.robots.find(({ id }) => id === robotId)
  if (!robot) return refuse(`Không có ${robotId}.`)
  if (robot.vehicleId) {
    return refuse(
      `${robotId} đang dẫn ${robot.vehicleId}. Hủy nhiệm vụ hoặc chờ xe đỗ xong rồi xóa.`
    )
  }
  let next = touch(state)
  const task = findTask(state, robot.taskId)
  if (task) {
    next = changeTask(next, task.id, {
      status: "queued",
      robotId: null,
      note: "Chờ robot khác",
    })
  }
  next = {
    ...next,
    robots: next.robots.filter(({ id }) => id !== robotId),
    tasks: next.tasks.map((item) =>
      item.status === "queued" && item.robotId === robotId
        ? { ...item, robotId: null }
        : item
    ),
  }
  return done(
    report(
      next,
      "info",
      `Đã xóa ${robotId}`,
      task ? `${task.id} quay lại hàng chờ.` : "Robot chưa có nhiệm vụ."
    )
  )
}

export function setRobotPaused(state, robotId, isPaused) {
  const next = changeRobot(touch(state), robotId, {
    isPaused,
    route: [state.robots.find(({ id }) => id === robotId).node],
    status: isPaused ? "waiting" : "idle",
    note: isPaused ? "Đang tạm dừng" : "Chờ nhiệm vụ",
  })
  return done(
    report(
      next,
      "info",
      isPaused ? `Tạm dừng ${robotId}` : `${robotId} chạy tiếp`,
      isPaused ? "Các robot khác sẽ đi vòng." : "Robot làm tiếp nhiệm vụ."
    )
  )
}

export function setRobotPriority(state, robotId, priority) {
  const robot = state.robots.find(({ id }) => id === robotId)
  if (!robot) return refuse(`Không có ${robotId}.`)
  const next = changeRobot(state, robotId, { priority })
  return done(
    robot.taskId ? changeTask(next, robot.taskId, { priority }) : next
  )
}

export function repair(state, robotId) {
  return done(repairRobot(state, robotId))
}

export function addFleetTask(state, spec) {
  const next = withTask(state, spec)
  const task = findTask(next, spec.id)
  return task?.status === "failed" ? refuse(task.note) : done(next)
}

export function cancelTask(state, taskId) {
  const task = findTask(state, taskId)
  if (!task || (task.status !== "queued" && task.status !== "active")) {
    return refuse("Nhiệm vụ này đã kết thúc.")
  }
  const robot = state.robots.find((item) => item.taskId === taskId) ?? null
  if (robot?.vehicleId) {
    if (task.kind === "leave" || task.isCancelling) {
      return refuse(`${robot.vehicleId} đang được đưa ra cổng rồi.`)
    }
    const next = sendOut(state, robot, "Đã hủy, đưa xe ra cổng")
    return done(
      report(
        next,
        "warning",
        `Hủy ${taskId}`,
        `${robot.id} đang dẫn ${robot.vehicleId} nên đưa xe ra cổng ${findTask(next, taskId)?.gateId ?? "gần nhất"}.`
      )
    )
  }
  let next = changeTask(state, taskId, {
    status: "cancelled",
    note: "Đã hủy",
  })
  if (task.kind === "park" && task.vehicle) {
    next = changeVehicle(next, task.vehicle.id, { place: { kind: "left" } })
  }
  if (robot) next = releaseRobot(next, robot)
  return done(
    report(
      next,
      "info",
      `Hủy ${taskId}`,
      robot ? `${robot.id} rảnh trở lại.` : "Bỏ khỏi hàng chờ."
    )
  )
}

export function triggerIncident(state, incident) {
  if (incident.at > state.tick) {
    return done({
      ...state,
      pending: [...state.pending, incident].sort((a, b) => a.at - b.at),
    })
  }
  return done(applyIncident(state, incident))
}

export function followSetup(state, before, after) {
  if (before.map !== after.map) return null
  let next = state
  const closed = after.closedGates.filter(
    (id) => !before.closedGates.includes(id)
  )
  const opened = before.closedGates.filter(
    (id) => !after.closedGates.includes(id)
  )
  next = closed.reduce(closeGate, next)
  next = opened.reduce(openGate, next)

  const nodesOf = (setup) =>
    new Map(setup.obstacles.map((item) => [nodeId(item.cell), item]))
  const obstaclesBefore = nodesOf(before)
  const obstaclesAfter = nodesOf(after)
  for (const [node, obstacle] of obstaclesAfter) {
    if (obstaclesBefore.get(node)?.kind === obstacle.kind) continue
    next = {
      ...next,
      obstacles: next.obstacles.filter(({ cell }) => nodeId(cell) !== node),
    }
    next = applyIncident(next, {
      id: `edit-${state.tick}-${node}`,
      kind: obstacle.kind,
      at: state.tick,
      cell: obstacle.cell,
      duration: null,
    })
  }
  for (const node of obstaclesBefore.keys()) {
    if (obstaclesAfter.has(node)) continue
    next = touch({
      ...next,
      obstacles: next.obstacles.filter(({ cell }) => nodeId(cell) !== node),
    })
    next = report(
      next,
      "info",
      `Đã dọn vật cản ở ${describePosition(cellOf(node))}`,
      "Lối đi thông trở lại."
    )
  }

  for (const slotId of after.occupied) {
    if (before.occupied.includes(slotId)) continue
    next = applyIncident(next, {
      id: `edit-${state.tick}-${slotId}`,
      kind: "slot-taken",
      at: state.tick,
      slotId,
    })
  }
  const freed = before.occupied.filter((id) => !after.occupied.includes(id))
  if (freed.length > 0) {
    next = touch({
      ...next,
      occupied: next.occupied.filter((id) => !freed.includes(id)),
    })
  }
  if (before.incidents !== after.incidents) {
    const known = new Set(before.incidents.map(({ id }) => id))
    const kept = new Set(after.incidents.map(({ id }) => id))
    next = {
      ...next,
      pending: next.pending.filter(({ id }) => kept.has(id)),
    }
    for (const incident of after.incidents) {
      if (known.has(incident.id)) continue
      const result = triggerIncident(next, incident)
      if (result.state) next = result.state
    }
  }
  if (before.reserved !== after.reserved) {
    next = touch({ ...next, reserved: after.reserved })
  }
  return { ...next, isSettled: false, quietTicks: 0 }
}
