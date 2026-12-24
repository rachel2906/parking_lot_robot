import { useEffect, useMemo, useState } from "react"
import { Toaster } from "sonner"

import { algorithmName, findFunction } from "@/algorithms/catalog"
import { TooltipProvider } from "@/components/ui/tooltip"
import { addRecord } from "@/history/history-store"
import { cellOf, lotOf, nodeId } from "@/lot/layout"
import { usesGoalChoice } from "@/lot/setup"
import { AlgorithmPanel } from "@/panels/algorithm-panel"
import { ComparisonDialog } from "@/panels/comparison-dialog"
import { HistoryDialog } from "@/panels/history-dialog"
import { IncidentTab } from "@/panels/incident-tab"
import { AlertBanner, MapLegend, PickerBanner } from "@/panels/map-overlay"
import { MapTab } from "@/panels/map-tab"
import { PanelTabs } from "@/panels/panel-tabs"
import { PlaybackBar } from "@/panels/playback-bar"
import { RobotManager } from "@/panels/robot-manager"
import { ScenarioTab } from "@/panels/scenario-tab"
import { TopBar } from "@/panels/top-bar"
import { useMapTools } from "@/panels/use-map-tools"
import { VehiclesTab } from "@/panels/vehicles-tab"
import { robotOn } from "@/robots/commands"
import { describeFleet } from "@/robots/fleet-frame"

import { useRobotFleet } from "@/robots/use-robot-fleet"
import { describeCell } from "@/scene/lot-editing"
import { LotScene } from "@/scene/lot-scene"

import { useLotSimulation } from "@/simulation/use-lot-simulation"
import { solver } from "@/solver/solver"

const LAST_FRAME = 100000
const CELLS_AHEAD = 4

function describeMapSize({ setup }) {
  return `${setup.map.width} × ${setup.map.height}`
}

function recordOutcome(outcome, snapshot) {
  const { view, robotMode, algorithm } = snapshot
  const functionId = view === "robots" ? "negotiate" : view
  const robotCount =
    functionId === "arrange"
      ? snapshot.setup.vehicleCount
      : functionId === "allocate"
        ? snapshot.setup.vehicles.length
        : robotMode === "duel"
          ? 2
          : 1
  addRecord({
    ...outcome.metrics,
    functionName: findFunction(functionId).title,
    scenarioName: snapshot.title,
    mapName: snapshot.setup.map.name,
    mapSize: describeMapSize(snapshot),
    robotCount,
    algorithmName: algorithmName(algorithm),
    computeMs: outcome.computeMs,
    isSuccess: outcome.isSuccess,
    result: outcome.headline,
    snapshot,
  })
}

function recordFleet(state, computeMs, snapshot) {
  if (state.tasks.length === 0 || state.robots.length === 0) return
  const { totals, options } = state
  addRecord({
    functionName: "Robot Manager",
    scenarioName: snapshot.title,
    mapName: snapshot.setup.map.name,
    mapSize: describeMapSize(snapshot),
    robotCount: state.robots.length,
    algorithmName: algorithmName(options.replanner),
    computeMs,
    explored: totals.explored,
    expanded: totals.expanded,
    length: totals.steps,
    cost: totals.cost,
    isSuccess: state.tasks.every(({ status }) => status === "done"),
    result: describeFleet(state),
    snapshot,
  })
}

export default function App() {
  const [speed, setSpeed] = useState(1)
  const simulation = useLotSimulation(speed, recordOutcome)
  const { setup, functionId, settings, fleetChoices, view, edit } = simulation
  const isTeam = functionId === null
  const fleetOptions = useMemo(
    () => ({ ...fleetChoices, settings }),
    [fleetChoices, settings]
  )
  const fleet = useRobotFleet(
    setup,
    fleetOptions,
    speed,
    simulation.resume,
    isTeam,
    (state, computeMs) => recordFleet(state, computeMs, simulation.snapshot)
  )
  const tools = useMapTools(setup, edit)
  const [chosenLeftTab, setLeftTab] = useState("scenario")
  const [algorithmTab, setAlgorithmTab] = useState("algorithm")
  const [managerTab, setManagerTab] = useState("robots")
  const [selectedRobotId, setSelectedRobotId] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [hoveredCell, setHoveredCell] = useState(null)
  const [remoteAlgorithms, setRemoteAlgorithms] = useState([])

  const playback = isTeam ? fleet.playback : simulation.playback
  const frame = isTeam ? fleet.frame : simulation.frame
  const hasGoalChoice = functionId !== null && usesGoalChoice(functionId)
  const hasIncidents = isTeam || functionId === "adapt"
  const leftTab =
    (chosenLeftTab === "incidents" && !hasIncidents) ||
    (chosenLeftTab === "vehicles" && functionId !== "allocate")
      ? "scenario"
      : chosenLeftTab
  const isEditingMap = leftTab === "map" && !tools.picker

  useEffect(() => {
    solver.listRemoteAlgorithms().then(setRemoteAlgorithms)
  }, [])

  const { outcome } = simulation
  const routeStep = Math.max(simulation.playback.index - 1, 0)
  const incidentContext = isTeam
    ? {
        mode: "team",
        now: fleet.state.tick,
        unit: "nhịp",
        robotIds: fleet.state.robots.map(({ id }) => id),
        likelySlotId:
          fleet.state.tasks.find(
            ({ status, kind, slotId }) =>
              status === "active" && kind === "park" && slotId
          )?.slotId ?? null,
        likelyGateId:
          fleet.state.tasks.find(
            ({ status, gateId }) => status === "active" && gateId
          )?.gateId ?? null,
        findCellAhead() {
          const candidates = fleet.state.robots
            .map(({ route }) =>
              route.filter((node, index) => node !== route[index - 1])
            )
            .filter(({ length }) => length > CELLS_AHEAD)
            .sort((a, b) => b.length - a.length)
          const node = candidates[0]?.[CELLS_AHEAD]
          return node ? cellOf(node) : null
        },
      }
    : {
        mode: "route",
        now: routeStep,
        unit: "bước",
        robotIds: [],
        likelySlotId:
          frame?.marks.find(({ tone }) => tone === "goal")?.slotId ?? null,
        likelyGateId: setup.goal.kind === "gate" ? setup.goal.gateId : null,
        findCellAhead(at) {
          const path = outcome?.path ?? []
          const node =
            path[Math.min(at + CELLS_AHEAD - 1, path.length - 3)] ?? null
          const isAhead = node !== null && path.indexOf(node) > at
          const cell = node ? cellOf(node) : null
          return cell && isAhead && lotOf(setup.map).isDrivable(cell)
            ? cell
            : null
        },
      }

  function changeIncidents(update) {
    const { index, isPlaying } = simulation.playback
    edit((current) => ({ ...current, incidents: update(current.incidents) }), {
      resume: isTeam ? null : { index, isPlaying },
    })
  }

  function handleCellClick(cell) {
    if (tools.picker) {
      tools.pickAt(cell)
      return
    }
    if (isEditingMap) {
      tools.applyAt(cell, tools.tool)
      return
    }
    if (isTeam) {
      const robot = robotOn(fleet.state, cell)
      setSelectedRobotId(robot?.id ?? null)
      if (robot) setManagerTab("robots")
      return
    }
    const lot = lotOf(setup.map)
    const isDestination =
      lot.slotCovering(cell) !== null ||
      lot.gateAt(nodeId(cell))?.role === "exit"
    if (hasGoalChoice && isDestination) tools.applyAt(cell, "goal")
  }

  function handlePlay() {
    if (isTeam) setManagerTab((tab) => (tab === "settings" ? "robots" : tab))
    else setAlgorithmTab("result")
    playback.play()
  }

  function restore(record, resumeAt) {
    simulation.restore(
      record.snapshot,
      resumeAt === "end"
        ? { index: LAST_FRAME, isPlaying: false }
        : { index: 0, isPlaying: true }
    )
    setAlgorithmTab("result")
    setManagerTab("result")
    setDialog(null)
  }

  const leftTabs = [
    {
      value: "scenario",
      label: "Kịch bản",
      content: <ScenarioTab simulation={simulation} />,
    },
    {
      value: "map",
      label: "Bản đồ",
      content: <MapTab simulation={simulation} tools={tools} />,
    },
    ...(hasIncidents
      ? [
          {
            value: "incidents",
            label: "Sự cố",
            content: (
              <IncidentTab
                setup={setup}
                context={incidentContext}
                tools={tools}
                onAdd={(incident) =>
                  changeIncidents((items) => [...items, incident])
                }
                onRemove={(incidentId) =>
                  changeIncidents((items) =>
                    items.filter(({ id }) => id !== incidentId)
                  )
                }
              />
            ),
          },
        ]
      : []),
    ...(functionId === "allocate"
      ? [
          {
            value: "vehicles",
            label: "Xe",
            content: <VehiclesTab setup={setup} edit={edit} />,
          },
        ]
      : []),
  ]
  const liveSetup = isTeam
    ? {
        ...setup,
        obstacles: fleet.state.obstacles,
        closedGates: fleet.state.closedGates,
        occupied: [
          ...fleet.state.occupied,
          ...fleet.state.vehicles.flatMap(({ place }) =>
            place.kind === "slot" ? place.slotId : []
          ),
        ],
      }
    : setup

  return (
    <TooltipProvider delayDuration={250}>
      <div className="relative flex min-h-dvh flex-col overflow-hidden lg:h-dvh">
        <TopBar
          view={view}
          onChange={(next) => {
            tools.stopPicking()
            simulation.playback.pause()
            simulation.chooseView(next)
          }}
          onCompare={() => setDialog("compare")}
          onHistory={() => setDialog("history")}
        />
        <main className="grid flex-1 gap-2.5 p-2.5 lg:min-h-0 lg:grid-cols-[14rem_minmax(0,1fr)_16.75rem] 2xl:grid-cols-[17rem_minmax(0,1fr)_21rem]">
          <div className="flex min-h-0 flex-col gap-2 lg:order-2">
            <div className="relative aspect-[1.26] lg:aspect-auto lg:min-h-0 lg:flex-1">
              <LotScene
                setup={setup}
                frame={frame}
                transitionMs={playback.isPlaying ? playback.frameDuration : 0}
                sensorRadius={settings.sensorRadius}
                canMoveGoal={hasGoalChoice}
                hasRobots={isTeam && !fleet.isLive}
                isPainting={isEditingMap && tools.isPainting}
                selectedSlotId={leftTab === "map" ? tools.selectedSlotId : null}
                selectedRobotId={isTeam ? selectedRobotId : null}
                onCellClick={handleCellClick}
                onPaint={tools.paint}
                onDrop={tools.drop}
                onHover={setHoveredCell}
              />
              {tools.picker ? (
                <PickerBanner
                  picker={tools.picker}
                  onCancel={tools.stopPicking}
                />
              ) : (
                <AlertBanner alert={frame?.alert ?? null} />
              )}
              <MapLegend
                hasSearch={frame?.search != null}
                hasFrontier={
                  frame?.search?.steps.some(({ added }) => added.length > 0) ??
                  false
                }
                hasOldRoute={(frame?.oldRoutes.length ?? 0) > 0}
              />
            </div>
            <PlaybackBar
              playback={{ ...playback, play: handlePlay }}
              speed={speed}
              narration={
                frame?.narration ??
                simulation.failure?.message ??
                "Đang chuẩn bị"
              }
              hoverText={hoveredCell && describeCell(liveSetup, hoveredCell)}
              onSpeedChange={setSpeed}
            />
          </div>
          <div className="grid min-h-0 lg:order-3">
            {view === "robots" ? (
              <RobotManager
                simulation={simulation}
                fleet={fleet}
                tools={tools}
                remoteAlgorithms={remoteAlgorithms}
                selectedRobotId={selectedRobotId}
                tab={managerTab}
                onTabChange={setManagerTab}
                onSelectRobot={setSelectedRobotId}
                onCompare={() => setDialog("compare")}
              />
            ) : (
              <AlgorithmPanel
                simulation={simulation}
                remoteAlgorithms={remoteAlgorithms}
                tab={algorithmTab}
                onTabChange={setAlgorithmTab}
                onCompare={() => setDialog("compare")}
              />
            )}
          </div>
          <div className="grid min-h-0 lg:order-1">
            <PanelTabs
              label="Tình huống và thiết lập"
              value={leftTab}
              tabs={leftTabs}
              onChange={(tab) => {
                tools.stopPicking()
                setLeftTab(tab)
              }}
            />
          </div>
        </main>
        <ComparisonDialog
          isOpen={dialog === "compare"}
          onClose={() => setDialog(null)}
          functionId={functionId}
          setup={setup}
          settings={settings}
        />
        <HistoryDialog
          isOpen={dialog === "history"}
          onClose={() => setDialog(null)}
          onReview={(record) => restore(record, "end")}
          onRerun={(record) => restore(record, "start")}
        />
        <Toaster
          position="bottom-center"
          offset={{ bottom: 112 }}
          toastOptions={{
            style: { fontFamily: "var(--font-sans)", fontWeight: 600 },
          }}
        />
      </div>
    </TooltipProvider>
  )
}
