# ByteMe Phase 2: Benchmark Methodology & Performance Evaluation Standard

## 1. Mục đích và Phạm vi

[Phiên chính thức trên Kaggle CPU](../../kaggle/results/v1-v2-v3-v4-2026-12-14/README.md) ngày 14/12/2026 đo lần lượt V1, V2, V3 và V4 trên cùng một máy. V1 → V4 đánh giá cả Pha 2. V2 → V4 xem xét tác động của cache. V3 → V4 đánh giá việc khôi phục giỏ hàng. Nhánh `newVi` nộp mã V4 và kết quả bốn bản.

Giữ riêng dữ liệu local, [phiên V1–V2 ngày 09/12](../../kaggle/results/phase2-final-kaggle/README.md) và [phiên V1–V3 ngày 14/12](../../kaggle/results/v1-v2-v3-2026-12-14/README.md). Tỷ lệ thay đổi được tính từ số chưa làm tròn trong cùng phiên theo công thức `(giá trị sau / giá trị trước − 1) × 100%` khi giá trị trước khác 0. Với số lỗi bằng 0, báo cáo số đếm trực tiếp.

---

## 2. Kiến trúc hệ thống kiểm thử (System Under Test - SUT)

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

### 2.2. Môi trường benchmark local lịch sử và Kaggle CPU

Cột local mô tả bộ đo hiệu năng lịch sử, tách riêng với [kiểm thử chức năng V4](PHASE2_TEST_REPORT.md) trên MySQL 9.4.

| Đặc tính kỹ thuật | Môi trường Local (Windows) | Môi trường Kaggle Cloud (Linux) |
| :--- | :--- | :--- |
| **Hệ điều hành** | Windows 11 Enterprise AMD64 | Ubuntu 24.04.5 LTS |
| **CPU Allocation** | Host CPU đa nhân vật lý | 4 vCPU Intel Xeon 2.20 GHz |
| **RAM Allocation** | 16 đến 32 GB Host RAM | 31.35 GiB |
| **MySQL Deployment** | Docker Desktop (Container `byteme-bench-mysql`) | MySQL 8.0.46 trên máy Kaggle |
| **Java Runtime** | Oracle JDK 21.0.10 LTS | OpenJDK 21.0.13.1 |
| **Cạnh tranh tài nguyên** | Phân tách tốt giữa Docker VM và tiến trình k6 | Cả 3 tiến trình (MySQL, JVM, k6) tranh chấp 4 vCPUs |

[Manifest V1–V4](../../kaggle/results/v1-v2-v3-v4-2026-12-14/kaggle_environment_manifest.json) ghi JVM `-Xms2g -Xmx6g`, HikariCP tối đa 50 kết nối, Tomcat tối đa 200 luồng và BCrypt cost 10. Notebook đặt giới hạn đăng nhập theo IP và email lên 1,000,000 lượt mỗi 900 giây. Độ trễ HTTP phản ánh cả tải trên máy dùng chung. Muốn kết luận về bão hòa CPU hoặc pool cần thêm số đo tài nguyên.

---

## 3. Mười kịch bản trên Kaggle

Bộ đo V1–V4 giữ tám bài B0–B7 và bổ sung B4-D, B7-W. Một VU là một người dùng ảo. RPS tính trên các request HTTP, trong khi một vòng lặp có thể tạo nhiều request.

### B0: Historical Compatible Baseline
- B0 lặp lại chuỗi thao tác của [bài đo Pha 1 lịch sử](../../kaggle/results/phase1-baseline/README.md). Số liệu đối chứng dùng B0 của cả bốn JAR trong cùng phiên Kaggle.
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

B7 có tối đa 200 VU. Các thao tác cần token dùng chung ba tài khoản. Nhánh giỏ hàng chia đều xác suất giữa đọc và thêm món.

### B4-D · Mỗi VU một giỏ

[Kịch bản B4-D](../../kaggle/script/benchmarks/b4_distributed.js) dùng lại thao tác B4 với 100 tài khoản được đăng nhập trước, tối đa 100 VU. Với cả B4 và B4-D, mỗi lần thêm một đơn vị. So sánh chênh lệch tổng số lượng trong `cart_items` với số POST trả 200. Chỉ kiểm tra HTTP sẽ bỏ sót cập nhật bị mất.

### B7-W · Đặt và hủy đơn

[Kịch bản B7-W](../../kaggle/script/benchmarks/b7_writes.js) dùng 200 tài khoản đăng nhập trước. Mỗi món 14–18 bắt đầu với 500 suất. Xác suất theo vòng lặp gồm 60% xem thực đơn, 15% tìm kiếm, 10% xem giỏ, 10% xem đơn và 5% thêm món → đặt đơn → hủy. Nhánh cuối có tối đa ba request. Đối chiếu số đơn đã hủy, số đơn còn mở, số món lệch kho và kiểm tra từng bước. So sánh B7-W giữa các JAR, vì B7 có cơ cấu khác.

---

## 4. Chu kỳ kiểm thử & quy trình reset trạng thái

### 4.1. Quy trình tham chiếu trên máy local

```
[1. Deterministic DB Reset] -> [2. Warm-up Phase] -> [3. Measurement Window] -> [4. Metric Extraction & Audit]
```

1. **Deterministic Reset**:
   Gọi `scripts/reset-db.sql` qua MySQL client:
   - Xóa dữ liệu 7 bảng theo thứ tự Reverse-FK trong transaction DML nguyên tử.
   - Nạp lại 100% dữ liệu mẫu D0 chuẩn từ `seed.sql`.
   - Xác minh 7 bất biến số lượng bản ghi và 8 bất biến tổng tiền đơn hàng.
2. **Warm-up**:
   Trước các bài test đo lường chính thức, k6 thực hiện ramp-up ngắn (5 đến 10s) để JIT Compiler (Tier 4 C2 Compiler) biên dịch mã bytecode sang native machine code và đưa các pool (HikariCP, Tomcat threads) vào trạng thái active.
3. **Measurement Window**:
   Thu thập chi tiết qua engine của k6 (`--summary-export`) ghi nhận toàn bộ histogram độ trễ (avg, p50, p90, p95, p99, max), throughput (req/s), và tỷ lệ lỗi (`http_req_failed`).
4. **Metric Extraction & Audit**:
   Lưu trữ kết quả thô dạng JSON và text trong `target/benchmarks/`.

### 4.2. Quy trình trên Kaggle

[Notebook](../../kaggle/script/byteme_kaggle_benchmark.ipynb) xác minh SHA-256 rồi chuẩn bị lại schema trước mỗi JAR. Sau khi ứng dụng sẵn sàng, notebook ghi lịch sử Flyway cho V2–V4, đo truy vấn và kiểm tra phân trang. Mỗi bản chạy B0–B7, B4-D rồi B7-W. Dữ liệu D0 được nạp lại trước B0, B4, B6, B7, B4-D và B7-W. Reset SQL tác động đến MySQL, cache vẫn theo vòng đời của JVM. Thời gian tăng và giảm tải nằm trong cửa sổ đo.

- **Kết quả k6.** Mã 99 cho biết có ngưỡng bị vi phạm. B3 chỉ đặt ngưỡng tỷ lệ HTTP lỗi. B6 đánh giá riêng. B7-W yêu cầu thêm 100% kiểm tra đạt. Các ngưỡng gốc nằm trong [kịch bản](../../kaggle/script/benchmarks/).
- **Cơ sở dữ liệu.** Lấy hiệu số `Com_select`, `Innodb_row_lock_waits` và `Innodb_row_lock_time` trước và sau mỗi bài. Đây là bộ đếm toàn MySQL. Thời gian chờ cộng dồn tính bằng ms, có thể lớn hơn thời lượng bài đo. Phép đo B5 trên 20 request có bước hiệu chỉnh riêng.
- **Ứng dụng.** `Deadlock_log_lines` đếm dòng log chứa thông báo deadlock trong cửa sổ k6. Đối chiếu mã SQL và API trong log khi cần. Tỷ lệ hit bằng `hit / (hit + miss)` từ log lúc dừng JVM của V3 hoặc V4, gộp tất cả kịch bản.
- **Giới hạn.** Mỗi tổ hợp chỉ chạy một lần theo thứ tự cố định. JVM, MySQL và k6 dùng chung máy. B0 chạy sau khởi động, thời gian khởi động 332,318 giây của V4 không nằm trong k6. Không có số đo CPU, hàng đợi hay phân vị từng endpoint để kết luận nguyên nhân B0 và B7.

---

## 5. Hướng dẫn Tái lập (Step-by-Step Reproduction)

### 5.1. Quy trình tham chiếu của lần đo local lịch sử (Windows)

Các đường dẫn và biến môi trường dưới đây thuộc cấu hình thử nghiệm cũ. Để khởi chạy V4 trên máy mới, dùng [hướng dẫn tại README](../../README.md#9-khởi-chạy-và-kiểm-thử).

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

### 5.2. Chạy lại trên Kaggle khi có đủ bốn JAR

Có thể kiểm tra trực tiếp [40 dòng kết quả](../../kaggle/results/v1-v2-v3-v4-2026-12-14/kaggle_comparison.csv) từ repo. Việc chạy lại đủ bốn bản cần thêm các JAR đối chứng hoặc mốc nguồn tương ứng, đặc biệt là V3 chỉ lưu nội bộ.

1. Theo [hướng dẫn đóng gói](../../kaggle/script/README.md), chuẩn bị bốn JAR V1–V4 cùng SQL, k6, `builds.json` và `SHA256SUMS.txt`. Notebook bổ sung B4-D và B7-W sau B0–B7 cho từng JAR. Hai bài mới đều reset D0 trước khi nạp tài khoản riêng.
2. Đính kèm dataset vào notebook Kaggle CPU và chạy tuần tự [các ô trong notebook](../../kaggle/script/byteme_kaggle_benchmark.ipynb).
3. Lưu manifest, JSON tổng hợp, CSV, biểu đồ và log của cả bốn bản cùng nhau. So sánh V2 với V4 để đánh giá cache và V3 với V4 để đánh giá việc khôi phục giỏ hàng. Ghi ngày đo và đối chiếu SHA-256 trước khi tổng hợp báo cáo.
