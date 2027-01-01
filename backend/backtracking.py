class Problem:
    def __init__(self, data):
        self.variables = data["variables"]
        self.domains = data["domains"]
        self.conflicts = data["conflicts"]

    def is_complete(self, assignment):
        return len(assignment) == len(self.variables)

    def is_conflict(self, vehicle_a, slot_a, vehicle_b, slot_b):
        if slot_a == slot_b:
            return True
        if [vehicle_a, slot_a, vehicle_b, slot_b] in self.conflicts:
            return True
        return [vehicle_b, slot_b, vehicle_a, slot_a] in self.conflicts

    def is_consistent(self, vehicle, slot, assignment):
        for other, other_slot in assignment.items():
            if self.is_conflict(vehicle, slot, other, other_slot):
                return False
        return True


def select_unassigned_variable(problem, assignment):
    for vehicle in problem.variables:
        if vehicle not in assignment:
            return vehicle


def order_domain_values(problem, vehicle):
    return problem.domains[vehicle]


def BACKTRACK(assignment, problem, events):
    if problem.is_complete(assignment):
        return assignment

    vehicle = select_unassigned_variable(problem, assignment)

    for slot in order_domain_values(problem, vehicle):
        if problem.is_consistent(vehicle, slot, assignment):
            assignment[vehicle] = slot
            events.append({"kind": "assign", "vehicle": vehicle, "slot": slot})

            result = BACKTRACK(assignment, problem, events)
            if result is not None:
                return result

            del assignment[vehicle]
            events.append({"kind": "backtrack", "vehicle": vehicle, "slot": slot})
        else:
            events.append({"kind": "reject", "vehicle": vehicle, "slot": slot})

    return None


def BACKTRACKING_SEARCH(problem):
    events = []
    assignment = BACKTRACK({}, problem, events)
    return {"events": events, "assignment": assignment}


def solve(data):
    return BACKTRACKING_SEARCH(Problem(data))


if __name__ == "__main__":
    data = {
        "variables": ["V1", "V2", "V3"],
        "domains": {
            "V1": ["P1", "P2"],
            "V2": ["P1"],
            "V3": ["P3", "P4"],
        },
        "conflicts": [["V1", "P2", "V3", "P3"]],
    }
    result = solve(data)
    for event in result["events"]:
        print(event["kind"], event["vehicle"], event["slot"])
    print("assignment:", result["assignment"])
