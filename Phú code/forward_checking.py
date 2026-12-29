"""Forward Checking cho đồ án Parking Robot.

Mục 4 trong cột Thuật toán 2: xếp xe theo ràng buộc.
Gọi solve(data) với kind = "constraint".
Trả về events và assignment theo contract của bản đồ án đã gửi.

variables: danh sách xe; domains[xe]: các ô xe đó được phép đỗ.
conflicts: các bộ [xe A, ô A, xe B, ô B] không được xảy ra đồng thời.
Hai xe luôn bị cấm đỗ cùng một ô.
Chạy riêng file để xem ví dụ có cắt miền và quay lui.
"""


class Problem:
    def __init__(self, data):
        self.variables = list(data["variables"])
        self.domains = {}
        self.conflicts = data.get("conflicts", [])

        if len(set(self.variables)) != len(self.variables):
            raise ValueError("Mã xe không được trùng nhau.")
        for vehicle in self.variables:
            if vehicle not in data["domains"]:
                raise ValueError("Thiếu miền giá trị của xe " + vehicle)
            self.domains[vehicle] = list(data["domains"][vehicle])

        for conflict in self.conflicts:
            if len(conflict) != 4:
                raise ValueError("Mỗi conflict phải gồm [xe A, ô A, xe B, ô B].")
            a, slot_a, b, slot_b = conflict
            if a not in self.variables or b not in self.variables or a == b:
                raise ValueError("Một conflict phải nói về hai xe khác nhau trong variables.")
            if slot_a not in self.domains[a] or slot_b not in self.domains[b]:
                raise ValueError("Ô trong conflict phải thuộc miền của xe tương ứng.")

    def is_goal(self, assignment):
        return len(assignment) == len(self.variables)

    def is_conflict(self, vehicle_a, slot_a, vehicle_b, slot_b):
        if slot_a == slot_b:
            return True

        # Kiểm tra cả hai thứ tự, vì ràng buộc của một cặp có tính đối xứng.
        for a, sa, b, sb in self.conflicts:
            if (vehicle_a, slot_a, vehicle_b, slot_b) == (a, sa, b, sb):
                return True
            if (vehicle_a, slot_a, vehicle_b, slot_b) == (b, sb, a, sa):
                return True
        return False

    def is_consistent(self, vehicle, slot, assignment):
        for other, other_slot in assignment.items():
            if self.is_conflict(vehicle, slot, other, other_slot):
                return False
        return True


def select_unassigned_variable(problem, assignment):
    # Chọn theo thứ tự đề bài để dễ chạy tay; không thêm MRV hay AC-3.
    for vehicle in problem.variables:
        if vehicle not in assignment:
            return vehicle
    return None


def forward_check(problem, vehicle, slot, assignment, domains, events):
    # Sao chép từng danh sách: nhánh con không làm mất miền của nhánh cha.
    next_domains = {}
    for other in problem.variables:
        next_domains[other] = domains[other].copy()

    # Sau khi gán một xe, loại lựa chọn xung đột của các xe CHƯA gán.
    for other in problem.variables:
        if other in assignment:
            continue

        remaining = []
        for candidate in domains[other]:
            if problem.is_conflict(vehicle, slot, other, candidate):
                events.append({"kind": "prune", "vehicle": other, "slot": candidate})
            else:
                remaining.append(candidate)
        next_domains[other] = remaining

        # Một xe không còn ô hợp lệ: dừng nhánh này để quay lui ngay.
        if not remaining:
            return None

    return next_domains


def recursive_search(problem, assignment, domains, events):
    # 1. Đã gán đủ các xe thì trả về lời giải.
    if problem.is_goal(assignment):
        return assignment.copy()

    # 2. Chọn một xe chưa gán.
    vehicle = select_unassigned_variable(problem, assignment)

    # 3. Thử từng ô còn lại trong miền của xe đó.
    for slot in domains[vehicle]:
        if not problem.is_consistent(vehicle, slot, assignment):
            events.append({"kind": "reject", "vehicle": vehicle, "slot": slot})
            continue

        assignment[vehicle] = slot
        events.append({"kind": "assign", "vehicle": vehicle, "slot": slot})

        # 4. Forward Checking: cắt miền trước khi đi sâu đệ quy.
        next_domains = forward_check(problem, vehicle, slot, assignment, domains, events)

        # 5. Các miền vẫn còn giá trị thì tiếp tục gán xe tiếp theo.
        if next_domains is not None:
            result = recursive_search(problem, assignment, next_domains, events)
            if result is not None:
                return result

        # 6. Nhánh thất bại: bỏ phép gán; miền cũ vẫn nguyên nhờ bản sao.
        del assignment[vehicle]
        events.append({"kind": "backtrack", "vehicle": vehicle, "slot": slot})

    # 7. Đã thử hết ô nhưng không thành công.
    return None


def ForwardChecking(problem):
    events = []
    assignment = recursive_search(problem, {}, problem.domains, events)
    return {"events": events, "assignment": assignment}


def solve(data):
    # Backend gọi hàm này cho mã "forward-checking".
    return ForwardChecking(Problem(data))


if __name__ == "__main__":
    import json

    # Thử V1=P1 sẽ làm V2 hết ô; phải quay lui, chọn V1=P2.
    data = {
        "kind": "constraint",
        "variables": ["V1", "V2", "V3"],
        "domains": {
            "V1": ["P1", "P2"],
            "V2": ["P1"],
            "V3": ["P3", "P4"],
        },
        "conflicts": [["V1", "P2", "V3", "P3"]],
    }
    print(json.dumps(solve(data), ensure_ascii=False, indent=2))
