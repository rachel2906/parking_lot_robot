# Robot tìm kiếm và quản lý bãi đỗ xe

Giao diện mô phỏng cho đồ án AI: bãi xe sửa được, đội robot tự nhường nhau, 6 nhóm thuật toán, 6 kịch bản mẫu.

## Chạy

Cần Node.js 22 trở lên.

```bash
cd frontend
npm install
npm run dev
```

Mở địa chỉ hiện trong terminal, thường là http://localhost:5173. Bản một file `smart_parking_robot_v3.html` mở thẳng bằng trình duyệt, không cần cài gì và không cần mạng.

| Lệnh | Việc |
|---|---|
| `npm run build` | Build bản chạy thật |
| `npm run lint` | Kiểm tra code |
| `npm test` | Chạy test |

## Màn hình

| Khu vực | Làm được gì |
|---|---|
| Thanh trên | 5 chức năng, Robot Manager, so sánh thuật toán, lịch sử |
| Cột trái | Kịch bản mẫu và ngẫu nhiên, điểm đầu, điểm đích, bật tắt cổng, Map Editor, sự cố, danh sách xe |
| Bản đồ | Xem mô phỏng, bấm để chọn, kéo để dời xe, vật cản, robot, điểm đích |
| Cột phải | Tab Thuật toán và Kết quả, hoặc Robot Manager |

Minimax và Alpha-Beta nằm trong Robot Manager: chế độ "Đấu trí lối hẹp", và lựa chọn phân xử lối hẹp của đội robot.

## Phần nào của nhóm, phần nào có sẵn

`frontend/src/solver/demo/` là bản chạy thử viết bằng JavaScript, để giao diện hoạt động khi chưa có Python. **Thuật toán nộp bài là phần Python của nhóm.**

Khi Python báo đã có một thuật toán, giao diện tự dùng Python cho thuật toán đó và gắn nhãn "Python" bên cạnh tên. Các thuật toán còn lại vẫn dùng bản chạy thử, nên nhóm có thể thay từng cái một. Đội robot trong Robot Manager luôn dùng bản chạy thử vì phải tính lại ở từng nhịp.

Để nối Python, tạo file `frontend/.env.local`:

```
VITE_API_URL=http://localhost:8000
```

Định dạng dữ liệu nằm ở `contract/CONTRACT.md`.

## Bản đồ là dữ liệu

`LotMap` gồm các hàng ký tự, danh sách ô đỗ và danh sách cổng. Mọi thuật toán nhận đồ thị dựng từ cùng một `LotMap`.

| Ký tự | Nghĩa |
|---|---|
| `.` | Đường hai chiều |
| `=` | Lối hẹp hai chiều, chi phí cao hơn |
| `<` `>` `^` `v` | Đường một chiều |
| `P` `x` | Nửa trước và nửa sau của ô đỗ |
| `#` `W` | Đảo cỏ, tường |

## Đội robot nhường nhau thế nào

Mỗi nhịp, `frontend/src/robots/step.js` làm lần lượt: áp dụng sự cố, đón hoặc trả xe, giao việc, điều phối, di chuyển.

1. Mỗi robot tính đường riêng bằng A*, D* Lite hoặc LRTA*.
2. `coordinate.js` xếp robot theo mức ưu tiên và dò trước 40 nhịp.
3. Robot ưu tiên thấp hơn tính lại bằng A* có thêm chiều thời gian, nên có thể chờ, né hoặc đi đường khác.
4. Robot chỉ vào một ô khi ô đó đã trống từ nhịp trước. Luật này nằm ở bước di chuyển, nên dù kế hoạch sai thì hai robot vẫn không vào chung ô.

## Cấu trúc `frontend/src`

| Thư mục | Nội dung |
|---|---|
| `lot/` | Bản đồ, ô đỗ, cổng, kịch bản, luật ghép xe với ô, sửa và lưu bản đồ |
| `algorithms/` | Danh sách chức năng, thiết lập, giải thích thuật ngữ |
| `solver/` | Định dạng dữ liệu, gọi Python, kiểm tra kết quả, bản chạy thử |
| `simulation/` | Dựng bài toán từ tình huống, chuyển kết quả thành chuyển động |
| `robots/` | Đội robot: nhiệm vụ, điều phối, sự cố |
| `history/` | Lịch sử mô phỏng và CSV |
| `scene/` | Vẽ bãi xe, xe, robot, vật cản |
| `panels/` | Các bảng điều khiển |

## Giới hạn

- Ô đỗ nằm ngang, dài 2 ô. Cổng nằm ở mép trái hoặc mép phải.
- Tối đa 8 robot và 8 xe cần xếp chỗ.
- Robot đang dẫn xe không quay đầu tại chỗ được, nên không đỗ vào ô ở ngõ cụt.
- "Chạy lại" trong lịch sử dùng cấu hình lúc bấm Start, không phát lại các thao tác thêm robot hoặc giao việc giữa chừng.

## Nguồn sử dụng

- shadcn/ui, giấy phép MIT: các thành phần trong `components/ui`. Bản giấy phép ở `frontend/licenses/shadcn-ui.md`.
- Phông chữ Overpass, giấy phép SIL Open Font License, qua gói `@fontsource-variable/overpass`.
- Lucide, Radix UI, Sonner, Tailwind CSS: thư viện npm.
- Hình bãi xe, xe, robot và vật cản được vẽ bằng SVG trong `scene/`.
