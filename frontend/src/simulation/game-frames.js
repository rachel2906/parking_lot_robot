import { LEAD_CAR, RIVAL_CAR, ROBOT_ACCENTS } from "@/simulation/fleet"
import { EMPTY_FRAME, formatNumber } from "@/simulation/frame"
import { drivePoses } from "@/simulation/path-frames"

const TURN_MS = 260
const DECISION_MS = 620

function createDriver(lot, route, identity) {
  const { first, poses } = drivePoses(lot, route)
  const departure = route.findIndex((node) => node !== route[0]) - 1
  return (position) => {
    const isAtGate = position <= departure && lot.gateAt(route[0]) !== null
    if (isAtGate && position < departure) {
      return { ...identity, ...first, phase: "waiting" }
    }
    const isParked = position === route.length - 1
    return {
      ...identity,
      ...poses[position],
      phase: isParked ? "parked" : "driving",
    }
  }
}

export function buildGameOutcome(problem, context, { turns, computeMs }) {
  const { robotRoute, rivalRoute } = problem
  const { lot } = context
  const poseRobot = createDriver(lot, robotRoute, {
    id: "V1",
    robotId: "R1",
    look: LEAD_CAR,
    accent: ROBOT_ACCENTS[0],
  })
  const poseRival = createDriver(lot, rivalRoute, {
    id: "V2",
    robotId: "R2",
    look: RIVAL_CAR,
    accent: ROBOT_ACCENTS[1],
  })
  let robot = 0
  let rival = 0
  let nodes = 0
  let pruned = 0
  let waits = 0

  const statsNow = () => [
    { label: "Thế cờ đã xét", value: formatNumber(nodes), term: "position" },
    { label: "Nhánh đã cắt", value: formatNumber(pruned), term: "cutoff" },
    { label: "Lượt R1 nhường", value: formatNumber(waits) },
    {
      label: "R1 còn cách ô",
      value: formatNumber(robotRoute.length - 1 - robot),
    },
  ]
  const routesNow = () => [
    { id: "R1", accent: ROBOT_ACCENTS[0], nodes: robotRoute.slice(robot) },
    { id: "R2", accent: ROBOT_ACCENTS[1], nodes: rivalRoute.slice(rival) },
  ]
  const marks = [
    {
      slotId: context.robotSlotId,
      tone: "goal",
      accent: ROBOT_ACCENTS[0],
    },
    {
      slotId: context.rivalSlotId,
      tone: "goal",
      accent: ROBOT_ACCENTS[1],
    },
  ]

  const frames = [
    {
      ...EMPTY_FRAME,
      narration: `R1 cần vào ${context.robotSlotId}, R2 cần vào ${context.rivalSlotId}, cả hai qua chung lối hẹp`,
      cars: [
        {
          ...poseRobot(0),
          ...drivePoses(lot, robotRoute).first,
          phase: "waiting",
        },
        {
          ...poseRival(0),
          ...drivePoses(lot, rivalRoute).first,
          phase: "waiting",
        },
      ],
      marks,
      stats: statsNow(),
    },
  ]

  turns.forEach((turn) => {
    if (turn.robotMove === "advance") robot += 1
    if (turn.rivalMove === "advance") rival += 1
    nodes += turn.nodes
    pruned += turn.pruned
    const isYielding =
      turn.robotMove === "wait" && robot < robotRoute.length - 1
    if (isYielding) waits += 1
    const isFirstYield = isYielding && waits === 1

    frames.push({
      ...EMPTY_FRAME,
      durationMs: isFirstYield
        ? DECISION_MS * 2
        : isYielding
          ? DECISION_MS
          : TURN_MS,
      narration: isYielding
        ? "R1 chờ ngoài lối hẹp vì vào lúc này sẽ kẹt đầu với R2"
        : robot === robotRoute.length - 1
          ? `R1 đã vào ${context.robotSlotId}`
          : "R1 đi tiếp vì không bị R2 chặn đầu",
      cars: [poseRobot(robot), poseRival(rival)],
      routes: routesNow(),
      marks,
      bubble: isYielding
        ? { carId: "V1", text: "Nhường", isYielding: true }
        : null,
      stats: statsNow(),
      scores:
        Object.keys(turn.scores).length > 0
          ? { values: turn.scores, chosen: turn.robotMove }
          : null,
    })
  })

  const isSuccess =
    robot === robotRoute.length - 1 && rival === rivalRoute.length - 1
  return {
    isSuccess,
    headline: !isSuccess
      ? "Hai robot kẹt nhau, chưa ai vào được ô"
      : waits > 0
        ? `R1 nhường ${waits} lượt, cả hai đều vào được ô`
        : "R1 qua trước, không ai phải chờ",
    advice: isSuccess ? null : "Thử đổi thời điểm R2 tới lối hẹp.",
    metrics: {
      explored: nodes,
      expanded: pruned,
      length: turns.length,
      cost: waits,
    },
    computeMs,
    costHistory: null,
    path: [],
    frames,
  }
}
