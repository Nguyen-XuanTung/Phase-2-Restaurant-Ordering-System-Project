# Phương pháp đo và đối chứng hiệu năng ByteMe

Tài liệu này mô tả quy trình benchmark cố định trên Kaggle CPU dùng để đánh giá trước và sau cải tiến giữa Phase 1 (`p1-frozen-for-phase2`) và Phase 2 theo yêu cầu tại [đề bài môn học](../2026.md). Không sử dụng số liệu đo cục bộ trên máy cá nhân để trộn vào bảng so sánh chính thức nhằm bảo đảm duy nhất một cấu hình phần cứng cố định.

---

## 1. Mục tiêu và nguyên tắc thực nghiệm

1. **Một phần cứng cố định duy nhất:** Cả Phase 1 và Phase 2 đều được chạy tuần tự trong cùng một phiên notebook trên máy ảo **Kaggle CPU** (`Intel(R) Xeon(R) CPU @ 2.20GHz`, 4 vCPU, ~31.35 GiB RAM, Ubuntu `24.04.5 LTS`), sử dụng `enable_gpu=false`, `enable_tpu=false`.
2. **Đóng gói từ mã nguồn sạch:** Không tái sử dụng JAR cũ. Cả hai tệp JAR được đóng gói lại qua [prepare-kaggle-dataset.py](../../scripts/prepare-kaggle-dataset.py) (Phase 1 build từ git worktree của commit `510f6415b6af535ceec77213f0b0c7d5082123f7`; Phase 2 build với `mvnw clean package -DskipTests` trên mã nguồn mới nhất tại nhánh `TungBeng`) và ghi vào `dataset_build_info.json` kèm `SHA256SUMS.txt`.
3. **Đồng nhất cấu hình môi trường cho cả hai pha:**
   - Java và JVM flags: OpenJDK `21.0.13.1`, `-Xms2g -Xmx6g`.
   - Cơ sở dữ liệu: MySQL `8.0.46` (từ apt Ubuntu 24.04 vì repo chuẩn chưa có gói 8.4; sự khác biệt với MySQL 8.4 trong Testcontainers/Docker được ghi nhận công khai), `REPEATABLE-READ`, `innodb_lock_wait_timeout = 50`, `max_connections = 151`.
   - Pool, web server và bảo mật: HikariCP `50`, Tomcat max threads `200`, `spring.jpa.open-in-view=false`, BCrypt cost `10`. Riêng giới hạn tốc độ đăng nhập trên đường benchmark đặt `1,000,000` req / `900s` để kịch bản `B0`/`B3` có thể lặp đăng nhập nhiều lần từ một địa chỉ loopback mà không bị chặn 429 (khác với mặc định sản phẩm dùng cho test bảo mật).
   - Công cụ tải và dữ liệu gốc: k6 `v0.56.0`, cùng tập script `B0` đến `B7`, cùng dữ liệu khởi tạo `seed.sql` và cùng quy trình đặt lại CSDL [reset-db.sql](../../scripts/reset-db.sql) (xem [quy trình reset DB](database-reset-procedure.md)).

---

## 2. Danh mục kịch bản `B0` đến `B7`

| Kịch bản | Mục tiêu kiểm chứng | VUs & Thời lượng | Ngưỡng k6 (`thresholds`) | Cơ chế kiểm tra dữ liệu |
|---|---|---|---|---|
| **B0** | Kịch bản lịch sử tổng hợp (có bước đăng nhập BCrypt ở mỗi iteration) | 500 VUs, 3m | `p(95) < 500 ms`, `p(99) < 1200 ms`, `fail < 1%` | Log forensics server |
| **B1** | Đọc thực đơn `GET /api/foods` | 300 VUs, 80s | `p(95) < 100 ms`, `p(99) < 300 ms`, `fail < 1%` | Log forensics server |
| **B2** | Tìm kiếm món `GET /api/foods/search` | 200 VUs, 60s | `p(95) < 150 ms`, `p(99) < 300 ms`, `fail < 1%` | Log forensics server |
| **B3** | Đăng nhập BCrypt cost 10 `POST /api/auth/token` | 50 VUs, 60s | `p(95) < 1500 ms`, `p(99) < 2500 ms`, `fail < 1%` | Log forensics server |
| **B4** | Tranh chấp thêm món vào giỏ trên 3 tài khoản khách (`POST /api/cart/items`) | 100 VUs, 60s | `p(95) < 300 ms`, `p(99) < 600 ms`, `fail < 5%` | Đối soát `cart_items` thực tế so với kỳ vọng `initial + cart_add_200` (kiểm tra lost update, duplicate row, 409, 5xx) |
| **B5** | Phân trang danh sách đơn `GET /api/orders` và đo N+1 SQL | 100 VUs, 60s | `p(95) < 200 ms`, `p(99) < 400 ms`, `fail < 1%` | Đo trước tải 20 req warm `Com_select`/`Questions` (trừ chi phí hiệu chuẩn), kiểm tra phân trang và `EXPLAIN` |
| **B6** | Tranh chấp tồn kho khi checkout 5 món (`foodId` 14..18, tổng 275 suất) trên 3 tài khoản | 20 VUs, 40s | Không có threshold thời gian; chỉ dùng `checks` kiểm tra mã HTTP hợp lệ | Đối chiếu DB từng món (`remaining + sold == initial`, không tồn âm), đếm đơn `orders`, tách 409 nghiệp vụ (`INSUFFICIENT_STOCK`) và 400 (`EMPTY_CART`) khỏi 409 xung đột khóa và 5xx, truy vết `INNODB_METRICS.lock_deadlocks` |
| **B7** | Tải hỗn hợp đọc, tìm kiếm, giỏ hàng và login (5% BCrypt) | 200 VUs, 90s | `p(95) < 1200 ms`, `p(99) < 2500 ms`, `fail < 2%` | Log forensics server & thống kê lock InnoDB |

Các thông số VUs, thời lượng và threshold của `B0` đến `B7` giữ nguyên cố định qua các lần đo; không nới threshold khi có kịch bản không đạt.

---

## 3. Khắc phục sai sót công cụ đo trước khi chạy Version 3

Trong quá trình rà soát bộ benchmark trước đây, nhóm đã xác nhận và sửa 8 sai sót thực tế sau đây trực tiếp trong [b4_cart.js](../../kaggle/script/benchmarks/b4_cart.js), [b6_checkout.js](../../kaggle/script/benchmarks/b6_checkout.js), [prepare-kaggle-dataset.py](../../scripts/prepare-kaggle-dataset.py), [run-benchmarks.py](../../scripts/run-benchmarks.py) và [byteme_kaggle_benchmark.ipynb](../../kaggle/script/byteme_kaggle_benchmark.ipynb):

1. **Sửa tên biến và phân tách HTTP 5xx khỏi deadlock:** Trong `b6_checkout.js`, bộ đếm cũ `checkout_deadlocks_5xx` gộp mọi phản hồi HTTP `>= 500` thành "deadlock" dù log thực tế là `StaleObjectStateException` trên `CartItem`. Bộ đếm đã được đổi tên thành `checkout_http_5xx`, đồng thời phân loại rõ HTTP `409` theo trường JSON `code` (`checkout_409_insufficient_stock`, `checkout_409_food_unavailable`, `checkout_409_concurrent_update`, `checkout_409_concurrency_conflict`, `checkout_409_conflict`, `checkout_409_other`) và tách `checkout_400_empty_cart`.
2. **Bổ sung kiểm tra đầy đủ bước thêm món vào giỏ trong B4 và B6:** `b4_cart.js` và `b6_checkout.js` trước đây chưa tách đủ phản hồi ở bước `POST /api/cart/items`. Đã bổ sung `cart_add_200`, `cart_add_409_conflict`, `cart_add_409_concurrent_update`, `cart_add_http_5xx` và `cart_add_other_error` để phát hiện lỗi ngay từ pha thêm giỏ.
3. **Đo deadlock MySQL bằng biến hợp lệ trên MySQL 8.0:** Truy vấn biến status không tồn tại trước đây được thay bằng bật monitor trong bảng `information_schema.INNODB_METRICS` (`lock_deadlocks`, `lock_timeouts`), đối chiếu chéo với số dòng `MySQL ... 1213` thực tế trong log server.
4. **Sửa lỗi lấy nhầm `max` thay cho `p99`:** Trong `scripts/run-benchmarks.py`, logic cũ fallback `p99_ms` sang `values.max` khi JSON không có khóa `p(99)`. Đã gỡ bỏ hoàn toàn fallback này và cấu hình k6 `--summary-trend-stats=...p(95),p(99),max` với khẳng định `P99_ms <= Max_ms` ở toàn bộ 48 lần chạy.
5. **Sửa logic đảo ngược đọc `thresholds` của k6 `v0.56.0`:** Trong đầu ra `--summary-export` của k6 `v0.56.0`, khóa boolean `thresholds[expr]` mang nghĩa `breached` (`True` = vi phạm ngưỡng / FAIL, `False` = đạt ngưỡng / PASS). Lỗi hiểu ngược (`if ok: passed`) khiến Version 2 báo nhầm `FAIL` cho `B2`, `B3`, `B4(P1)` và `B5` dù `k6_Exit = 0`. Lỗi này đã được sửa ở cả `run-benchmarks.py` lẫn notebook Version 3 và kiểm chứng khớp 48/48 lần chạy với `k6_Exit`.
6. **Tách `Threshold_Status` khỏi `Correctness_Status`:** Trạng thái hoàn tất kernel Kaggle (`COMPLETE`) chỉ cho biết notebook chạy không lỗi hệ thống. Kết quả benchmark luôn báo cáo hai cột độc lập: `Threshold_Status` (k6 exit & threshold) và `Correctness_Status` (bất biến dữ liệu B4/B6, phân trang B5, log forensics). Một kịch bản vi phạm bảo toàn tồn kho (B6 P1) hoặc mất cập nhật giỏ (B4 P1) vẫn nhận `Correctness = FAIL` kể cả khi `k6_Exit = 0`.
7. **Tính `checkout_success_rps` tách biệt khỏi HTTP RPS thô:** Tách riêng tốc độ tạo đơn thực (`orders_201 / duration`) khỏi tổng số request HTTP (vốn chứa hàng nghìn request 409 hết hàng).
8. **Chuẩn hóa tổng hợp đa lần chạy và sinh biểu đồ hoàn toàn bằng code:** Notebook chạy smoke test rồi thực hiện 3 cặp lần chạy độc lập, tổng hợp bằng median kèm mean, sample std, min và max, đồng thời đọc trực tiếp từ JSON/CSV để vẽ 6 biểu đồ (đã chỉnh vị trí nhãn cao hơn râu error bar ở Version 3).

---

## 4. Nguồn gốc số liệu và phạm vi kiểm chứng

- Mọi số liệu hiệu năng Kaggle CPU trong các báo cáo chính thức được đối chiếu từ một nguồn duy nhất: [kaggle/results/phase2-final-kaggle/README.md](../../kaggle/results/phase2-final-kaggle/README.md) và các tệp JSON/CSV đi kèm.
- Số liệu Maven (`123/123` với MySQL 8.4 Testcontainers) và E2E Docker Compose (`211/211` qua `scripts/test-endpoints.py`) là các kết quả kiểm thử phần mềm bổ trợ tính đúng đắn, được tách biệt rõ với kết quả benchmark Kaggle CPU.
