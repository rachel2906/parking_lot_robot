export const TERMS = {
  explored:
    "Số ô khác nhau mà thuật toán đã xét tới. Với BFS, DFS, UCS, Greedy và A*, tính cả ô còn nằm trong hàng chờ.",
  expanded:
    "Số lượt lấy một ô ra để xét các ô kề. Khi phải tính lại đường, một ô có thể được mở rộng nhiều lần.",
  length: "Số ô robot phải đi qua. Mỗi ô tính là 1 bước.",
  cost: "Tổng trọng số của các ô trên đường. Ô thường tốn 1, ô lối hẹp tốn nhiều hơn, nên chi phí có thể lớn hơn số bước.",
  time: "Thời gian chạy thật của thuật toán trên máy này, không tính thời gian phát mô phỏng.",
  heuristic:
    "Cách ước lượng quãng đường còn lại tới đích. Manhattan đếm ô ngang cộng dọc, Euclid đo đường chim bay, Chebyshev lấy chiều dài hơn.",
  weight:
    "Nhân ước lượng với một hệ số. Bằng 0 thì A* thành UCS, bằng 1 là A* chuẩn, lớn hơn 1 chạy nhanh hơn nhưng có thể không còn đường rẻ nhất.",
  narrowCost:
    "Chi phí khi đi qua một ô lối hẹp. Càng cao robot càng tránh lối hẹp.",
  jam: "Hai xe đỗ trong cùng một lối tính là một cặp dồn lối.",
  jamPenalty:
    "Điểm phạt cộng vào tổng chi phí cho mỗi cặp xe dồn vào cùng một lối.",
  swarmCost: "Tổng quãng đường của mọi xe cộng điểm phạt dồn lối.",
  temperature:
    "Nhiệt độ ban đầu của Simulated Annealing. Càng cao càng dễ nhận phương án xấu ở giai đoạn đầu.",
  cooling: "Sau mỗi vòng, nhiệt độ được nhân với hệ số này.",
  iterations: "Số lần Simulated Annealing thử đổi chỗ.",
  sensor: "Robot chỉ phát hiện vật cản trong khoảng cách này, tính theo số ô.",
  depth: "Số nước đi mà Minimax và Alpha-Beta nhìn trước.",
  attempt: "Số lần thử đặt một xe vào một ô.",
  backtrack: "Số lần phải bỏ một xe đã xếp để thử ô khác.",
  prune: "Số lựa chọn bị loại trước khi thử vì chắc chắn vi phạm ràng buộc.",
  position: "Số tình huống của hai robot đã được chấm điểm.",
  cutoff: "Số nhánh Alpha-Beta bỏ qua vì không thể tốt hơn nhánh đã xét.",
  replan: "Số lần robot phải tính lại đường vì đường cũ không dùng được.",
  conflict:
    "Số lần hai robot sắp vào cùng một ô, đối đầu trong lối hẹp hoặc cùng muốn một ô đỗ.",
  arbitration: "Cách chọn robot đi trước khi hai robot đối đầu trong lối hẹp.",
  replanner:
    "Thuật toán tính đường cho từng robot khi nhận việc hoặc khi bản đồ thay đổi. Khi cần nhường nhau, hệ thống dùng A* có thêm chiều thời gian.",
}
