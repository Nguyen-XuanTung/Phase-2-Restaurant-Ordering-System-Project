# Phương pháp đo và đối chứng hiệu năng ByteMe

<<<<<<< HEAD
## 1. Mục đích và Phạm vi

Tài liệu mô tả cách đo baseline Pha 1 và đối chứng hai pha. Phần Kaggle căn cứ vào [lần chạy ngày 09/12/2026](../../kaggle/results/phase2-final-kaggle/README.md). So sánh hai JAR trong cùng lần chạy để giữ cố định môi trường.

Mọi thử nghiệm phải tuân thủ nghiêm ngặt nguyên tắc:
1. **Zero Production Modification**: Không chỉnh sửa mã nguồn nghiệp vụ `src/main/java` hoặc schema gốc để "tối ưu trước".
2. **Deterministic Reset**: Trạng thái cơ sở dữ liệu phải được đưa về đúng snapshot D0 chuẩn thông qua `scripts/reset-db.sql` trước và giữa các kịch bản kiểm thử ghi (write workloads).
3. **Phân tách rạch ròi giữa môi trường cục bộ (Local) và Kaggle Cloud**: Mọi số liệu đo đạc phải ghi rõ thông số phần cứng, hệ điều hành và cấu hình runtime tương ứng.
=======
Tài liệu này mô tả quy trình benchmark cố định trên Kaggle CPU dùng để đánh giá trước và sau cải tiến giữa Phase 1 (`p1-frozen-for-phase2`) và Phase 2 theo yêu cầu tại [đề bài môn học](../2026.md). Không sử dụng số liệu đo cục bộ trên máy cá nhân để trộn vào bảng so sánh chính thức nhằm bảo đảm duy nhất một cấu hình phần cứng cố định.
>>>>>>> origin/TungBeng

---

## 1. Mục tiêu và nguyên tắc thực nghiệm

<<<<<<< HEAD
### 2.1. Thành phần trên máy local

```
+--------------------------------------------------------------------------+
|                     Load Generation Engine (k6 v0.56.0)                  |
|          Multi-scenario VUs / Arrival-Rate / In-Memory Token Cache       |
+--------------------------------------------------------------------------+
                                     | HTTP/1.1 (REST JSON)
                                     v
+--------------------------------------------------------------------------+
|                     Application Runtime (Spring Boot 3.5.16)             |
|  - JDK 21.0.10 LTS HotSpot VM (G1GC / JFR Profiling)                     |
|  - Embedded Apache Tomcat 10.1.55 (Max Threads: 200)                     |
|  - Spring Security + Nimbus JWT (RS256 2048-bit, BCrypt Cost 10)         |
|  - Spring Data JPA / Hibernate 6.6                                       |
|  - HikariCP Connection Pool (Max: 50, Timeout: 30s)                      |
+--------------------------------------------------------------------------+
                                     | JDBC (TCP 3306)
                                     v
+--------------------------------------------------------------------------+
|                     Database Engine (MySQL 8.4 LTS)                      |
|  - Engine: InnoDB (utf8mb4_0900_as_ci)                                   |
|  - Isolation Level: REPEATABLE READ                                      |
|  - Transactional DML Reset Harness (FOREIGN_KEY_CHECKS=1)                |
+--------------------------------------------------------------------------+
```

### 2.2. So sánh Môi trường Thực thi: Local vs Kaggle Cloud

| Đặc tính kỹ thuật | Môi trường Local (Windows) | Môi trường Kaggle Cloud (Linux) |
| :--- | :--- | :--- |
| **Hệ điều hành** | Windows 11 Enterprise AMD64 | Ubuntu 24.04.5 LTS |
| **CPU Allocation** | Host CPU đa nhân vật lý | 4 vCPU Intel Xeon 2.20 GHz |
| **RAM Allocation** | 16 đến 32 GB Host RAM | 31.35 GiB |
| **MySQL Deployment** | Docker Desktop (Container `byteme-bench-mysql`) | MySQL 8.0.46 trên máy Kaggle |
| **Java Runtime** | Oracle JDK 21.0.10 LTS | OpenJDK 21.0.13.1 |
| **Cạnh tranh tài nguyên** | Phân tách tốt giữa Docker VM và tiến trình k6 | Cả 3 tiến trình (MySQL, JVM, k6) tranh chấp 4 vCPUs |

[Manifest Kaggle](../../kaggle/results/phase2-final-kaggle/kaggle_environment_manifest.json) ghi JVM `-Xms2g -Xmx6g`, HikariCP tối đa 50 kết nối, Tomcat tối đa 200 luồng và BCrypt cost 10. Notebook đặt giới hạn đăng nhập theo IP và email lên 1,000,000 lượt mỗi 900 giây. Độ trễ HTTP phản ánh cả tải trên máy dùng chung. Muốn kết luận về bão hòa CPU hoặc pool cần thêm số đo tài nguyên.
=======
1. **Một phần cứng cố định duy nhất:** Cả Phase 1 và Phase 2 đều được chạy tuần tự trong cùng một phiên notebook trên máy ảo **Kaggle CPU** (`Intel(R) Xeon(R) CPU @ 2.20GHz`, 4 vCPU, ~31.35 GiB RAM, Ubuntu `24.04.5 LTS`), sử dụng `enable_gpu=false`, `enable_tpu=false`.
2. **Đóng gói từ mã nguồn sạch:** Không tái sử dụng JAR cũ. Cả hai tệp JAR được đóng gói lại qua [prepare-kaggle-dataset.py](../../scripts/prepare-kaggle-dataset.py) (Phase 1 build từ git worktree của commit `510f6415b6af535ceec77213f0b0c7d5082123f7`; Phase 2 build với `mvnw clean package -DskipTests` trên mã nguồn mới nhất tại nhánh `TungBeng`) và ghi vào `dataset_build_info.json` kèm `SHA256SUMS.txt`.
3. **Đồng nhất cấu hình môi trường cho cả hai pha:**
   - Java và JVM flags: OpenJDK `21.0.13.1`, `-Xms2g -Xmx6g`.
   - Cơ sở dữ liệu: MySQL `8.0.46` (từ apt Ubuntu 24.04 vì repo chuẩn chưa có gói 8.4; sự khác biệt với MySQL 8.4 trong Testcontainers/Docker được ghi nhận công khai), `REPEATABLE-READ`, `innodb_lock_wait_timeout = 50`, `max_connections = 151`.
   - Pool, web server và bảo mật: HikariCP `50`, Tomcat max threads `200`, `spring.jpa.open-in-view=false`, BCrypt cost `10`. Riêng giới hạn tốc độ đăng nhập trên đường benchmark đặt `1,000,000` req / `900s` để kịch bản `B0`/`B3` có thể lặp đăng nhập nhiều lần từ một địa chỉ loopback mà không bị chặn 429 (khác với mặc định sản phẩm dùng cho test bảo mật).
   - Công cụ tải và dữ liệu gốc: k6 `v0.56.0`, cùng tập script `B0` đến `B7`, cùng dữ liệu khởi tạo `seed.sql` và cùng quy trình đặt lại CSDL [reset-db.sql](../../scripts/reset-db.sql) (xem [quy trình reset DB](database-reset-procedure.md)).
>>>>>>> origin/TungBeng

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

<<<<<<< HEAD
### B0: Historical Compatible Baseline
- B0 lặp lại chuỗi thao tác của [bài đo Pha 1 lịch sử](../../kaggle/results/phase1-baseline/README.md). Số liệu đối chứng dùng B0 của cả hai JAR trong cùng phiên Kaggle.
- **Kịch bản**: 50 VUs (30s) $\to$ 200 VUs (60s) $\to$ 500 VUs (60s) $\to$ 0 (30s).
- **Vòng lặp VU**: `GET /api/foods` $\to$ `GET /api/foods/search?q=phở` $\to$ `GET /api/cart` $\to$ `POST /api/auth/token` $\to$ `sleep(0.1s)`.
- **Đặc điểm**: Mỗi vòng lặp thực hiện 1 lần xác thực mật khẩu BCrypt (chiếm 25% tổng số HTTP request).

### B1: Isolated Catalog Menu Read (`GET /api/foods`)
- **Mục tiêu**: Đo lường thông lượng đọc danh mục món ăn thuần túy khi không bị ảnh hưởng bởi tải CPU của BCrypt.
- **Tải trọng**: Ramp-up từ 50 lên 300 VUs.
- **Dữ liệu kỳ vọng**: Mảng 17 món ăn `ACTIVE`, định dạng JSON, status code 200.

### B2: Isolated Search Read (`GET /api/foods/search?q=...`)
- **Mục tiêu**: Đánh giá chi phí truy vấn `LIKE %q%` của JPA/Hibernate trên bảng `foods` không có Full-Text index.
- **Dữ liệu tìm kiếm**: Xoay vòng ngẫu nhiên tập từ khóa tiếng Việt (`phở`, `bún`, `cơm`, `trà`, `gà`, `bò`, `bánh`, `chả`).

### B3 · Đăng nhập (`POST /api/auth/token`)

B3 đo thông lượng và độ trễ toàn bộ yêu cầu đăng nhập với BCrypt cost 10. Script chỉ đặt ngưỡng tỷ lệ HTTP lỗi dưới 1%.
- **Tải trọng**: 2 $\to$ 5 $\to$ 10 $\to$ 20 VUs (tập trung đo điểm gãy latency).

### B4: Cart Operations (`GET /api/cart` & `POST /api/cart/items`)
- **Mục tiêu**: Đánh giá năng lực xử lý giỏ hàng người dùng (read/write session data).
- B4 trên Kaggle dùng tối đa 100 VU, 3 tài khoản và 17 món đang bán, loại món 12. Mỗi vòng chọn đọc giỏ hoặc thêm món với xác suất ngang nhau. Script kiểm tra HTTP status. Bộ local lịch sử có chọn cả món 12 nên cần đọc riêng tỷ lệ lỗi.

### B5: Order Listing & N+1 Query Profiling (`GET /api/orders`)
- **Mục tiêu**: Đo lường độ trễ và số lượng câu lệnh SQL sinh ra do quan hệ Hibernate LAZY mapping trên `Order` $\to$ `OrderItem`.
- **Cơ chế xác thực**: Sử dụng tài khoản `EMPLOYEE` (`huong.employee@byteme.example`) để truy vấn toàn bộ danh sách đơn hàng.
- Ngoài bài tải, notebook đo chênh lệch `Com_select` và `Questions` trên 20 request sau khi làm nóng và kiểm tra tổng số đơn, phân trang, thứ tự, quyền sở hữu và chi tiết món.

### B6 · Đặt đơn đồng thời (`POST /api/orders`)

[Kịch bản B6](../../kaggle/script/benchmarks/b6_checkout.js) tăng tải đến 20 VU trong bài đo 40 giây, dùng 3 tài khoản và 5 món (14–18). Mỗi vòng thêm món rồi đặt đơn `DINE_IN`. RPS và các phân vị HTTP bao gồm cả hai thao tác và đăng nhập ban đầu. Bộ đếm trạng thái chỉ xét bước đặt đơn.

- Script đếm theo HTTP status. `checkout_deadlocks` đếm mọi phản hồi từ 500 trở lên, `checkout_empty_cart_400` đếm mọi 400. Muốn xác định nguyên nhân cần mã lỗi nghiệp vụ hoặc log DB tương ứng.
- Script chấp nhận 201, 400 và 409 trong kiểm tra trạng thái. k6 vẫn tính 400 và 409 vào `http_req_failed`. B6 không đặt threshold.
- Đối chiếu số đơn mới với số phản hồi 201. Với mỗi món, so sánh tồn cuối cộng lượng bán trong đơn mới với tồn đầu. Ghi riêng số lần và tổng thời gian chờ khóa dòng InnoDB.

### B7: Realistic Mixed Workload
- **Mục tiêu**: Mô phỏng mô hình truy cập thực tế của khách hàng tại nhà hàng:
  - 60% Đọc thực đơn (`GET /api/foods`)
  - 15% Tìm kiếm món ăn (`GET /api/foods/search`)
  - 10% Thao tác giỏ hàng (`GET /api/cart` / `POST /api/cart/items`)
  - 10% Lịch sử đơn hàng (`GET /api/orders`)
  - 5% Đăng nhập (`POST /api/auth/token`)
=======
Các thông số VUs, thời lượng và threshold của `B0` đến `B7` giữ nguyên cố định qua các lần đo; không nới threshold khi có kịch bản không đạt.
>>>>>>> origin/TungBeng

---

## 3. Khắc phục sai sót công cụ đo trước khi chạy Version 3

<<<<<<< HEAD
### 4.1. Quy trình tham chiếu trên máy local
=======
Trong quá trình rà soát bộ benchmark trước đây, nhóm đã xác nhận và sửa 8 sai sót thực tế sau đây trực tiếp trong [b4_cart.js](../../kaggle/script/benchmarks/b4_cart.js), [b6_checkout.js](../../kaggle/script/benchmarks/b6_checkout.js), [prepare-kaggle-dataset.py](../../scripts/prepare-kaggle-dataset.py), [run-benchmarks.py](../../scripts/run-benchmarks.py) và [byteme_kaggle_benchmark.ipynb](../../kaggle/script/byteme_kaggle_benchmark.ipynb):
>>>>>>> origin/TungBeng

1. **Sửa tên biến và phân tách HTTP 5xx khỏi deadlock:** Trong `b6_checkout.js`, bộ đếm cũ `checkout_deadlocks_5xx` gộp mọi phản hồi HTTP `>= 500` thành "deadlock" dù log thực tế là `StaleObjectStateException` trên `CartItem`. Bộ đếm đã được đổi tên thành `checkout_http_5xx`, đồng thời phân loại rõ HTTP `409` theo trường JSON `code` (`checkout_409_insufficient_stock`, `checkout_409_food_unavailable`, `checkout_409_concurrent_update`, `checkout_409_concurrency_conflict`, `checkout_409_conflict`, `checkout_409_other`) và tách `checkout_400_empty_cart`.
2. **Bổ sung kiểm tra đầy đủ bước thêm món vào giỏ trong B4 và B6:** `b4_cart.js` và `b6_checkout.js` trước đây chưa tách đủ phản hồi ở bước `POST /api/cart/items`. Đã bổ sung `cart_add_200`, `cart_add_409_conflict`, `cart_add_409_concurrent_update`, `cart_add_http_5xx` và `cart_add_other_error` để phát hiện lỗi ngay từ pha thêm giỏ.
3. **Đo deadlock MySQL bằng biến hợp lệ trên MySQL 8.0:** Truy vấn biến status không tồn tại trước đây được thay bằng bật monitor trong bảng `information_schema.INNODB_METRICS` (`lock_deadlocks`, `lock_timeouts`), đối chiếu chéo với số dòng `MySQL ... 1213` thực tế trong log server.
4. **Sửa lỗi lấy nhầm `max` thay cho `p99`:** Trong `scripts/run-benchmarks.py`, logic cũ fallback `p99_ms` sang `values.max` khi JSON không có khóa `p(99)`. Đã gỡ bỏ hoàn toàn fallback này và cấu hình k6 `--summary-trend-stats=...p(95),p(99),max` với khẳng định `P99_ms <= Max_ms` ở toàn bộ 48 lần chạy.
5. **Sửa logic đảo ngược đọc `thresholds` của k6 `v0.56.0`:** Trong đầu ra `--summary-export` của k6 `v0.56.0`, khóa boolean `thresholds[expr]` mang nghĩa `breached` (`True` = vi phạm ngưỡng / FAIL, `False` = đạt ngưỡng / PASS). Lỗi hiểu ngược (`if ok: passed`) khiến Version 2 báo nhầm `FAIL` cho `B2`, `B3`, `B4(P1)` và `B5` dù `k6_Exit = 0`. Lỗi này đã được sửa ở cả `run-benchmarks.py` lẫn notebook Version 3 và kiểm chứng khớp 48/48 lần chạy với `k6_Exit`.
6. **Tách `Threshold_Status` khỏi `Correctness_Status`:** Trạng thái hoàn tất kernel Kaggle (`COMPLETE`) chỉ cho biết notebook chạy không lỗi hệ thống. Kết quả benchmark luôn báo cáo hai cột độc lập: `Threshold_Status` (k6 exit & threshold) và `Correctness_Status` (bất biến dữ liệu B4/B6, phân trang B5, log forensics). Một kịch bản vi phạm bảo toàn tồn kho (B6 P1) hoặc mất cập nhật giỏ (B4 P1) vẫn nhận `Correctness = FAIL` kể cả khi `k6_Exit = 0`.
7. **Tính `checkout_success_rps` tách biệt khỏi HTTP RPS thô:** Tách riêng tốc độ tạo đơn thực (`orders_201 / duration`) khỏi tổng số request HTTP (vốn chứa hàng nghìn request 409 hết hàng).
8. **Chuẩn hóa tổng hợp đa lần chạy và sinh biểu đồ hoàn toàn bằng code:** Notebook chạy smoke test rồi thực hiện 3 cặp lần chạy độc lập, tổng hợp bằng median kèm mean, sample std, min và max, đồng thời đọc trực tiếp từ JSON/CSV để vẽ 6 biểu đồ (đã chỉnh vị trí nhãn cao hơn râu error bar ở Version 3).

### 4.2. Quy trình trên Kaggle

[Notebook](../../kaggle/script/byteme_kaggle_benchmark.ipynb) chuẩn bị lại CSDL trước mỗi pha, chạy Pha 1 rồi Pha 2, ghi lịch sử Flyway của Pha 2 và đo SQL, phân trang trước bộ tải. Danh sách `SUITES` yêu cầu reset D0 trước B0, B4, B6 và B7. Các giai đoạn tăng, giảm tải của từng script nằm trong thời gian đo.

Đọc mã thoát k6 cùng ngưỡng trong từng script. B0, B1, B2, B4, B5 và B7 đặt ngưỡng độ trễ và tỷ lệ lỗi. B3 chỉ đặt ngưỡng tỷ lệ lỗi. B6 cần đối soát riêng. Kết quả lưu trong [thư mục đối chứng](../../kaggle/results/phase2-final-kaggle/README.md).

---

## 4. Nguồn gốc số liệu và phạm vi kiểm chứng

<<<<<<< HEAD
### 5.1. Tái lập trên Môi trường Cục bộ (Local Windows)

1. **Khởi động Database**:
   ```bash
   docker run -d --name byteme-bench-mysql -p 3306:3306 -e MYSQL_ROOT_PASSWORD=root-only -e MYSQL_DATABASE=starter -e MYSQL_USER=starter -e MYSQL_PASSWORD=local-development-only mysql:8.4
   ```
2. **Nạp Schema và Seed**:
   ```bash
   docker exec -i byteme-bench-mysql mysql -ustarter -plocal-development-only starter < Phase-2-Restaurant-Ordering-System-Project/src/main/resources/db/schema.sql
   docker exec -i byteme-bench-mysql mysql -ustarter -plocal-development-only starter < Phase-2-Restaurant-Ordering-System-Project/src/main/resources/db/seed.sql
   ```
3. **Biên dịch và Chạy Backend**:
   ```bash
   cd Phase-2-Restaurant-Ordering-System-Project
   ./mvnw clean package -DskipTests
   
   set DB_URL=jdbc:mysql://localhost:3306/starter?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
   set DB_USERNAME=starter
   set DB_PASSWORD=local-development-only
   set AUTH_JWT_PRIVATE_KEY_FILE=../tools/keys/private.pem
   set AUTH_JWT_PUBLIC_KEY_FILE=../tools/keys/public.pem
   set AUTH_LOGIN_EMAIL_LIMIT=1000000
   set AUTH_LOGIN_IP_LIMIT=1000000
   set SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50
   set SERVER_TOMCAT_THREADS_MAX=200
   
   java -Xms1g -Xmx2g -jar target/application.jar
   ```
4. **Thực thi Toàn bộ Benchmark Suite**:
   ```bash
   python scripts/run-benchmarks.py
   ```

### 5.2. Tái lập trên Kaggle Cloud Notebook

1. Theo [hướng dẫn đóng gói](../../kaggle/script/README.md), chuẩn bị cả `application-phase1.jar` và `application-phase2.jar`, các tệp SQL, kịch bản k6 và `SHA256SUMS.txt`.
2. Đính kèm dataset vào notebook Kaggle CPU và chạy tuần tự [các ô trong notebook](../../kaggle/script/byteme_kaggle_benchmark.ipynb).
3. Lưu manifest, JSON tổng hợp, CSV, biểu đồ và log của cả hai pha cùng nhau. Ghi ngày đo và đối chiếu SHA-256 trước khi tổng hợp báo cáo.
=======
- Mọi số liệu hiệu năng Kaggle CPU trong các báo cáo chính thức được đối chiếu từ một nguồn duy nhất: [kaggle/results/phase2-final-kaggle/README.md](../../kaggle/results/phase2-final-kaggle/README.md) và các tệp JSON/CSV đi kèm.
- Số liệu Maven (`123/123` với MySQL 8.4 Testcontainers) và E2E Docker Compose (`211/211` qua `scripts/test-endpoints.py`) là các kết quả kiểm thử phần mềm bổ trợ tính đúng đắn, được tách biệt rõ với kết quả benchmark Kaggle CPU.
>>>>>>> origin/TungBeng
