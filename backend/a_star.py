class Node:
    def __init__(self, state, parent=None, action=None, g=0, f=0):
        self.state = state
        self.parent = parent
        self.action = action
        self.g = g
        self.f = f


class Problem:
    def __init__(self, data):
        self.initial_state = data["start"]
        self.goal_states = data["goals"]
        self.graph = data["graph"]
        self.heuristic = data.get("heuristic", "manhattan")
        self.weight = data.get("heuristicWeight", 1)

    def is_goal(self, state):
        return state in self.goal_states

    def actions(self, state):
        return self.graph.get(state, [])

    def result(self, state, action):
        return action[0]

    def step_cost(self, state, action):
        return action[1]

    def h(self, state):
        x, y = map(int, state.split(","))
        best = float("inf")
        for goal in self.goal_states:
            goal_x, goal_y = map(int, goal.split(","))
            dx = abs(x - goal_x)
            dy = abs(y - goal_y)
            if self.heuristic == "euclidean":
                distance = (dx * dx + dy * dy) ** 0.5
            elif self.heuristic == "chebyshev":
                distance = max(dx, dy)
            else:
                distance = dx + dy
            best = min(best, distance)
        return self.weight * best


def child_node(problem, node, action):
    state = problem.result(node.state, action)
    g = node.g + problem.step_cost(node.state, action)
    f = g + problem.h(state)
    return Node(state, node, action, g, f)


def solution(node):
    path = []
    while node is not None:
        path.append(node.state)
        node = node.parent
    path.reverse()
    return path


def dequeue(frontier):
    best_index = 0
    for i in range(1, len(frontier)):
        if frontier[i].f < frontier[best_index].f:
            best_index = i
    return frontier.pop(best_index)


def find_in_frontier(frontier, state):
    for i in range(len(frontier)):
        if frontier[i].state == state:
            return i
    return -1


def A_STAR(problem):
    node = Node(problem.initial_state)
    node.f = node.g + problem.h(node.state)

    frontier = [node]
    explored = set()
    steps = []

    while frontier:
        node = dequeue(frontier)

        if problem.is_goal(node.state):
            steps.append({"expanded": node.state, "added": []})
            return {"steps": steps, "path": solution(node), "cost": node.g}

        explored.add(node.state)
        added = []

        for action in problem.actions(node.state):
            child = child_node(problem, node, action)
            index = find_in_frontier(frontier, child.state)

            if child.state not in explored and index == -1:
                frontier.append(child)
                added.append(child.state)
            elif index != -1:
                old = frontier[index]
                if child.g < old.g:
                    frontier[index] = child

        steps.append({"expanded": node.state, "added": added})

    return {"steps": steps, "path": [], "cost": None}


def solve(data):
    return A_STAR(Problem(data))


if __name__ == "__main__":
    data = {
        "start": "0,0",
        "goals": ["2,2"],
        "heuristic": "manhattan",
        "heuristicWeight": 1,
        "graph": {
            "0,0": [["1,0", 3], ["0,1", 1]],
            "1,0": [["2,0", 1], ["0,0", 1]],
            "2,0": [["2,1", 1], ["1,0", 3]],
            "0,1": [["0,2", 1], ["0,0", 1]],
            "2,1": [["2,2", 1], ["2,0", 1]],
            "0,2": [["1,2", 1], ["0,1", 1]],
            "1,2": [["2,2", 1], ["0,2", 1]],
            "2,2": [["1,2", 1], ["2,1", 1]],
        },
    }
    result = solve(data)
    for step in result["steps"]:
        print(step["expanded"], "->", step["added"])
    print("path:", result["path"])
    print("cost:", result["cost"])
