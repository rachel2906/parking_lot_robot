# Dữ liệu giữa giao diện và Python

Giao diện lo bản đồ, luật giao thông và chuyển động. Python chỉ nhận một bài toán, chạy thuật toán và trả kết quả.

## Hai endpoint

### `GET /algorithms`

Danh sách mã thuật toán Python đã chạy được.

```json
["bfs", "dfs"]
```

### `POST /solve/{mã thuật toán}`

Thân request là bài toán, response là kết quả. Có thể thêm `computeMs` vào kết quả để hiện thời gian tính. Server cần cho phép CORS từ http://localhost:5173.

| Chức năng | Mã thuật toán | Loại bài toán |
|---|---|---|
| 1. Dò tìm chỗ trống | `bfs`, `dfs`, `ucs` | `path` |
| 2. Dẫn đường tối ưu | `a-star`, `greedy` | `path` |
| 3. Sắp xếp, giảm ùn tắc | `hill-climbing`, `simulated-annealing` | `assignment` |
| 4. Phân bổ theo ràng buộc | `backtracking`, `forward-checking` | `constraint` |
| 5. Xử lý sự cố động | `online-lrta`, `d-star-lite`, `replan-a-star` | `online` |
| 6. Tranh chấp lối đi | `minimax`, `alpha-beta` | `game` |

Mỗi ô là một chuỗi `"x,y"`, gốc ở góc trên bên trái, tính từ 0.

## `path`

```json
{
  "kind": "path",
  "start": "0,1",
  "goals": ["5,5"],
  "heuristic": "manhattan",
  "heuristicWeight": 1,
  "graph": { "0,1": [["1,1", 1]], "1,1": [["2,1", 1], ["1,0", 1]] }
}
```

- `graph[ô]` là danh sách `[ô kề, chi phí]`. Đường một chiều, vật cản và ô đỗ đã được xử lý sẵn, thuật toán không cần biết luật bản đồ.
- Vào ô lối hẹp mặc định tốn 3, các ô khác tốn 1. Người dùng đổi được chi phí lối hẹp, nên hãy đọc chi phí từ `graph`.
- `goals` có nhiều ô khi tìm chỗ trống bất kỳ. Tới ô nào trong đó cũng được.
- `heuristic` là `manhattan`, `euclidean` hoặc `chebyshev`, tính từ tọa độ trong chuỗi `"x,y"`. `heuristicWeight` nhân với ước lượng, chỉ `a-star` dùng.

```json
{
  "steps": [{ "expanded": "0,1", "added": ["1,1"] }],
  "path": ["0,1", "1,1"],
  "cost": 1
}
```

- `steps`: mỗi bước lấy ô nào ra khỏi frontier và thêm ô nào vào. Giao diện dùng để tô màu.
- Không có đường thì trả `path` rỗng và `cost` là `null`.

## `assignment`

| Trường nhận | Ý nghĩa |
|---|---|
| `vehicles`, `slots` | Các xe và các ô còn trống |
| `distance[xe][ô]` | Chi phí đường đi từ cổng của xe tới ô |
| `aisle[ô]` | Lối vào của ô |
| `jamPenalty` | Phạt cho mỗi cặp xe dùng chung lối |
| `seed` | Hạt giống ngẫu nhiên |
| `startTemperature`, `cooling`, `iterations` | Nhiệt độ đầu, hệ số làm nguội và số vòng của Simulated Annealing |

Chi phí = tổng `distance` + `jamPenalty` × số cặp xe chung lối.

Trả về `history`: danh sách `{ "assignment": { "V1": "P14" }, "cost": 94 }`. Phần tử đầu là phương án ban đầu, phần tử cuối là phương án chọn. Có thể thêm `evaluations`: số phương án đã tính chi phí.

## `constraint`

| Trường nhận | Ý nghĩa |
|---|---|
| `variables` | Các xe |
| `domains[xe]` | Các ô xe đó được phép vào |
| `conflicts` | Các bộ `[xe A, ô A, xe B, ô B]` không được xảy ra cùng lúc |

Ngoài `conflicts`, hai xe không được vào cùng một ô.

Trả về `events` và `assignment` (hoặc `null` nếu không có cách xếp). Mỗi event là `{ "kind", "vehicle", "slot" }`, với `kind` là `assign`, `reject`, `prune` hoặc `backtrack`.

## `online`

Giống `path` nhưng `graph` chưa biết vật cản. `hiddenObstacles` là các ô bị chặn, chỉ được dùng khi khoảng cách Manhattan tới robot không quá `sensorRadius`.

`appearsAt[ô]` là bước mà vật cản bắt đầu xuất hiện. Không có trong bảng nghĩa là có từ đầu. Bước thứ `k` của `steps` chỉ được thấy vật cản có `appearsAt` nhỏ hơn hoặc bằng `k`, và bỏ qua vật cản trùng ô robot đang đứng.

Khi ô đích bị chiếm hoặc cổng đích đóng giữa đường, giao diện gửi một bài toán `online` mới, bắt đầu từ ô robot đang đứng.

Trả về `reached` và `steps`, mỗi bước gồm:

| Trường | Ý nghĩa |
|---|---|
| `node` | Ô robot đang đứng |
| `discovered` | Vật cản vừa thấy ở bước này |
| `expanded` | Các ô thuật toán tính lại ở bước này |
| `plan` | Đường dự kiến từ ô hiện tại |

## `game`

| Trường nhận | Ý nghĩa |
|---|---|
| `robotRoute`, `rivalRoute` | Đường đi của R1 và R2. Ô đầu lặp lại nghĩa là xe chờ ở cổng |
| `narrow` | Các ô lối hẹp |
| `depth` | Độ sâu tìm kiếm |

Mỗi lượt R1 đi trước, rồi tới R2. Nước đi là `advance` (tiến một ô) hoặc `wait` (đứng yên). R2 luôn tiến nếu ô trước mặt trống.

Trả về `turns`, mỗi lượt gồm `robotMove`, `rivalMove`, `scores` (điểm từng nước của R1), `nodes` và `pruned`.

## Kiểm tra kết quả

Giao diện kiểm tra kết quả từ Python và báo lỗi cụ thể, ví dụ `không có lối đi từ 3,1 sang 5,1`. Kết quả sai sẽ không được phát.
