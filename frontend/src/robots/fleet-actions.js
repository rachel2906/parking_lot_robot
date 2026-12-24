import { toast } from "sonner"

import { cellOf, lotOf } from "@/lot/layout"
import { addRobot, moveRobot, removeRobot } from "@/lot/map-editing"
import { findOpenLane } from "@/lot/random-setup"

import {
  addFleetRobot,
  addFleetTask,
  cancelTask,
  removeFleetRobot,
  repair,
  robotOn,
  setRobotPaused,
  setRobotPriority,
} from "@/robots/commands"
import { nextTaskNumber } from "@/robots/incidents"

function patchRobot(setup, robotId, change) {
  return {
    ...setup,
    robots: setup.robots.map((robot) =>
      robot.id === robotId ? { ...robot, ...change } : robot
    ),
  }
}

export function createFleetActions(simulation, fleet) {
  const { setup, edit } = simulation
  const { state, isLive } = fleet

  function run(apply) {
    const refusal = fleet.command(apply)
    if (refusal) toast(refusal)
    return refusal
  }

  function accept(result) {
    if (result.refusal !== null) return result.refusal
    edit(() => result.setup)
    return null
  }

  function findLiveSpot() {
    return findOpenLane({
      ...setup,
      obstacles: state.obstacles,
      robots: state.robots.flatMap((robot) => {
        const cells = [robot.node, robot.tail].flatMap((node) =>
          node ? [cellOf(node)] : []
        )
        return cells.map((cell) => ({ id: robot.id, cell, priority: 1 }))
      }),
    })
  }

  return {
    isLive,
    addRobot(wanted) {
      const cell = wanted ?? (isLive ? findLiveSpot() : findOpenLane(setup))
      if (!cell) return "Không còn ô đường nào trống để đặt robot."
      return isLive
        ? fleet.command((current) => addFleetRobot(current, cell))
        : accept(addRobot(setup, cell))
    },
    removeRobot(robotId) {
      if (isLive) return run((current) => removeFleetRobot(current, robotId))
      edit((current) => removeRobot(current, robotId))
      return null
    },
    moveRobot(robotId, cell) {
      if (!isLive) return accept(moveRobot(setup, robotId, cell))
      if (!lotOf(state.map).isDrivable(cell)) {
        return "Robot chỉ đi được trên đường."
      }
      if (robotOn(state, cell)) return "Ô này đang có robot khác."
      return fleet.command((current) =>
        addFleetTask(current, {
          id: `T${nextTaskNumber(current.tasks) + 1}`,
          kind: "move",
          priority: 2,
          robotId,
          gateId: null,
          slotId: null,
          target: cell,
          vehicle: null,
        })
      )
    },
    setPaused(robotId, isPaused) {
      if (isLive) {
        run((current) => setRobotPaused(current, robotId, isPaused))
      } else edit((current) => patchRobot(current, robotId, { isPaused }))
    },
    setPriority(robotId, priority) {
      if (isLive) {
        run((current) => setRobotPriority(current, robotId, priority))
      } else edit((current) => patchRobot(current, robotId, { priority }))
    },
    repair(robotId) {
      run((current) => repair(current, robotId))
    },
    addTask(spec) {
      const id = `T${nextTaskNumber(state.tasks) + 1}`
      if (isLive) {
        return !run((current) => addFleetTask(current, { ...spec, id }))
      }
      edit((current) => ({
        ...current,
        tasks: [...current.tasks, { ...spec, id }],
      }))
      return true
    },
    cancelTask(taskId) {
      if (isLive) {
        run((current) => cancelTask(current, taskId))
        return
      }
      edit((current) => ({
        ...current,
        tasks: current.tasks.filter(({ id }) => id !== taskId),
      }))
    },
  }
}
