"""UCS cho đồ án Parking Robot.

Gọi solve(data) với dữ liệu JSON của bài toán path.
Kết quả gồm steps, path, cost đúng kiểu dữ liệu giao diện đang dùng.
Chi phí các cạnh phải không âm. Đường một chiều và vật cản đã nằm trong graph.
Chạy riêng file này để xem ví dụ ở cuối.
"""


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
        # Một hành động là [ô kế tiếp, chi phí đi tới ô đó].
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


def UCS(problem):
    # 1. Tạo nút đầu, g = 0.
    node = Node(problem.initial_state)

    # 2. Frontier lưu các nút đang chờ xét.
    frontier = [node]

    # 3. Explored lưu trạng thái đã xét; steps dùng để giao diện tô màu.
    explored = set()
    steps = []

    # 4. Tiếp tục khi frontier còn nút.
    while frontier:
        # 5. Tìm và lấy nút có tổng chi phí nhỏ nhất.
        best_index = 0
        for i in range(1, len(frontier)):
            if frontier[i].path_cost < frontier[best_index].path_cost:
                best_index = i
        node = frontier.pop(best_index)

        # 6. Kiểm tra đích sau khi lấy nút ra, không kiểm tra lúc sinh con.
        if problem.is_goal(node.state):
            steps.append({"expanded": node.state, "added": []})
            return {"steps": steps, "path": solution(node), "cost": node.path_cost}

        # 7. Ghi nhận trạng thái đã xét.
        explored.add(node.state)
        added = []

        # 8. Sinh con và cập nhật frontier.
        for action in problem.actions(node.state):
            child = child_node(problem, node, action)
            if child.state in explored:
                continue

            old_index = -1
            for i in range(len(frontier)):
                if frontier[i].state == child.state:
                    old_index = i
                    break

            if old_index == -1:
                frontier.append(child)
                added.append(child.state)
            elif child.path_cost < frontier[old_index].path_cost:
                # Cùng trạng thái nhưng đường mới rẻ hơn: thay nút cũ.
                frontier[old_index] = child

        steps.append({"expanded": node.state, "added": added})

    # 9. Hết nút nhưng chưa tới đích.
    return {"steps": steps, "path": [], "cost": None}


def solve(data):
    # Backend gọi hàm này cho mã thuật toán "ucs".
    return UCS(Problem(data))


if __name__ == "__main__":
    import json

    # Ví dụ: đi thẳng tốn 6; đi vòng tốn 4. UCS chọn đường tốn 4.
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
