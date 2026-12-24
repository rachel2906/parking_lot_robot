import { lotOf, nodeId, SIZE_RANK } from "@/lot/layout"

import { findSlotMismatch, MISMATCH_LABELS } from "@/lot/vehicle-rules"
import {
  changeRobot,
  changeTask,
  changeVehicle,
  findTask,
  graphAhead,
  isImmobile,
  isSlotTaken,
  laneGraph,
  report,
  TASK_NAMES,
} from "@/robots/state"
import { parkedAngle, nearestTurn } from "@/simulation/motion"
import { measureCosts } from "@/solver/demo/shortest-path"

const CONFLICT_TICKS = 9

export function openGateIds(state, role) {
  return state.map.gates
    .filter(
      (gate) => gate.role === role && !state.closedGates.includes(gate.id)
    )
    .map(({ id }) => id)
}

function nearestBy(items, cost) {
  let best = null
  let bestCost = Infinity
  for (const item of items) {
    const value = cost(item)
    if (value < bestCost) {
      best = item
      bestCost = value
    }
  }
  return best
}

function createPassCheck(graph, from) {
  const entrances = new Map()
  for (const [node, edges] of Object.entries(graph)) {
    for (const [next] of edges) {
      entrances.set(next, [...(entrances.get(next) ?? []), node])
    }
  }
  return (node) => {
    const exits = (graph[node] ?? []).map(([next]) => next)
    if (node === from) return exits.length > 0
    return (entrances.get(node) ?? []).some((entrance) =>
      exits.some((exit) => exit !== entrance)
    )
  }
}

export function chooseSlot(state, vehicle, taskId, graph, from) {
  const lot = lotOf(state.map)
  const costs = measureCosts(graph, from)
  const canPassThrough = createPassCheck(graph, from)
  const exitGate = state.map.gates.find(({ id }) => id === vehicle.exitGateId)
  const reasons = new Map()
  const note = (reason) => reasons.set(reason, (reasons.get(reason) ?? 0) + 1)
  const fitting = lot.slots.filter((slot) => {
    const mismatch = findSlotMismatch(vehicle, slot)
    if (mismatch) note(mismatch)
    else if (isSlotTaken(state, slot.id, taskId)) note("unavailable")
    else if (!costs.has(nodeId(slot.access))) note("unreachable")
    else if (!canPassThrough(nodeId(slot.access))) note("dead-end")
    else return true
    return false
  })
  const slot = nearestBy(fitting, (candidate) => {
    const spare = SIZE_RANK[candidate.maxSize] - SIZE_RANK[vehicle.size]
    const toExit = exitGate
      ? Math.abs(exitGate.cell[0] - candidate.access[0]) +
        Math.abs(exitGate.cell[1] - candidate.access[1])
      : 0
    return spare * 100 + costs.get(nodeId(candidate.access)) + toExit * 2
  })
  const reason = [...reasons]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([key, count]) => `${count} ô ${MISMATCH_LABELS[key]}`)
    .join(", ")
  return { slot, reason }
}

export function sendOut(state, robot, note) {
  const task = findTask(state, robot.taskId)
  if (!task) return state
  const lot = lotOf(state.map)
  const costs = measureCosts(graphAhead(state, robot), robot.node)
  const gateId = nearestBy(
    openGateIds(state, "exit"),
    (id) => costs.get(nodeId(lot.findGate(id).cell)) ?? Infinity
  )
  if (!gateId) {
    const isAnyOpen = openGateIds(state, "exit").length > 0
    const next = changeTask(state, task.id, {
      note: isAnyOpen ? "Không có đường tới cổng ra" : "Chờ cổng ra mở",
      gateId: null,
      isCancelling: task.kind === "park",
    })
    return changeRobot(next, robot.id, { route: [robot.node], mission: null })
  }
  const next = changeTask(state, task.id, {
    gateId,
    note,
    isCancelling: task.kind === "park",
  })
  return changeRobot(next, robot.id, {
    stage: "deliver",
    route: [robot.node],
    mission: null,
    stuckVersion: null,
  })
}

function vehicleOf(state, task) {
  return state.vehicles.find(({ id }) => id === task.vehicle?.id) ?? null
}

function attachVehicle(state, robot, task) {
  const vehicle = vehicleOf(state, task)
  if (!vehicle) return state
  let next = changeRobot(state, robot.id, {
    vehicleId: vehicle.id,
    tail: null,
    stage: "deliver",
    route: [robot.node],
    mission: null,
    stuckVersion: null,
  })
  next = report(
    next,
    "info",
    `${robot.id} đón ${vehicle.id}`,
    task.kind === "park"
      ? `Dẫn xe từ cổng ${task.gateId} vào ${task.slotId}.`
      : `Dẫn xe từ ${task.slotId} ra cổng.`
  )
  return task.kind === "leave"
    ? sendOut(next, { ...robot, vehicleId: vehicle.id }, "Đang đưa xe ra cổng")
    : changeTask(next, task.id, { note: `Đang dẫn xe tới ${task.slotId}` })
}

function closeTask(state, robot, task, title, detail) {
  const isCancelled = task.isCancelling
  const next = changeTask(state, task.id, {
    status: isCancelled ? "cancelled" : "done",
    note: detail,
  })
  return report(
    changeRobot(next, robot.id, {
      taskId: null,
      stage: null,
      vehicleId: null,
      tail: null,
      route: [robot.node],
      mission: null,
      oldRoute: null,
      status: "completed",
      note: detail,
    }),
    isCancelled ? "info" : "success",
    title,
    detail
  )
}

function deliverVehicle(state, robot, task) {
  const vehicle = vehicleOf(state, task)
  const isLeaving = task.kind === "leave" || task.isCancelling
  if (isLeaving) {
    const gateId = task.gateId
    const lot = lotOf(state.map)
    const outward = lot.gateSide(lot.findGate(gateId)) === "E" ? 0 : 180
    const next = changeVehicle(state, vehicle.id, {
      place: { kind: "gone", gateId },
      angle: nearestTurn(vehicle.angle, outward),
    })
    return closeTask(
      next,
      robot,
      task,
      `${vehicle.id} đã ra cổng ${gateId}`,
      `Xong nhiệm vụ ${task.id}`
    )
  }
  const slot = lotOf(state.map).findSlot(task.slotId)
  const next = changeVehicle(state, vehicle.id, {
    place: { kind: "slot", slotId: slot.id },
    angle: nearestTurn(vehicle.angle, parkedAngle(slot)),
  })
  return closeTask(
    next,
    robot,
    task,
    `${vehicle.id} đã đỗ vào ${slot.id}`,
    `Xong nhiệm vụ ${task.id}`
  )
}

export function finishStages(initial) {
  let state = initial
  for (const { id } of initial.robots) {
    const robot = state.robots.find((item) => item.id === id)
    const task = findTask(state, robot.taskId)
    if (!task || !robot.stage || robot.isDown) continue
    const lot = lotOf(state.map)
    const isLeaving = task.kind === "leave" || task.isCancelling

    if (robot.stage === "travel") {
      if (task.via === robot.node) {
        state = changeTask(state, task.id, { via: null })
      }
      if (!task.via && task.target && nodeId(task.target) === robot.node) {
        state = closeTask(
          state,
          robot,
          task,
          `${robot.id} đã tới nơi`,
          `Xong nhiệm vụ ${task.id}`
        )
      }
    } else if (robot.stage === "fetch") {
      const pickup =
        task.kind === "park"
          ? task.gateId && lot.findGate(task.gateId).cell
          : task.slotId && lot.findSlot(task.slotId).access
      if (pickup && nodeId(pickup) === robot.node && !robot.isPaused) {
        state = attachVehicle(state, robot, task)
      }
    } else {
      const drop = isLeaving
        ? task.gateId && lot.findGate(task.gateId).cell
        : task.slotId && lot.findSlot(task.slotId).access
      if (drop && robot.tail === nodeId(drop)) {
        state = deliverVehicle(state, robot, task)
      }
    }
  }
  return state
}

function markSlotContest(state, slotId, winnerId, loserId, detail) {
  const slot = lotOf(state.map).findSlot(slotId)
  const next = report(
    state,
    "warning",
    `${winnerId} và ${loserId} cùng muốn ${slotId}`,
    detail
  )
  return {
    ...next,
    conflicts: [
      ...next.conflicts,
      {
        id: `${next.tick}-${slotId}-${loserId}`,
        kind: "same-slot",
        node: nodeId(slot.mouth),
        label: `${loserId} đổi ô`,
        until: next.tick + CONFLICT_TICKS,
      },
    ],
    totals: { ...next.totals, conflicts: next.totals.conflicts + 1 },
  }
}

export function reassignSlot(state, task, cause) {
  const lot = lotOf(state.map)
  const robot = state.robots.find(({ taskId }) => taskId === task.id) ?? null
  const isCarrying = robot !== null && robot.stage === "deliver"
  const pickup = task.gateId ? nodeId(lot.findGate(task.gateId).cell) : null
  if (!task.vehicle || (!isCarrying && !pickup)) return state
  const { slot, reason } = chooseSlot(
    state,
    task.vehicle,
    task.id,
    isCarrying ? graphAhead(state, robot) : laneGraph(state),
    isCarrying ? robot.node : pickup
  )
  const reset = {
    route: robot ? [robot.node] : [],
    mission: null,
    stuckVersion: null,
  }
  if (slot) {
    let next = changeTask(state, task.id, {
      slotId: slot.id,
      note: `Đổi sang ${slot.id}`,
    })
    if (robot && robot.stage === "deliver") {
      next = changeRobot(next, robot.id, {
        ...reset,
        oldRoute: { nodes: robot.route, until: state.tick + 12 },
      })
      next = {
        ...next,
        totals: { ...next.totals, replans: next.totals.replans + 1 },
      }
    }
    return report(
      next,
      "warning",
      cause,
      `${task.vehicle.id} chuyển sang ${slot.id}.`
    )
  }
  if (robot?.stage === "deliver") {
    return report(
      sendOut(state, robot, "Hết ô phù hợp, đưa xe ra"),
      "danger",
      cause,
      `Không còn ô cho ${task.vehicle.id} (${reason}). Đưa xe ra cổng.`
    )
  }
  return failTask(
    state,
    task,
    cause,
    `Không còn ô cho ${task.vehicle.id}: ${reason}.`
  )
}

export function failTask(state, task, title, detail) {
  let next = changeTask(state, task.id, { status: "failed", note: detail })
  if (task.kind === "park" && task.vehicle) {
    next = changeVehicle(next, task.vehicle.id, { place: { kind: "left" } })
  }
  const robot = next.robots.find(({ taskId }) => taskId === task.id)
  if (robot) next = releaseRobot(next, robot)
  return report(next, "danger", title, detail)
}

export function releaseRobot(state, robot) {
  return changeRobot(state, robot.id, {
    taskId: null,
    stage: null,
    route: [robot.node],
    mission: null,
    oldRoute: null,
    stuckVersion: null,
    status: "idle",
    note: "Chờ nhiệm vụ",
  })
}

function preparePark(state, task) {
  const lot = lotOf(state.map)
  const vehicle = task.vehicle
  const open = openGateIds(state, "entry")
  if (open.length === 0) return { kind: "wait", note: "Chờ cổng vào mở" }
  const gateId = open.includes(task.gateId ?? "") ? task.gateId : open[0]
  const pickup = nodeId(lot.findGate(gateId).cell)
  let next = state
  if (gateId !== task.gateId) {
    next = changeVehicle(next, vehicle.id, { place: { kind: "queue", gateId } })
    next = report(
      next,
      "warning",
      `Cổng ${task.gateId} đang đóng`,
      `${vehicle.id} chuyển sang cổng ${gateId}.`
    )
  }

  const wanted = task.slotId ? lot.findSlot(task.slotId) : null
  if (wanted && !isSlotTaken(next, wanted.id, task.id)) {
    if (SIZE_RANK[vehicle.size] > SIZE_RANK[wanted.maxSize]) {
      return {
        kind: "fail",
        title: `${wanted.id} quá nhỏ cho ${vehicle.id}`,
        detail: "Chọn ô có kích thước tối đa lớn hơn.",
      }
    }
    return { kind: "ready", state: next, task: { ...task, gateId }, pickup }
  }
  const { slot, reason } = chooseSlot(
    next,
    vehicle,
    task.id,
    laneGraph(next),
    pickup
  )
  if (!slot) {
    const mayFree = next.tasks.some(
      ({ kind, status }) =>
        kind === "leave" && (status === "queued" || status === "active")
    )
    return mayFree
      ? { kind: "wait", note: "Chờ ô trống" }
      : {
          kind: "fail",
          title: `Hết chỗ phù hợp cho ${vehicle.id}`,
          detail: reason || "Bản đồ chưa có ô đỗ nào.",
        }
  }
  if (wanted) {
    const holder = next.tasks.find(
      (other) =>
        other.id !== task.id &&
        other.status === "active" &&
        other.slotId === wanted.id
    )
    next = holder?.vehicle
      ? markSlotContest(
          next,
          wanted.id,
          holder.vehicle.id,
          vehicle.id,
          `${holder.vehicle.id} giữ chỗ trước, ${vehicle.id} chuyển sang ${slot.id}.`
        )
      : report(
          next,
          "warning",
          `${wanted.id} không còn trống`,
          `${vehicle.id} chuyển sang ${slot.id}.`
        )
  }
  return {
    kind: "ready",
    state: next,
    task: { ...task, gateId, slotId: slot.id },
    pickup,
  }
}

function prepare(state, task) {
  const lot = lotOf(state.map)
  if (task.kind === "park") return preparePark(state, task)
  if (task.kind === "leave") {
    if (openGateIds(state, "exit").length === 0) {
      return { kind: "wait", note: "Chờ cổng ra mở" }
    }
    const vehicle = vehicleOf(state, task)
    if (vehicle?.place.kind !== "slot") {
      return {
        kind: "fail",
        title: `${task.id} không làm được`,
        detail: "Xe không còn ở ô đỗ.",
      }
    }
    const pickup = nodeId(lot.findSlot(task.slotId).access)
    return { kind: "ready", state, task, pickup }
  }
  const target = task.target
  const rival = state.tasks.find(
    (other) =>
      other.id !== task.id &&
      other.kind === "move" &&
      other.status === "active" &&
      other.target &&
      nodeId(other.target) === nodeId(target)
  )
  if (!rival) return { kind: "ready", state, task, pickup: nodeId(target) }
  const costs = measureCosts(laneGraph(state), nodeId(target))
  const claimed = new Set(
    state.tasks.flatMap((other) =>
      other.status === "active" && other.target ? nodeId(other.target) : []
    )
  )
  const nearby = nearestBy(
    lot.cells.filter(
      (cell) => lot.isDrivable(cell) && !claimed.has(nodeId(cell))
    ),
    (cell) => costs.get(nodeId(cell)) ?? Infinity
  )
  if (!nearby) return { kind: "wait", note: "Chờ điểm đến trống" }
  const next = report(
    state,
    "warning",
    `${rival.robotId ?? rival.id} và ${task.robotId ?? task.id} cùng muốn một điểm đến`,
    `${task.robotId ?? task.id} dừng ở ô kế bên.`
  )
  return {
    kind: "ready",
    state: {
      ...next,
      conflicts: [
        ...next.conflicts,
        {
          id: `${next.tick}-${task.id}`,
          kind: "same-cell",
          node: nodeId(target),
          label: `${task.robotId ?? task.id} đổi điểm`,
          until: next.tick + CONFLICT_TICKS,
        },
      ],
      totals: { ...next.totals, conflicts: next.totals.conflicts + 1 },
    },
    task: { ...task, target: nearby },
    pickup: nodeId(nearby),
  }
}

function chooseRobot(state, task, pickup) {
  const available = state.robots.filter(
    (robot) => !robot.taskId && !isImmobile(robot)
  )
  if (task.robotId) {
    return available.find(({ id }) => id === task.robotId) ?? null
  }
  const graph = laneGraph(state)
  return nearestBy(
    available,
    (robot) => measureCosts(graph, robot.node).get(pickup) ?? Infinity
  )
}

export function assignTasks(initial) {
  let state = initial
  const queue = initial.tasks
    .filter(({ status }) => status === "queued")
    .sort((a, b) => b.priority - a.priority)

  for (const { id } of queue) {
    const task = findTask(state, id)
    const hasCandidate = state.robots.some(
      (robot) =>
        !robot.taskId &&
        !isImmobile(robot) &&
        (!task.robotId || task.robotId === robot.id)
    )
    if (!hasCandidate) {
      const note = task.robotId ? `Chờ ${task.robotId}` : "Chờ robot rảnh"
      if (task.note !== note) state = changeTask(state, id, { note })
      continue
    }
    const preparation = prepare(state, task)
    if (preparation.kind === "fail") {
      state = failTask(state, task, preparation.title, preparation.detail)
      continue
    }
    if (preparation.kind === "wait") {
      if (task.note !== preparation.note) {
        state = changeTask(state, id, { note: preparation.note })
      }
      continue
    }
    const ready = preparation.task
    const robot = chooseRobot(preparation.state, ready, preparation.pickup)
    if (!robot) {
      if (task.note !== "Chưa robot nào tới được") {
        state = changeTask(state, id, { note: "Chưa robot nào tới được" })
      }
      continue
    }
    state = changeTask(preparation.state, id, {
      ...ready,
      robotId: robot.id,
      status: "active",
      note: ready.kind === "move" ? "Đang tới điểm hẹn" : "Đang tới đón xe",
    })
    state = changeRobot(state, robot.id, {
      taskId: id,
      stage: ready.kind === "move" ? "travel" : "fetch",
      route: [robot.node],
      mission: null,
      stuckVersion: null,
    })
    state = report(state, "info", `${robot.id} nhận ${id}`, describeTask(ready))
  }
  return state
}

export function describeTask({ kind, vehicle, slotId, gateId, target }) {
  if (kind === "park") {
    return `Đỗ ${vehicle?.id} từ cổng ${gateId}${slotId ? ` vào ${slotId}` : ""}`
  }
  if (kind === "leave") return `Đưa xe ở ${slotId} ra cổng`
  return target
    ? `Di chuyển tới hàng ${target[1] + 1}, cột ${target[0] + 1}`
    : TASK_NAMES[kind]
}

export function resolveDeadEnds(initial) {
  return initial.robots.reduce((state, robot) => {
    const task = findTask(state, robot.taskId)
    if (!task || robot.stuckVersion !== state.worldVersion) return state
    if (robot.stage === "fetch") {
      const next = changeTask(releaseRobot(state, robot), task.id, {
        status: "queued",
        robotId: null,
        note: "Chờ robot khác",
      })
      return report(
        next,
        "warning",
        `${robot.id} trả lại ${task.id}`,
        "Robot này không có đường tới chỗ đón xe."
      )
    }
    const isParking = task.kind === "park" && !task.isCancelling
    return robot.stage === "deliver" && isParking
      ? reassignSlot(state, task, `Không còn đường tới ${task.slotId}`)
      : state
  }, initial)
}
