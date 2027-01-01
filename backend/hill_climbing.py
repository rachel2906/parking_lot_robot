class Problem:
    def __init__(self, data):
        self.vehicles = data["vehicles"]
        self.slots = data["slots"]
        self.distance = data["distance"]
        self.aisle = data["aisle"]
        self.jam_penalty = data["jamPenalty"]
        self.initial_state = self.nearest_first()

    def nearest_first(self):
        state = {}
        available = list(self.slots)
        for vehicle in self.vehicles:
            nearest = min(available, key=lambda slot: self.distance[vehicle][slot])
            state[vehicle] = nearest
            available.remove(nearest)
        return state

    def successors(self, state):
        used = set(state.values())
        neighbors = []
        for vehicle in self.vehicles:
            for slot in self.slots:
                if slot not in used:
                    neighbor = state.copy()
                    neighbor[vehicle] = slot
                    neighbors.append(neighbor)
        return neighbors

    def cost(self, state):
        total = 0
        for vehicle in self.vehicles:
            total += self.distance[vehicle][state[vehicle]]

        jams = 0
        for i in range(len(self.vehicles)):
            for j in range(i + 1, len(self.vehicles)):
                first = state[self.vehicles[i]]
                second = state[self.vehicles[j]]
                if self.aisle[first] == self.aisle[second]:
                    jams += 1

        return total + self.jam_penalty * jams

    def value(self, state):
        return -self.cost(state)


def HILL_CLIMBING(problem):
    current = problem.initial_state
    history = [{"assignment": current, "cost": problem.cost(current)}]
    evaluations = 1

    while True:
        neighbors = problem.successors(current)
        if not neighbors:
            return {"history": history, "evaluations": evaluations}

        neighbor = max(neighbors, key=problem.value)
        evaluations += len(neighbors)

        if problem.value(neighbor) <= problem.value(current):
            return {"history": history, "evaluations": evaluations}

        current = neighbor
        history.append({"assignment": current, "cost": problem.cost(current)})


def solve(data):
    return HILL_CLIMBING(Problem(data))


if __name__ == "__main__":
    data = {
        "vehicles": ["V1", "V2", "V3"],
        "slots": ["P1", "P2", "P3", "P4", "P5"],
        "distance": {
            "V1": {"P1": 4, "P2": 6, "P3": 8, "P4": 10, "P5": 12},
            "V2": {"P1": 6, "P2": 4, "P3": 10, "P4": 8, "P5": 10},
            "V3": {"P1": 8, "P2": 6, "P3": 4, "P4": 6, "P5": 8},
        },
        "aisle": {"P1": "L1", "P2": "L1", "P3": "L1", "P4": "L2", "P5": "L3"},
        "jamPenalty": 10,
    }
    result = solve(data)
    for item in result["history"]:
        print(item["assignment"], "cost:", item["cost"])
    print("evaluations:", result["evaluations"])
