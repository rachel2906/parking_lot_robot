"""Greedy Best-First Search cho đồ án Parking Robot.

Gọi solve(data) với dữ liệu JSON của bài toán path.
Kết quả gồm steps, path, cost đúng kiểu dữ liệu giao diện đang dùng.
Greedy chọn h nhỏ nhất; path_cost chỉ để báo chi phí đường tìm được.
Greedy không bảo đảm tìm đường có chi phí nhỏ nhất.
Chạy riêng file này để xem ví dụ ở cuối.
"""


class Node:
    def __init__(self, state, parent=None, action=None, path_cost=0, h=0):
        self.state = state
        self.parent = parent
        self.action = action
        self.path_cost = path_cost
        self.h = h


class Problem:
    def __init__(self, data):
        self.initial_state = data["start"]
        self.goal_states = data["goals"]
        self.graph = data["graph"]
        self.heuristic = data.get("heuristic", "manhattan")

    def is_goal(self, state):
        return state in self.goal_states

    def actions(self, state):
        # Một hành động là [ô kế tiếp, chi phí đi tới ô đó].
        return self.graph.get(state, [])

    def result(self, state, action):
        return action[0]

    def step_cost(self, state, action):
        return action[1]

    def h(self, state):
        # Mỗi ô có dạng "x,y"; lấy khoảng cách tới đích gần nhất.
        x, y = map(int, state.split(","))
        best = float("inf")

        for goal in self.goal_states:
            goal_x, goal_y = map(int, goal.split(","))
            dx = abs(x - goal_x)
            dy = abs(y - goal_y)

            # Giữ ba lựa chọn khoảng cách đã có trên giao diện.
            if self.heuristic == "euclidean":
                distance = (dx * dx + dy * dy) ** 0.5
            elif self.heuristic == "chebyshev":
                distance = max(dx, dy)
            else:
                distance = dx + dy

            if distance < best:
                best = distance

        return best


def child_node(problem, node, action):
    state = problem.result(node.state, action)
    cost = node.path_cost + problem.step_cost(node.state, action)
    return Node(state, node, action, cost, problem.h(state))


def solution(node):
    path = []
    while node is not None:
        path.append(node.state)
        node = node.parent
    path.reverse()
    return path


def Greedy(problem):
    # Tạo nút đầu, frontier và explored giống cách học UCS.
    node = Node(problem.initial_state, h=problem.h(problem.initial_state))
    frontier = [node]
    explored = set()
    steps = []

    while frontier:
        # Điểm khác UCS: chọn h nhỏ nhất, không chọn g nhỏ nhất.
        best_index = 0
        for i in range(1, len(frontier)):
            if frontier[i].h < frontier[best_index].h:
                best_index = i
        node = frontier.pop(best_index)

        if problem.is_goal(node.state):
            steps.append({"expanded": node.state, "added": []})
            return {"steps": steps, "path": solution(node), "cost": node.path_cost}

        explored.add(node.state)
        added = []

        for action in problem.actions(node.state):
            child = child_node(problem, node, action)
            if child.state in explored:
                continue

            in_frontier = False
            for waiting_node in frontier:
                if waiting_node.state == child.state:
                    in_frontier = True
                    break

            # Cùng trạng thái thì h không đổi; giữ nút gặp đầu tiên.
            if not in_frontier:
                frontier.append(child)
                added.append(child.state)

        steps.append({"expanded": node.state, "added": added})

    return {"steps": steps, "path": [], "cost": None}


def solve(data):
    # Backend gọi hàm này cho mã thuật toán "greedy".
    # heuristicWeight chỉ dành cho A*, nên Greedy không sử dụng.
    return Greedy(Problem(data))


if __name__ == "__main__":
    import json

    # Cùng ví dụ với UCS: Greedy chọn đường gần đích trước, chi phí là 6.
    data = {
        "kind": "path",
        "start": "0,0",
        "goals": ["2,0"],
        "heuristic": "manhattan",
        "heuristicWeight": 1,
        "graph": {
            "0,0": [["1,0", 5], ["0,1", 1]],
            "1,0": [["2,0", 1]],
            "0,1": [["1,1", 1]],
            "1,1": [["2,1", 1]],
            "2,1": [["2,0", 1]],
            "2,0": [],
        },
    }
    print(json.dumps(solve(data), ensure_ascii=False, indent=2))
