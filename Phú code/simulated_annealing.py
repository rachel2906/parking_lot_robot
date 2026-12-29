"""Simulated Annealing cho đồ án Parking Robot.

Mục 3 trong cột Thuật toán 2: phân xe vào ô đỗ để giảm chi phí và ùn tắc.
Gọi solve(data) với kind = "assignment".
Trả về history và evaluations theo contract của bản đồ án đã gửi.

Chi phí = tổng distance[xe][ô] + jamPenalty * số cặp xe chung lối.
distance do phía tạo bài toán tính sẵn; không gán lại chi phí 2/3 ở đây.
Chỉ dùng thư viện chuẩn Python. Chạy riêng file để xem ví dụ cuối file.
"""

import math
import random


class Problem:
    def __init__(self, data):
        self.vehicles = list(data["vehicles"])
        self.slots = list(data["slots"])
        self.distance = data["distance"]
        self.aisle = data["aisle"]
        self.jam_penalty = data.get("jamPenalty", 10)
        self.seed = data.get("seed", 1)
        self.start_temperature = data.get("startTemperature", 16)
        self.cooling = data.get("cooling", 0.95)
        self.iterations = data.get("iterations", 200)
        self.validate()

    def validate(self):
        if len(set(self.vehicles)) != len(self.vehicles):
            raise ValueError("Mã xe không được trùng nhau.")
        if len(set(self.slots)) != len(self.slots):
            raise ValueError("Mã ô đỗ không được trùng nhau.")
        if len(self.slots) < len(self.vehicles):
            raise ValueError("Không đủ ô đỗ cho tất cả xe.")
        if not math.isfinite(self.start_temperature) or self.start_temperature < 0:
            raise ValueError("Nhiệt độ ban đầu phải hữu hạn và không âm.")
        if not 0 < self.cooling <= 1:
            raise ValueError("cooling phải lớn hơn 0 và không vượt quá 1.")
        if not isinstance(self.iterations, int) or self.iterations < 0:
            raise ValueError("iterations phải là số nguyên không âm.")
        if not math.isfinite(self.jam_penalty) or self.jam_penalty < 0:
            raise ValueError("jamPenalty phải hữu hạn và không âm.")

        # Contract gửi các ô mà mọi xe đều tới được, kèm chi phí hữu hạn.
        for slot in self.slots:
            if slot not in self.aisle:
                raise ValueError("Thiếu thông tin lối vào cho ô " + slot)
        for vehicle in self.vehicles:
            for slot in self.slots:
                cost = self.distance.get(vehicle, {}).get(slot)
                if cost is None or not math.isfinite(cost) or cost < 0:
                    raise ValueError("Thiếu hoặc sai chi phí: " + vehicle + " -> " + slot)

    def initial_state(self):
        # Giống cách khởi tạo trên web: lần lượt chọn ô gần nhất còn trống.
        assignment = {}
        available = self.slots.copy()
        for vehicle in self.vehicles:
            best_slot = available[0]
            for slot in available:
                if self.distance[vehicle][slot] < self.distance[vehicle][best_slot]:
                    best_slot = slot
            assignment[vehicle] = best_slot
            available.remove(best_slot)
        return assignment

    def cost(self, assignment):
        total_distance = 0
        jam_pairs = 0

        for vehicle in self.vehicles:
            total_distance += self.distance[vehicle][assignment[vehicle]]

        # Mỗi cặp xe cùng lối chỉ bị tính một lần.
        for i in range(len(self.vehicles)):
            for j in range(i + 1, len(self.vehicles)):
                slot_a = assignment[self.vehicles[i]]
                slot_b = assignment[self.vehicles[j]]
                if self.aisle[slot_a] == self.aisle[slot_b]:
                    jam_pairs += 1

        return total_distance + self.jam_penalty * jam_pairs

    def random_neighbor(self, current, rng):
        if not self.vehicles or len(self.slots) < 2:
            return None

        vehicle = rng.choice(self.vehicles)
        candidates = []
        for slot in self.slots:
            if slot != current[vehicle]:
                candidates.append(slot)
        new_slot = rng.choice(candidates)

        neighbor = current.copy()
        # Ô trống: chuyển một xe. Ô đã có xe: đổi chỗ hai xe.
        # Vì vậy không có hai xe cùng ô, kể cả khi số xe bằng số ô.
        for other in self.vehicles:
            if current[other] == new_slot:
                neighbor[other] = current[vehicle]
                break
        neighbor[vehicle] = new_slot
        return neighbor


def SimulatedAnnealing(problem):
    rng = random.Random(problem.seed)

    # 1. Khởi tạo phương án và nhiệt độ.
    current = problem.initial_state()
    current_cost = problem.cost(current)
    temperature = problem.start_temperature
    history = [{"assignment": current.copy(), "cost": current_cost}]
    evaluations = 1

    # Ghi nhớ phương án tốt nhất để giao diện chọn ở cuối.
    best = current.copy()
    best_cost = current_cost

    for _ in range(problem.iterations):
        # 2. Dừng khi nhiệt độ bằng 0 hoặc đã hết số vòng cho phép.
        if temperature <= 0:
            break

        # 3. Lấy ngẫu nhiên MỘT phương án lân cận.
        neighbor = problem.random_neighbor(current, rng)
        if neighbor is None:
            break
        neighbor_cost = problem.cost(neighbor)
        evaluations += 1

        # 4. Slide dùng VALUE càng lớn càng tốt. Ở đây VALUE = -cost.
        # delta = VALUE(neighbor) - VALUE(current) = cost(current) - cost(neighbor).
        delta = current_cost - neighbor_cost

        # 5. Tốt hơn thì nhận; xấu hơn có thể vẫn nhận theo xác suất.
        if delta > 0:
            accept = True
        else:
            probability = math.exp(delta / temperature)
            random_ratio = rng.random()
            accept = random_ratio < probability

        if accept:
            current = neighbor
            current_cost = neighbor_cost
            history.append({"assignment": current.copy(), "cost": current_cost})
            if current_cost < best_cost:
                best = current.copy()
                best_cost = current_cost

        # 6. Giảm nhiệt sau MỖI lần thử, kể cả khi từ chối phương án mới.
        temperature *= problem.cooling

    # Phần mở rộng phục vụ web: chọn phương án tốt nhất đã gặp.
    # Đây là lựa chọn cuối, không phải một bước chuyển lân cận mới.
    if current != best:
        history.append({"assignment": best.copy(), "cost": best_cost})

    # Không bảo đảm đạt tối ưu toàn cục sau một số vòng hữu hạn.
    return {"history": history, "evaluations": evaluations}


def solve(data):
    # Backend gọi hàm này cho mã "simulated-annealing".
    return SimulatedAnnealing(Problem(data))


if __name__ == "__main__":
    import json

    data = {
        "kind": "assignment",
        "vehicles": ["V1", "V2", "V3"],
        "slots": ["P1", "P2", "P3", "P4", "P5"],
        "distance": {
            "V1": {"P1": 4, "P2": 6, "P3": 8, "P4": 10, "P5": 12},
            "V2": {"P1": 6, "P2": 4, "P3": 10, "P4": 8, "P5": 10},
            "V3": {"P1": 8, "P2": 6, "P3": 4, "P4": 6, "P5": 8},
        },
        "aisle": {"P1": "L1", "P2": "L1", "P3": "L1", "P4": "L2", "P5": "L3"},
        "jamPenalty": 10,
        "seed": 7,
        "startTemperature": 16,
        "cooling": 0.95,
        "iterations": 100,
    }
    print(json.dumps(solve(data), ensure_ascii=False, indent=2))
