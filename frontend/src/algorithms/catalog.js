export const FUNCTIONS = [
  {
    id: "scan",
    name: "Dò tìm chỗ trống cơ bản",
    title: "Tìm chỗ đỗ",
    group: "Uninformed Search",
    problemKind: "path",
    summary:
      "Robot chưa biết chỗ trống nằm đâu, nên mở rộng dần từ cổng vào cho tới khi gặp.",
    input: "Bản đồ, cổng vào và các ô còn trống.",
    rule: "Lần lượt mở rộng các ô kề, không biết trước đích ở hướng nào.",
    output: "Ô trống gặp đầu tiên và đường đi tới ô đó.",
    algorithms: [
      { id: "bfs", name: "BFS", trait: "Duyệt theo từng lớp, ít bước nhất" },
      { id: "dfs", name: "DFS", trait: "Đi sâu một nhánh rồi mới quay lại" },
      { id: "ucs", name: "UCS", trait: "Luôn mở ô có chi phí thấp nhất" },
    ],
  },
  {
    id: "guide",
    name: "Dẫn đường tối ưu đến ô đỗ",
    title: "Dẫn đường",
    group: "Informed Search",
    problemKind: "path",
    summary:
      "Đã biết ô đích, robot dùng khoảng cách ước lượng để bớt phải duyệt.",
    input: "Bản đồ, điểm bắt đầu và ô đích đã biết.",
    rule: "Ưu tiên mở rộng ô có ước lượng tới đích nhỏ nhất theo heuristic.",
    output: "Đường đi, số bước và tổng chi phí.",
    algorithms: [
      { id: "a-star", name: "A*", trait: "Chi phí đã đi cộng ước lượng" },
      {
        id: "greedy",
        name: "Greedy Best-First",
        trait: "Chỉ nhìn ước lượng, nhanh nhưng dễ vòng",
      },
    ],
  },
  {
    id: "arrange",
    name: "Tối ưu hóa sắp xếp và giảm ùn tắc",
    title: "Giảm ùn tắc",
    group: "Local Search",
    problemKind: "assignment",
    summary:
      "Nhiều xe vào cùng lúc. Đổi dần chỗ của từng xe để bớt đường đi và bớt dồn vào một lối.",
    input: "Số xe vào, các ô trống và chi phí tới từng ô.",
    rule: "Mỗi lượt đổi ô của một xe rồi so tổng chi phí trước và sau.",
    output: "Phương án xếp có tổng chi phí thấp nhất tìm được.",
    algorithms: [
      {
        id: "hill-climbing",
        name: "Hill Climbing",
        trait: "Chỉ nhận thay đổi tốt hơn",
      },
      {
        id: "simulated-annealing",
        name: "Simulated Annealing",
        trait: "Đôi lúc nhận bước xấu để thoát bế tắc",
      },
    ],
  },
  {
    id: "allocate",
    name: "Phân bổ chỗ đỗ theo điều kiện ràng buộc",
    title: "Xếp theo yêu cầu",
    group: "Constraint Satisfaction",
    problemKind: "constraint",
    summary:
      "Xe tải cần ô lớn, xe điện cần ô sạc, xe ưu tiên cần ô gần cổng ra. Hai xe tải không đỗ sát nhau.",
    input: "Danh sách xe với kích thước, sạc, ưu tiên và cổng ra.",
    rule: "Gán từng xe vào một ô, ô nào phạm ràng buộc thì loại hoặc quay lui.",
    output: "Mỗi xe một ô hợp lệ, hoặc lý do không xếp được.",
    algorithms: [
      {
        id: "backtracking",
        name: "Backtracking",
        trait: "Gán lần lượt, sai thì quay lui",
      },
      {
        id: "forward-checking",
        name: "Forward Checking",
        trait: "Gán xong loại ngay ô không còn hợp lệ",
      },
    ],
  },
  {
    id: "adapt",
    name: "Điều hướng thích ứng và xử lý sự cố động",
    title: "Xử lý sự cố",
    group: "Complex Environment",
    problemKind: "online",
    summary:
      "Robot chỉ thấy vật cản trong tầm cảm biến. Gặp lối bị chặn thì tìm đường khác ngay.",
    input: "Bản đồ ban đầu, đích và các sự cố chưa biết trước.",
    rule: "Vừa đi vừa quan sát quanh mình, gặp vật cản thì tính lại đường.",
    output: "Đường thực tế đã đi và số lần đổi đường.",
    algorithms: [
      {
        id: "online-lrta",
        name: "Online Search (LRTA*)",
        trait: "Đi một bước, học một bước",
      },
      {
        id: "d-star-lite",
        name: "D* Lite",
        trait: "Chỉ sửa phần kế hoạch bị ảnh hưởng",
      },
      {
        id: "replan-a-star",
        name: "A* tính lại từ đầu",
        trait: "Bị chặn thì chạy lại cả A*",
      },
    ],
  },
  {
    id: "negotiate",
    name: "Điều phối xung đột và tranh chấp lối đi",
    title: "Đấu trí lối hẹp",
    group: "Adversarial Search",
    problemKind: "game",
    summary:
      "R1 và R2 cùng cần một lối chỉ đủ một xe. R2 chỉ lo cho mình, R1 phải tính trước nước đi của R2.",
    input: "Đường đi của hai robot và đoạn lối hẹp dùng chung.",
    rule: "R1 chọn nước đi tốt nhất, giả sử R2 luôn chọn nước bất lợi nhất cho R1.",
    output: "Chuỗi nước đi hoặc nhường của hai robot.",
    algorithms: [
      {
        id: "minimax",
        name: "Minimax",
        trait: "Xét hết các nước đi của hai bên",
      },
      {
        id: "alpha-beta",
        name: "Alpha-Beta",
        trait: "Cùng kết quả, bỏ qua nhánh vô ích",
      },
    ],
  },
]

export function findFunction(functionId) {
  const found = FUNCTIONS.find(({ id }) => id === functionId)
  if (!found) throw new Error(`Không có chức năng ${functionId}`)
  return found
}

export const MAIN_FUNCTIONS = FUNCTIONS.filter(({ id }) => id !== "negotiate")

const ALGORITHMS = FUNCTIONS.flatMap(({ algorithms }) => algorithms)

export function algorithmName(algorithm) {
  return ALGORITHMS.find(({ id }) => id === algorithm)?.name ?? algorithm
}
