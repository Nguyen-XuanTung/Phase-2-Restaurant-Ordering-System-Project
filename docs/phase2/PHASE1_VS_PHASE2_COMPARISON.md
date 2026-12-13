# So sánh đối chứng Phase 1 và Phase 2: ByteMe

Báo cáo này tổng hợp đối chiếu trước và sau cải tiến giữa Phase 1 (`p1-frozen-for-phase2`, commit `510f6415b6af535ceec77213f0b0c7d5082123f7`) và Phase 2 (nhánh `TungBeng`, mã nguồn ứng dụng tại `69a1a55d4156cb500edc9e1a32269398bd598516`) theo đúng yêu cầu tại [đề bài môn học](../2026.md).

<<<<<<< HEAD
> [!IMPORTANT]
> **Phân tách rạch ròi trạng thái thực thi theo môi trường:**
> - **Môi trường Cục bộ (Local Windows + MySQL 8.4 Docker `byteme-bench-mysql` + k6 v0.56.0):** **ĐÃ HOÀN TẤT (`DONE`)** cho cả Pha 1 và Pha 2.
> - **Kaggle CPU** dùng số liệu từ [đối chứng Kaggle ngày 09/12/2026](../../kaggle/results/phase2-final-kaggle/README.md). Cả hai pha chạy trên cùng máy Intel Xeon. [Baseline lịch sử Pha 1](../../kaggle/results/phase1-baseline/README.md) được lưu riêng. Các mục 1–4 dưới đây mô tả phép đo local.
=======
Mọi số liệu hiệu năng và đối soát tải dưới đây chỉ sử dụng duy nhất cấu hình phần cứng cố định trên **Kaggle CPU** (Notebook Version 3 tại [tungbeng/byteme-phase-2-benchmark](https://www.kaggle.com/code/tungbeng/byteme-phase-2-benchmark)), trích xuất trực tiếp từ [kaggle_benchmark_summary.json](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json), [kaggle_comparison.csv](../../kaggle/results/phase2-final-kaggle/kaggle_comparison.csv), [kaggle_b4_correctness.csv](../../kaggle/results/phase2-final-kaggle/kaggle_b4_correctness.csv), [kaggle_b6_breakdown.csv](../../kaggle/results/phase2-final-kaggle/kaggle_b6_breakdown.csv) và [kaggle_log_forensics.json](../../kaggle/results/phase2-final-kaggle/kaggle_log_forensics.json). Các bằng chứng đúng đắn bổ trợ từ Maven/Testcontainers (`123/123`), Docker Compose E2E (`211/211`) và phân tích mã nguồn được tách riêng với kết quả Kaggle.
>>>>>>> origin/TungBeng

---

## 1. Môi trường đối chứng Kaggle CPU (Version 3)

- Phần cứng: `Intel(R) Xeon(R) CPU @ 2.20GHz` (4 vCPU, 2 core), RAM `31.35 GiB`, không GPU/TPU.
- Phần mềm: Ubuntu `24.04.5 LTS`, OpenJDK `21.0.13.1`, MySQL `8.0.46` (`REPEATABLE-READ`, ghi chú: kho Ubuntu 24.04 không có MySQL 8.4 như Docker local), k6 `v0.56.0`.
- Phiên bản JAR đóng gói sạch qua [prepare-kaggle-dataset.py](../../scripts/prepare-kaggle-dataset.py):
  - Phase 1 (`application-phase1.jar`): `187f7af47fb56ee6d3ad3136ebc46eac232d53b26a8010b1149fbfa30a5c2224`
  - Phase 2 (`application-phase2.jar`): `e375c0d98626c7450ed48d7e8ba05014f074d050e8c5d10d95168cb7bb4fc13`
- Cấu hình đồng nhất: JVM `-Xms2g -Xmx6g`, HikariCP `50`, Tomcat `200`, `open-in-view=false`, BCrypt cost `10`, giới hạn login riêng khi đo tải `1000000` req/900s. Chạy `smoke test` đạt trước, rồi chạy **3 cặp lần đo độc lập (`Run 1..3`)** cho trọn bộ `B0`..`B7`.

---

## 2. Kết quả định lượng B0 đến B7 trên Kaggle CPU (Trung vị 3 lần chạy)

Bảng sau dùng trung vị (`median`) của 3 lần chạy và tính phần trăm thay đổi từ giá trị gốc chưa làm tròn trong `kaggle_benchmark_summary.json`:

| Kịch bản | Phase 1 RPS | Phase 2 RPS | Delta RPS | Phase 1 P95 / P99 (ms) | Phase 2 P95 / P99 (ms) | Threshold k6 (P1 -> P2) | Correctness DB (P1 -> P2) |
|---|---|---|---|---|---|---|---|
| **B0** (500 VUs nặng) | 84.75 | 83.44 | -1.54% | 10440.57 / 11843.04 | 10574.75 / 12042.13 | `0/3` -> `0/3` | `3/3` -> `3/3` |
| **B1** (300 VUs thực đơn) | 1081.66 | 905.69 | -16.27% | 179.22 / 306.01 | 217.99 / 406.15 | `0/3` -> `0/3` | `3/3` -> `3/3` |
| **B2** (200 VUs tìm kiếm) | 1200.26 | 1090.32 | -9.16% | 83.09 / 112.50 | 103.22 / 137.97 | `3/3` -> `3/3` | `3/3` -> `3/3` |
| **B3** (50 VUs đăng nhập) | 18.29 | 18.49 | +1.11% | 710.99 / 781.23 | 719.98 / 789.17 | `3/3` -> `3/3` | `3/3` -> `3/3` |
| **B4** (100 VUs giỏ hàng) | 487.56 | 222.84 | -54.29% | 99.10 / 132.56 | 504.29 / 595.21 | `3/3` -> `0/3` | `0/3` -> `3/3` |
| **B5** (100 VUs đơn hàng) | 487.08 | 486.55 | -0.11% | 116.25 / 153.22 | 116.11 / 146.37 | `3/3` -> `3/3` | `3/3` -> `3/3` |
| **B6** (20 VUs checkout) | 143.21 | 105.58 | -26.27% | 36.79 / 47.84 | 89.41 / 119.53 | `NO_PERF_THRESHOLD` | `0/3` -> `3/3` |
| **B7** (200 VUs hỗn hợp) | 335.31 | 317.56 | -5.29% | 599.70 / 3453.50 | 833.89 / 3300.93 | `0/3` -> `0/3` | `3/3` -> `3/3` |

![So sánh RPS trên Kaggle CPU](../../kaggle/results/phase2-final-kaggle/chart_rps_comparison.png)

![So sánh độ trễ P95 và P99 trên Kaggle CPU](../../kaggle/results/phase2-final-kaggle/chart_latency_p95_p99.png)

---

## 3. Đánh giá từng cải tiến của Phase 2

### 3.1. Atomic stock update (`FoodRepositoryImpl`, `FoodService`)
- **Vấn đề Phase 1:** Đọc `Food` lên JVM bằng `findById`, kiểm tra `stock >= qty` rồi ghi lại khiến nhiều luồng cùng vượt qua bước kiểm tra và bán vượt tồn kho; khi Hibernate đẩy `UPDATE foods` sau `INSERT order_items` còn phát sinh deadlock MySQL `1213`.
- **Giải pháp Phase 2:** Chuyển sang cập nhật nguyên tử tại MySQL (`decrementStockAtomic` kiểm tra `status = 'ACTIVE' AND stock_quantity >= :qty` và tăng `version = version + 1`; `incrementStockAtomic` cộng kho kèm đồng bộ `PersistenceContextSync.refreshIfManaged`), chỉ gọi `findFoodForUpdate` khi `updated == 0` để chẩn đoán lỗi `404` / `409`.
- **Phương pháp kiểm thử:** Kaggle CPU kịch bản B6 (3 lần đối soát DB) và Maven Testcontainers (`ConcurrencyCorrectnessTests` `C01`, `C08`, `C11`).
- **Kết quả trước và sau:** Trên Kaggle B6 (tổng tồn 5 món `14..18` là 275 suất), Phase 1 bán lố **13** `[11..19]` suất (`0/3` bảo toàn tồn kho), sinh **24** `[22..27]` lỗi HTTP `5xx` và **13** `[6..20]` lỗi `409 CONCURRENT_UPDATE`. Phase 2 đạt **0** suất bán lố ở cả 3 lần chạy (`275/275`), tạo `150` đơn thành công (so với `166` ở Phase 1, `checkout_success_rps` từ `4.087` xuống `3.702` đơn/giây, `-9.42%`), `0` lỗi `5xx` và `0` lỗi xung đột đồng thời; đồng thời `C01` trên MySQL 8.4 chốt đúng `10/10` đơn cho tồn kho 10.
- **Ý nghĩa và đánh đổi:** Đảm bảo tuyệt đối bất biến `stock_quantity >= 0` và không oversell. Đổi lại, khóa dòng trên `foods` ở tầng DB làm `InnoDB_row_lock_time` ở B6 tăng từ `7,988 ms` lên `93,078 ms` (`+1065.22%`), RPS tổng của B6 giảm `-26.27%` và P95 tăng từ `36.79 ms` lên `89.41 ms`.

![B6 bảo toàn tồn kho](../../kaggle/results/phase2-final-kaggle/chart_b6_inventory_conservation.png)

![B6 phân loại kết quả checkout và khóa InnoDB](../../kaggle/results/phase2-final-kaggle/chart_b6_checkout_and_locks.png)

### 3.2. User row lock (`UserRepository.lockIdForUpdate`, `CartService`)
- **Vấn đề Phase 1:** Các giao dịch `addToCart` và `checkout` đọc snapshot giỏ hàng đồng thời dưới mức cô lập `REPEATABLE READ` mà không tuần tự hóa theo tài khoản, gây mất cập nhật giỏ hàng (`C10`), tạo giỏ trùng (`1062` ở `uq_carts_user`), và xung đột `StaleObjectStateException` khi xóa giỏ.
- **Giải pháp Phase 2:** Khóa dòng neo `SELECT id FROM users WHERE id = :id FOR UPDATE` ngay đầu mọi giao dịch giỏ hàng/checkout trong `CartService` (trước câu `SELECT` non-locking đầu tiên), kết hợp `@Version` trên `CartItem`.
- **Phương pháp kiểm thử:** Kaggle CPU kịch bản B4 (100 VUs dồn vào 3 tài khoản) và B6, cộng Maven (`C02`, `C06`, `C10`).
- **Kết quả trước và sau:** Trên Kaggle B4, Phase 1 mất **2,937** `[2,472..3,065]` lượt cập nhật giỏ hàng dù vẫn trả HTTP 200 và đạt ngưỡng độ trễ (`99.10 ms < 300 ms`), ngoài ra ở Lần 2 phát sinh `1` lỗi `409` (`MySQL 1062`). Phase 2 giảm mất cập nhật xuống **0** `[0..0]` ở cả 3 lần chạy (`0` cặp trùng, `0` lỗi `409`, `0` lỗi `5xx`). Ở `C10` (Testcontainers), 10 luồng tăng giỏ cho `finalQty = 12` (khớp 100%) và 8 luồng tạo giỏ lần đầu tạo đúng 1 dòng `carts`.
- **Ý nghĩa và đánh đổi:** Đây là đánh đổi rõ nhất trong hệ thống. Vì 100 VUs chia sẻ chỉ 3 tài khoản nên khóa dòng `users` tạo hàng đợi tuần tự hóa cao: RPS B4 giảm `-54.29%` (`487.56 -> 222.84`), P95 tăng `+408.87%` (`99.10 -> 504.29 ms`, không đạt ngưỡng `p(95) < 300 ms` trong 3/3 lần chạy), và `InnoDB_row_lock_time` tăng từ `58,925 ms` lên `1,529,320 ms` (`+2495.37%`). Trong thực tế với nhiều người dùng độc lập, tranh chấp khóa chỉ xảy ra giữa các request của cùng một tài khoản.

![B4 tính đúng đắn giỏ hàng và đánh đổi độ trễ](../../kaggle/results/phase2-final-kaggle/chart_b4_cart_tradeoff.png)

### 3.3. Thứ tự khóa theo `foodId` (`OrderService`)
- **Vấn đề Phase 1:** Khi giỏ hàng có nhiều món theo thứ tự khác nhau (ví dụ `(1, 2)` và `(2, 1)`), giao dịch khóa từng món theo thứ tự chèn vào giỏ, tạo chu trình khóa AB-BA và gây deadlock MySQL `1213`.
- **Giải pháp Phase 2:** Sắp xếp khóa `foodId ASC` trước khi trừ kho (`reserveStock`) hoặc hoàn kho (`releaseOrderStockSorted`) theo đồ thị khóa một chiều (`users -> orders -> foods ASC`), trong khi vẫn giữ thứ tự hiển thị ban đầu trong `OrderDto.items`.
- **Phương pháp kiểm thử:** Kaggle CPU B6 (`INNODB_METRICS.lock_deadlocks` và log MySQL `1213`) và Maven `ConcurrencyCorrectnessTests` `C07`.
- **Kết quả trước và sau:** Trên Kaggle B6, Phase 1 ghi nhận trung vị **13** `[6..20]` deadlock trong `INNODB_METRICS` (khớp 100% với số dòng `1213` trong log server). Phase 2 ghi nhận **0** `[0..0]` deadlock trong suốt 3 lần chạy B6 (cũng như B4 và B7). Trong `C07` (Testcontainers MySQL 8.4), Phase 1 deadlock `5/5` vòng, còn Phase 2 đạt `5/5` vòng không lỗi `5xx` và giữ nguyên thứ tự giỏ `[2, 1]`.
- **Giới hạn kết luận:** Kết quả `0` deadlock chỉ có giá trị kết luận trong phạm vi bài đo Kaggle và bộ test `C07`; không tuyên bố hệ thống hoàn toàn miễn nhiễm deadlock ở mọi truy vấn hoặc gap lock trong tương lai (vì vậy `GlobalErrors` vẫn giữ ánh xạ SQL `1213`/`1205` sang `409 CONCURRENT_UPDATE`).

### 3.4. Conditional order transition (`OrderRepositoryImpl`, `OrderService`)
- **Vấn đề Phase 1:** Hủy đơn hoặc chuyển trạng thái dùng `save()` thông thường, dẫn tới hai request hủy đồng thời hoặc hủy và xác nhận chạy đua đều trả 200 OK và có nguy cơ hoàn kho hai lần.
- **Giải pháp Phase 2:** Ba câu lệnh cập nhật nguyên tử có điều kiện (`cancelOrderAtomic`, `confirmOrderAtomic`, `advanceStatusAtomic`) kiểm tra đồng thời `id`, danh sách trạng thái nguồn hợp lệ và `version = :expectedVersion`, chỉ thực hiện hoàn kho khi `updated == 1`.
- **Phương pháp kiểm thử:** Maven `ConcurrencyCorrectnessTests` `C03`, `C04`, `DatabaseMigrationAndQueryTests`, `OrderServiceTest` và Docker Compose E2E `scripts/test-endpoints.py` (không tách kịch bản hủy đơn riêng trên Kaggle).
- **Kết quả trước và sau:** Trong `C03` (5 luồng cùng hủy đơn `PENDING`), Phase 2 trả đúng `1` lần `200`, `4` lần `409 INVALID_ORDER_TRANSITION`, hoàn kho đúng `1` lần. Trong `C04` (đua xác nhận và hủy, cùng ca hủy từ `CONFIRMED`/`PROCESSING`), chỉ 1 bên thắng và vẫn bảo toàn `confirmedBy`/`confirmedAt`.
- **Giới hạn:** Trên Kaggle chưa có kịch bản tải cao riêng cho luồng hủy đơn, nên bằng chứng hoàn toàn nằm ở kiểm thử tích hợp MySQL 8.4 và E2E.

### 3.5. Optimistic locking, `ETag` và `If-Match` (`FoodController`, `FoodService`)
- **Vấn đề Phase 1:** `PUT /api/foods/{id}` ghi đè trực tiếp không kiểm tra version, khiến quản trị viên dùng dữ liệu cũ có thể ghi đè mất tồn kho vừa bán hoặc phục sinh món đã xóa mềm; ngoài ra quản trị viên không đọc được món `INACTIVE` qua API chi tiết.
- **Giải pháp Phase 2:** Thêm `@Version` trên `Food`/`Order`/`CartItem`, trả `ETag` trên `GET`/`POST`/`PUT`/`DELETE /api/foods`, bắt buộc `If-Match` hoặc `expectedVersion` cho mọi `PUT /api/foods/{id}` (`428 VERSION_PRECONDITION_REQUIRED` nếu thiếu, `409 CONCURRENCY_CONFLICT` nếu sai), cho phép `ADMIN` đọc món `INACTIVE`.
- **Phương pháp kiểm thử:** Maven `ConcurrencyCorrectnessTests` (`C05`, `C12`, `C13`), `FoodServiceTest`, `FoodCartSecurityTest` và Docker Compose E2E (`211/211`).
- **Kết quả trước và sau:** Loại bỏ hoàn toàn ghi đè dữ liệu cũ trong `C05`/`C12`/`C13` và E2E. Tuy nhiên, trường `version` và header `ETag` làm tăng nhẹ kích thước serialization của `FoodDto`, cùng với `CorrelationIdFilter` góp phần vào mức giảm thông lượng đọc B1 (`-16.27%`) và B2 (`-9.16%`) ở ngưỡng 200 đến 300 VUs trên 4 vCPU Kaggle.
- **Giới hạn:** `DELETE /api/foods/{id}` hỗ trợ `If-Match` tùy chọn và trả `ETag`, nhưng chưa bắt buộc `428` khi thiếu `If-Match`; bộ E2E `test-endpoints.py` chưa kiểm tra `ETag` trả về ở `POST /api/foods`.

### 3.6. Two-Stage Fetching trên `GET /api/orders` (`OrderRepository`)
- **Vấn đề Phase 1:** Thực thể `Order.items` dùng `LAZY` gây truy vấn `N+1` theo số đơn trên trang; nếu đổi thẳng sang `JOIN FETCH` kèm `Pageable` sẽ vướng cảnh báo `HHH000104` và phân trang sai trong bộ nhớ.
- **Giải pháp Phase 2:** Tách 2 bước: `findPageIds` lấy danh sách ID đúng theo `LIMIT/OFFSET`, rồi `findAllWithItemsByIds` tải kèm `items` cho các ID đó và sắp xếp lại theo thứ tự trang ban đầu.
- **Phương pháp kiểm thử:** Đo trực tiếp `Com_select` và `Questions` trên Kaggle trước tải B5 (20 request warm sau trừ chi phí hiệu chuẩn), kiểm tra phân trang `verify_b5_pagination`, và Maven `DatabaseMigrationAndQueryTests`.
- **Kết quả trước và sau:** Trên Kaggle, `Net Com_select/req` giảm từ **7.00** xuống **3.00** (`-57.14%`), `Net Questions/req` giảm từ **12.00** xuống **8.00** (`-33.33%`), kiểm tra phân trang đạt `3/3` lần chạy, `DatabaseMigrationAndQueryTests` xác nhận 0 cảnh báo `HHH000104`. Trên tải 100 VUs của B5 trên tập 5 đơn sau reset, RPS (`487.08 -> 486.55`, `-0.11%`) và P95 (`116.25 -> 116.11 ms`, `-0.12%`) gần như không đổi, còn P99 cải thiện nhẹ (`153.22 -> 146.37 ms`, `-4.47%`).

![B5 số câu lệnh SQL và độ trễ](../../kaggle/results/phase2-final-kaggle/chart_b5_sql_and_perf.png)

### 3.7. Composite indexes (`V2__phase2_concurrency_and_constraints.sql`)
- **Vấn đề Phase 1:** Truy vấn đơn hàng lọc theo trạng thái và loại đơn phải quét toàn bảng (`ALL`); lọc theo `user_id` và trạng thái chỉ dùng chỉ mục đơn `fk_orders_user`.
- **Giải pháp Phase 2:** Bổ sung 3 chỉ mục tổ hợp trong migration `V2`: `idx_foods_status_cat_id`, `idx_orders_user_status_created` và `idx_orders_status_type_created`.
- **Phương pháp kiểm thử:** Chạy `ANALYZE TABLE` + `EXPLAIN` trong mỗi lần chạy trên Kaggle (mẫu Run 1) và trong `DatabaseMigrationAndQueryTests` trên MySQL 8.4 (`seed.sql`).
- **Kết quả trước và sau:** Trên Kaggle `EXPLAIN`: `orders_user_statuses` chuyển từ `fk_orders_user` sang `idx_orders_user_status_created` (`Using index`); `orders_status_type` chuyển từ `type = ALL` (`NULL`) sang `idx_orders_status_type_created` (`type = range`, `Using index`). Tuy nhiên, trên cả MySQL 8.0.46 (Kaggle) lẫn MySQL 8.4 (Testcontainers), truy vấn `foods_active_category` vẫn chọn `fk_foods_category` và không dùng `idx_foods_status_cat_id` do bảng `foods` trong `seed.sql` chỉ có 18 dòng; truy vấn tìm kiếm `/api/foods/search` dùng `LOWER(...) LIKE '%q%'` cũng không tận dụng được B-tree index.
- **Hạng mục chưa xác minh:** Chưa đo `EXPLAIN ANALYZE` trên bộ dữ liệu lớn giả lập `D1..D3` (`ADR-003`), nên không khẳng định hiệu quả thực tế của `idx_foods_status_cat_id` hay cải thiện tốc độ tìm kiếm.

### 3.8. Flyway và database constraints (`V1`, `V2`, `U2`, `Phase1BaselineValidator`)
- **Vấn đề Phase 1:** Không có công cụ quản lý phiên bản schema ngoài `schema.sql`, không có cột `version` và không có `CHECK` ở tầng DB bảo vệ giá, tồn kho và số lượng món.
- **Giải pháp Phase 2:** Tích hợp Flyway (`V1` khớp `schema.sql`, `V2` thêm 3 cột `version`, 5 `CHECK` và 3 composite index), thêm `Phase1BaselineValidator` chặn baseline sai schema/dữ liệu bẩn, bật `ddl-auto: validate`, và cung cấp script rollback thủ công [U2__phase2_rollback_manual.sql](migrations/U2__phase2_rollback_manual.sql).
- **Phương pháp kiểm thử:** Maven `DatabaseMigrationAndQueryTests` (7/7 trên MySQL 8.4) và kiểm tra bảng `flyway_schema_history` trên Kaggle trước mọi lượt chạy Phase 2 (`V1 BASELINE`, `V2 SQL`).
- **Kết quả:** Xác nhận nâng cấp nguyên vẹn dữ liệu Pha 1, chặn vi phạm 5 `CHECK` bằng mã MySQL `3819`, và Mục B của `U2` khôi phục `fk_orders_user` an toàn không lỗi `1553`.
- **Giới hạn:** Chưa có ca test riêng cho điều kiện validator từ chối bảng đã có sẵn cột `version`, và kiểm thử `U2` chạy trực tiếp qua JDBC chứ chưa mô phỏng sự cố cắt ngang DDL giữa lúc nâng cấp.

### 3.9. Cải tiến bảo mật, kiểm soát dữ liệu vào và truy vết
- **Vấn đề Phase 1:** Chưa giới hạn tần suất `/api/auth/register`, chưa giới hạn kích thước JSON theo luồng trên endpoint auth, `GlobalErrors` trả `500` cho lỗi ràng buộc hoặc khóa cạnh tranh, `MySqlAccountRepository` nuốt `ConcurrencyFailureException`, và thiếu mã `X-Correlation-Id` xuyên suốt log và response.
- **Giải pháp Phase 2:** Mở rộng `LoginIpFilter` và `LoginRateLimiter` tách 3 bảng đếm cho `/api/auth/register` (`30` req/IP/900s -> `429`), thêm `AuthJsonAdvice` chặn payload vượt `16384` byte (`413`), chuẩn hóa `GlobalErrors` (`1213`/`1205` -> `409 CONCURRENT_UPDATE`, `3819`/`1062`/`1452` -> `409 CONFLICT`, `1406`/`1264` -> `400 VALIDATION_ERROR`, ẩn chi tiết SQL khỏi client), bổ sung `CorrelationIdFilter`, và gỡ bỏ 3 thư viện `jjwt-*` dư thừa ở `pom.xml`.
- **Phương pháp kiểm thử:** Maven (`AuthIntegrationTest`, `AuthWebAndServiceTest`, `RateLimiterTest`, `LoginIpFilterTest`, `OrderWebTest`, `FoodCartSecurityTest`) và E2E `test-endpoints.py` (`211/211`), cùng phân tích log server trên Kaggle.
- **Kết quả:** Trên Kaggle B4/B6, log forensics xác nhận `0` thông báo lỗi SQL rò rỉ ra client và `0` exception không kiểm soát trên Phase 2; mọi ca `429`/`413`/RBAC đều đạt trong bộ test Maven.
- **Hạng mục chưa xác minh:** Chưa thực hiện quét lại OWASP ZAP trên mã nguồn Phase 2 (báo cáo cũ `e163fbbf` từ Pha 1 vẫn còn `SEC-01`..`SEC-05`); `LoginRateLimiter` hiện lưu trạng thái trong RAM đơn node và chưa cấu hình tin cậy `X-Forwarded-For` sau reverse proxy.

---

## 4. Tách biệt nguồn bằng chứng và các hạng mục không đạt / chưa xác minh

<<<<<<< HEAD
### 4.1. Độ trễ `B4` Cart (`P95: 18.29ms -> 133.51ms`) và Tỷ lệ lỗi `2.78%`
Đây là sự đánh đổi quan trọng và minh bạch nhất của Pha 2:
1. **Vì sao `B4` P95 tăng từ `18.29ms` lên `133.51ms` và RPS giảm từ `766.86` xuống `558.30`?**
   Trong [`b4_cart.js`](../../kaggle/script/benchmarks/b4_cart.js), kịch bản mở tối đa **100 VUs** nhưng chỉ xoay vòng trên **3 tài khoản khách hàng** (`an`, `binh`, `chi`), tức trung bình ~33 VUs đồng thời đập vào **cùng 1 tài khoản**.
   - Ở Pha 1, `CartService.addToCart` không khóa bản ghi người dùng, chạy song song tự do nên độ trễ thấp (`18.29ms`), nhưng trả giá bằng **lost update nghiêm trọng** (`C10`: 5 luồng `+1` từ `1` chỉ ra `2` thay vì `6`) và nguy cơ đụng khóa duy nhất `uq_carts_user` khi tạo giỏ lần đầu.
   - Ở Pha 2, `OD-03` sử dụng `UserRepository.lockIdForUpdate(userId)` khóa dòng `users` làm SQL đầu tiên trong giao dịch ghi giỏ hàng. Khi ~33 VUs cùng sửa giỏ của một tài khoản cùng lúc, các request phải **xếp hàng tuần tự** trên khóa dòng `users` đó, làm P95 tăng lên `133.51ms` (vẫn nằm dưới ngưỡng `p(95) < 300ms` của `b4_cart.js`).
   - Lưu ý: Trên thực tế sản phẩm với hàng trăm khách hàng khác nhau (`userId` phân tán), các giao dịch khóa trên các dòng `users` khác nhau nên **không tranh chấp chéo lẫn nhau**.
2. **Vì sao `B4` có tỷ lệ `http_req_failed = 2.78%` (936 / 33,627)?**
   Phân tích trực tiếp mã nguồn [`b4_cart.js`](../../kaggle/script/benchmarks/b4_cart.js#L47-L59) và `seed.sql` xác nhận nguyên nhân nằm ở **dữ liệu kịch bản test, không phải lỗi concurrency**:
   - 50% số iteration gọi `POST /api/cart/items` với `const foodId = Math.floor(Math.random() * 18) + 1;`.
   - Trong `seed.sql`, món ăn ID **`12` (`Bánh flan`)** có trạng thái **`INACTIVE`** (`Đã ngừng bán`).
   - Theo đúng quy tắc nghiệp vụ `FoodService.getAvailableFood()`, thêm món `INACTIVE` vào giỏ bị từ chối với HTTP `409 FOOD_UNAVAILABLE` (mà k6 tính là `http_req_failed`).
   - Xác suất kỳ vọng lý thuyết là $0.50 \times \frac{1}{18} = 2.778\%$, khớp sát với thực đo **2.78%** (936 / 33,627 trong Pha 2; 2.75% trong Pha 1).

### 4.2. Giới hạn CPU của `B3` Auth & `B0` Historical (`BCrypt cost=10`)
- Tại `B3` (`POST /api/auth/token`), thông lượng đạt `62.51 RPS` (`P50 = 64.11ms`) ở Pha 2 so với `63.50 RPS` (`P50 = 62.28ms`) ở Pha 1.
- Mức trần ~62 đến 64 RPS là giới hạn vật lý của phép băm **BCrypt cost factor = 10** ($2^{10}$ vòng Blowfish) trên CPU thực nghiệm. Dự án **chủ ý không hạ cost factor của BCrypt** hay bỏ xác thực để làm đẹp con số `B0`/`B3`, tuân thủ nguyên tắc bảo mật mật khẩu của Pha 1.

### 4.3. Đánh giá `IMP-14` (Cấu hình HikariCP và Tomcat trong thực nghiệm)
Trong `application.yml`, ứng dụng giữ nguyên cấu hình mặc định của Spring Boot (HikariCP `maximum-pool-size = 10`, Tomcat `threads.max = 200`); riêng khi chạy 8 kịch bản benchmark đối chứng từ `B0` đến `B7` (lên tới 300 VUs ở `B1`, 500 VUs ở `B0`), biến môi trường `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50` được thiết lập cho cả hai pha và ghi nhận **0 `ConnectionTimeout`**, **0 lỗi `5xx`** do cạn kiệt kết nối. Theo đúng chính sách bằng chứng của `ADR-004`, không thực hiện điều chỉnh tham số pool hay thread trong cấu hình ứng dụng khi chưa có dấu hiệu nghẽn thực tế.

---

## 5. Đối chứng Kaggle CPU ngày 09/12/2026

Máy đo có 4 vCPU Intel Xeon 2.20 GHz, 31.35 GiB RAM, Ubuntu 24.04.5, MySQL 8.0.46 và OpenJDK 21.0.13.1. Hai pha cùng dùng k6 v0.56.0, JVM `-Xms2g -Xmx6g`, tối đa 50 kết nối HikariCP và 200 luồng Tomcat. [Manifest](../../kaggle/results/phase2-final-kaggle/kaggle_environment_manifest.json) ghi mã băm hai JAR.

### 5.1. Thông lượng và độ trễ

Mỗi ô ghi **Pha 1 → Pha 2** theo [JSON gốc](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json). Mã thoát 99 cho biết có ngưỡng k6 bị vượt. B3 chỉ đặt ngưỡng tỷ lệ lỗi. B6 không có ngưỡng.

| Kịch bản | RPS | P50 (ms) | P95 (ms) | P99 (ms) | HTTP lỗi (%) | Mã thoát k6 |
|---|---:|---:|---:|---:|---:|---:|
| B0 · Tải lịch sử | 99.50 → 98.08 | 1058.56 → 1036.36 | 8677.39 → 9075.08 | 10551.75 → 10619.13 | 0.00 → 0.00 | 99 → 99 |
| B1 · Thực đơn | 1110.98 → 897.96 | 39.01 → 56.99 | 168.27 → 229.24 | 295.30 → 391.74 | 0.00 → 0.00 | 99 → 99 |
| B2 · Tìm kiếm | 1175.53 → 1062.41 | 14.44 → 18.58 | 86.64 → 114.20 | 118.40 → 152.43 | 0.00 → 0.00 | 0 → 0 |
| B3 · Đăng nhập | 21.80 → 21.72 | 221.38 → 218.44 | 597.80 → 610.18 | 640.76 → 672.23 | 0.00 → 0.00 | 0 → 0 |
| B4 · Giỏ hàng | 479.64 → 188.47 | 38.77 → 108.30 | 102.84 → 623.75 | 137.76 → 738.10 | 0.0035 → 0.0000 | 0 → 99 |
| B5 · Danh sách đơn | 487.34 → 515.56 | 24.04 → 20.99 | 118.22 → 101.16 | 150.18 → 131.41 | 0.00 → 0.00 | 0 → 0 |
| B6 · Đặt đơn | 142.90 → 99.66 | 16.05 → 39.59 | 37.54 → 99.16 | 49.41 → 125.57 | 46.85 → 46.09 | 0 → 0 |
| B7 · Tải hỗn hợp | 382.03 → 369.60 | 83.51 → 84.06 | 486.48 → 715.81 | 2607.03 → 2312.39 | 0.00 → 0.00 | 99 → 0 |

![So sánh RPS và P95](../../kaggle/results/phase2-final-kaggle/kaggle_rps_p95_comparison.png)

B0 và B1 vượt ngưỡng P95 ở cả hai pha. B2 vẫn đạt ngưỡng dù P95 tăng. B7 có P95 cao hơn nhưng P99 giảm xuống dưới 2,500 ms nên Pha 2 đạt ngưỡng.

### 5.2. Đánh đổi giữa tốc độ và tính đúng đắn

- **B4** dùng 17 món đang bán và tối đa 100 VU trên 3 tài khoản. Pha 1 có 1 lần thêm món không trả 200. Pha 2 không có request lỗi nhưng RPS giảm 60.7% và P95 vượt ngưỡng 300 ms. Khóa theo tài khoản khiến các giao dịch ghi cùng giỏ phải chờ nhau. Kịch bản chỉ kiểm tra HTTP status, chưa đối soát số lượng cuối giỏ.
- **B5** giảm từ 7 xuống 3 SELECT/request và từ 12 xuống 8 `Questions`/request trong phép đo 20 request trả về 5 đơn mỗi lần. Cả hai pha đạt 5/5 kiểm tra phân trang. RPS tăng 5.8%, P95 giảm 14.4%.
- **B6** giảm từ 186 xuống 156 đơn thành công trong kịch bản 40 giây. Số lần chờ khóa dòng tăng từ 519 lên 3,181, tổng thời gian chờ tăng từ 7,961 lên 103,378 ms. Pha 1 có 22 phản hồi 5xx khi đặt đơn và lệch 11 suất. Pha 2 có 0 phản hồi 5xx và đối soát đúng 275 suất. Số phản hồi 400 tăng từ 4 lên 15, còn 409 giảm từ 2,666 xuống 1,841. Script không tách mã lỗi nghiệp vụ.

![Số SELECT và phản hồi đặt đơn](../../kaggle/results/phase2-final-kaggle/kaggle_b5_b6_correctness.png)

Đọc hai nhãn `400 EMPTY_CART` và `5xx Deadlock` trong hình gốc theo nhóm HTTP 400 và 5xx. Biểu đồ không xác nhận nguyên nhân lỗi.

Xem [đối soát từng món, số lượt đặt đơn và giới hạn phép đo](../../kaggle/results/phase2-final-kaggle/README.md).
=======
| Nguồn bằng chứng | Phạm vi khẳng định hợp lệ | Tình trạng trên `HEAD` |
|---|---|---|
| **Kaggle CPU Version 3 (3 lần chạy)** | Hiệu năng `B0..B7`, N+1 `Com_select`, `EXPLAIN` trên seed, B4 lost updates, B6 bảo toàn tồn kho, deadlock `INNODB_METRICS`, đánh đổi lock time | Đã chạy thực tế (`4,122.35s`) |
| **Maven + Testcontainers MySQL 8.4** | `123/123` (14 lớp test: ArchUnit `5/5`, Migration/U2 `7/7`, Concurrency `C01..C13`, Auth/RBAC/Unit) | Đã chạy thực tế trên `HEAD` |
| **Docker Compose E2E (`test-endpoints.py`)** | `211/211` kiểm thử hộp đen REST API end-to-end | Đã chạy thực tế trên `HEAD` |
| **Python reset test (`test_reset_database.py`)** | `7/7` unit test mock kiểm tra tham số và mã thoát harness reset | Đã chạy thực tế trên `HEAD` |
| **Chưa có bằng chứng thực nghiệm** | Quét OWASP ZAP mới sau Phase 2; `EXPLAIN ANALYZE` trên bộ dữ liệu lớn `D1..D3`; parameter sweep Actuator/JFR cho Hikari/Tomcat (`IMP-14`); mô phỏng lỗi cắt ngang DDL trong `U2`; test riêng validator từ chối cột `version` sẵn có; `Idempotency-Key` cho checkout (`DEFERRED` tại `ADR-004`) | Công bố minh bạch là chưa xác minh / trì hoãn |
>>>>>>> origin/TungBeng
