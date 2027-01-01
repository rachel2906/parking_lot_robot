from collections import deque


class Node:
    def __init__(self, state, parent=None, action=None, path_cost=0):
        self.state = state
        self.parent = parent
        self.action = action
        self.path_cost = path_cost


class Problem:
    def __init__(self, data):
        self.initial_state = data["start"]
        self.goal_states = data["goals"]
        self.graph = data["graph"]

    def is_goal(self, state):
        return state in self.goal_states

    def actions(self, state):
        return self.graph.get(state, [])

    def result(self, state, action):
        return action[0]

    def step_cost(self, state, action):
        return action[1]


def child_node(problem, node, action):
    state = problem.result(node.state, action)
    cost = node.path_cost + problem.step_cost(node.state, action)
    return Node(state, node, action, cost)


def solution(node):
    path = []
    while node is not None:
        path.append(node.state)
        node = node.parent
    path.reverse()
    return path


def BFS(problem):
    node = Node(problem.initial_state)
    if problem.is_goal(node.state):
        steps = [{"expanded": node.state, "added": []}]
        return {"steps": steps, "path": [node.state], "cost": 0}

    frontier = deque([node])
    discovered = {node.state}
    steps = []

    while frontier:
        node = frontier.popleft()
        added = []

        for action in problem.actions(node.state):
            child = child_node(problem, node, action)
            if child.state in discovered:
                continue

            discovered.add(child.state)
            added.append(child.state)

            if problem.is_goal(child.state):
                steps.append({"expanded": node.state, "added": added})
                return {"steps": steps, "path": solution(child), "cost": child.path_cost}

            frontier.append(child)

        steps.append({"expanded": node.state, "added": added})

    return {"steps": steps, "path": [], "cost": None}


def solve(data):
    return BFS(Problem(data))


if __name__ == "__main__":
    data = {
        "start": "0,0",
        "goals": ["2,2"],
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
