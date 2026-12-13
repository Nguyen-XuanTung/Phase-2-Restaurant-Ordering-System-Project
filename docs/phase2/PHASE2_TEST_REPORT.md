# Báo cáo kiểm thử và xác minh chất lượng Pha 2: ByteMe

- **Dự án:** ByteMe Restaurant Ordering System
- **Nhánh:** `TungBeng`
<<<<<<< HEAD
- **Phạm vi:** Kiểm thử đơn vị, kiểm thử kiến trúc (ArchUnit), kiểm thử tích hợp MySQL 8.4 (Testcontainers), kiểm thử đồng thời (`C01` đến `C13`), kiểm thử rollback `U2`, kiểm thử bảo mật đăng ký và xử lý ngoại lệ.
**Lưu ý môi trường:** Toàn bộ bộ kiểm thử Maven (123/123) và kịch bản Docker Compose E2E (211/211 trên cổng cô lập `18081` / `13306`, `cleanup=True`, `fatal=None`) được xác minh sau đợt sửa có mục tiêu trên Windows và Docker MySQL 8.4. Kết quả `test_reset_database.py` (7/7) và benchmark local thuộc mốc `155f971`. Mục 5.4 dùng [đối chứng Kaggle ngày 09/12/2026](../../kaggle/results/phase2-final-kaggle/README.md).
=======
- **Phạm vi:** Kiểm thử đơn vị, kiểm thử kiến trúc (ArchUnit), kiểm thử tích hợp MySQL 8.4 (Testcontainers), kiểm thử đồng thời (`C01` đến `C13`), kiểm thử rollback `U2`, kiểm thử bảo mật đăng ký và xử lý ngoại lệ, kiểm thử E2E Docker Compose và benchmark đối chứng Kaggle CPU.
- **Trạng thái kiểm chứng trên `HEAD` (`c4835df`, mã nguồn Java tại `69a1a55`):**
  - Bộ kiểm thử Maven (`.\mvnw.cmd -B test`): **123/123 PASS** (0 fail, 0 error, 0 skip) qua 14 lớp test với MySQL 8.4 Testcontainers.
  - Bộ kiểm thử E2E API trên Docker Compose cô lập (`python -X utf8 scripts/test-endpoints.py`): **211 passed, 0 failed**, `cleanup=True`, `fatal=None` (cổng `18081` / `13306`).
  - Unit test công cụ reset (`python -X utf8 scripts/test_reset_database.py`): **7/7 OK** (mock `subprocess.run`).
  - Benchmark đối chứng Kaggle CPU ([Notebook Version 3](https://www.kaggle.com/code/tungbeng/byteme-phase-2-benchmark)): đã chạy thật **3 cặp lần đo độc lập (`B0` đến `B7`)** cùng smoke test ban đầu; chi tiết số liệu tại [báo cáo Kaggle Version 3](../../kaggle/results/phase2-final-kaggle/README.md).
>>>>>>> origin/TungBeng

---

## 1. Tổng hợp kết quả xác minh đa tầng

<<<<<<< HEAD
| Tầng / Bộ kiểm thử | Công cụ / Lệnh thực thi | Kết quả xác minh | Ghi chú trọng tâm |
| :--- | :--- | :--- | :--- |
| **Toàn bộ Maven Test Suite** | `mvn -B test` | **123/123 PASS** (0 fail, 0 error, 0 skip) | 14 lớp test (Unit, WebMvc, ArchUnit, Testcontainers MySQL 8.4) |
| **Kiến trúc phân tầng** | `ArchitectureTest` (ArchUnit 1.4.1) | **5/5 PASS** | Xác minh `..service..` không phụ thuộc Web/JPA/JDBC và không gọi `JpaRepository.flush` |
| **Migration, Guard, CHECK, U2, EXPLAIN** | `DatabaseMigrationAndQueryTests` | **7/7 PASS** | Flyway `V1 -> V2`, `Phase1BaselineValidator`, upgrade `schema.sql`, rollback `U2` khôi phục `fk_orders_user` và migrate lại `V2`, 5 `CHECK`, Two-Stage Fetch <= 3 SQL, `EXPLAIN` |
| **Đồng thời tích cực (`C01` đến `C13`)** | `ConcurrencyCorrectnessTests` | **13/13 PASS** | Chứng minh trên MySQL 8.4 thật; gồm `ADMIN` đọc/mở bán lại món `INACTIVE` (`C12`) và chặn stale metadata/`DELETE` vs `PUT` (`C13`) |
| **Black-box API trên Docker Compose** | `python -X utf8 scripts/test-endpoints.py` | **211/211 PASS** (`0` fail, `cleanup=True`, `fatal=None`) | Xác minh `ADMIN` đọc và mở bán lại món `INACTIVE`, `DELETE` trả `ETag`, `428` cho cả metadata, `409`, checkout, hủy đơn |
| **Database Reset Harness** | `python -X utf8 scripts/test_reset_database.py` | **7/7 OK** (mốc `155f971`) | Kiểm tra reset logic `scripts/reset-db.sql` về trạng thái D0 |
| **Đo SQL N+1 trực tiếp (`GET /api/orders`)** | Local (`155f971`) và Kaggle ngày 09/12/2026 | Pha 2 có 3 SELECT và 8 `Questions`/request | Local Pha 1 có 16 `Questions`. Kaggle Pha 1 có 7 SELECT và 12 `Questions`/request. |
| **Đối soát kho B6** | Local (`155f971`) và Kaggle ngày 09/12/2026 | Pha 2 local có 166 phản hồi 201, 0 lỗi 5xx. Pha 2 Kaggle có 156 phản hồi 201, 15 phản hồi 400, 0 lỗi 5xx. | Pha 2 bảo toàn tồn kho cả 5 món ở cả hai môi trường. |
=======
| Tầng / Bộ kiểm thử | Công cụ / Môi trường | Kết quả xác minh | Ghi chú phạm vi |
|---|---|---|---|
| **Toàn bộ Maven Test Suite** | `mvnw -B test` (MySQL 8.4 Testcontainers) | **123/123 PASS** | 14 lớp test (`HEAD`) |
| **Kiến trúc phân tầng (`..service..`)** | `ArchitectureTest` (ArchUnit 1.4.1) | **5/5 PASS** | Kiểm tra `..service..` không phụ thuộc `..controller..`, Web, JPA, Hibernate, JDBC và không gọi `JpaRepository.flush` |
| **Migration, Guard, CHECK, U2, EXPLAIN** | `DatabaseMigrationAndQueryTests` | **7/7 PASS** | Flyway `V1 -> V2`, `Phase1BaselineValidator`, upgrade `schema.sql`, rollback Mục B `U2` qua JDBC, 5 `CHECK`, Two-Stage Fetch `<= 3` SQL, `EXPLAIN` trên seed |
| **Đồng thời tích cực (`C01` đến `C13`)** | `ConcurrencyCorrectnessTests` (MySQL 8.4) | **13/13 PASS** | Chứng minh bất biến từng ca cạnh tranh và hợp đồng `ETag`/`If-Match` |
| **Black-box API trên Docker Compose** | `scripts/test-endpoints.py` | **211/211 PASS** | Đã chạy lại trên `HEAD` (`69a1a55`), chưa kiểm tra `ETag` trên `POST /api/foods`, `413` hay `429 REGISTER_RATE_LIMITED` |
| **Database Reset Harness** | `scripts/test_reset_database.py` | **7/7 OK** | Unit test mock `subprocess.run` kiểm tra tham số bảo vệ an toàn |
| **Kaggle CPU Benchmark (3 runs)** | Notebook Version 3 (MySQL 8.0.46, k6 v0.56.0) | Correctness Phase 2: **8/8 suites `3/3 PASS`**; Threshold k6: đạt ở `B2, B3, B5`, vượt ở `B0, B1, B4, B7`, `NO_PERF_THRESHOLD` ở `B6` | Tách biệt hoàn toàn trạng thái threshold hiệu năng và trạng thái đúng đắn dữ liệu; P1 fail correctness ở B4 (`2,937` lost updates) và B6 (`13` oversold, `13` deadlocks, `24` lỗi 5xx) |
>>>>>>> origin/TungBeng

---

## 2. Chi tiết bộ kiểm thử Maven (123 tests / 14 test classes)

| STT | Lớp kiểm thử | Loại kiểm thử | Số test | Kết quả | Nội dung chính |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | `ArchitectureTest` | ArchUnit 1.4.1 | 5 | **5/5** | Ranh giới tầng `controller` -> `service` -> `repository`; cấm `..service..` import Web/JPA/Hibernate/SQL hoặc gọi phương thức `JpaRepository` |
| 2 | `DatabaseDesignTests` | Testcontainers MySQL 8.4 | 10 | **10/10** | Kiểm chứng thiết kế 7 bảng Pha 1 qua `db/schema.sql` + `db/seed.sql` |
| 3 | `DatabaseMigrationAndQueryTests` | Testcontainers MySQL 8.4 | 7 | **7/7** | Flyway `V1->V2`, `Phase1BaselineValidator`, upgrade `schema.sql->V2`, rollback `U2` trên DB cô lập và migrate lại `V2`, 5 `CHECK`, Two-Stage Fetch <= 3 SQL, `PersistenceContextSync`, `EXPLAIN` |
| 4 | `ConcurrencyCorrectnessTests` | Testcontainers MySQL 8.4 | 13 | **13/13** | Xác minh `C01` đến `C13` qua HTTP `TestRestTemplate` và Service trên MySQL 8.4 thật |
| 5 | `FoodServiceTest` | Unit Test (Mockito) | 13 | **13/13** | Logic CRUD món ăn, `getFoodByIdForAdmin`, `428`/`409`/`If-Match`/`expectedVersion`, `deleteFood` hỗ trợ `If-Match`, `decrementStockAtomic` & `incrementStockAtomic` |
| 6 | `OrderServiceTest` | Unit Test (Mockito) | 11 | **11/11** | Tạo đơn, quy tắc `DINE_IN`/`DELIVERY`, thứ tự trừ/hoàn kho `foodId ASC` trong khi giữ thứ tự `OrderDto.items`, state machine |
| 7 | `OrderWebTest` | `@WebMvcTest` | 11 | **11/11** | RBAC Order, validation, ánh xạ `GlobalErrors` (`OptimisticLockingFailureException`, `PessimisticLockingFailureException`, `TransactionSystemException` bọc `1213`/`1205` -> `409`), thông điệp trung lập, `X-Correlation-Id` |
| 8 | `FoodCartSecurityTest` | `@WebMvcTest` | 11 | **11/11** | RBAC Food/Cart, `ADMIN` đọc món `INACTIVE` với `ETag`, `DELETE` trả `ETag` và kiểm tra `If-Match`, validation biên cột, `428`, `409` |
| 9 | `OrderIntegrationTest` | Testcontainers MySQL 8.4 | 14 | **14/14** | Luồng end-to-end Cart -> Checkout -> Confirm/Status/Cancel với Flyway `V1/V2` |
| 10 | `AuthIntegrationTest` | Testcontainers MySQL 8.4 | 10 | **10/10** | Đăng ký, đăng nhập RS256 JWT, spam đăng ký `429`, giới hạn body `16384`/`16385` (`413`), MySQL thực tế `3819`/`1406`/`1264` |
| 11 | `AuthWebAndServiceTest` | `@WebMvcTest` + Unit | 10 | **10/10** | Giới hạn kích thước body đọc theo luồng `413`, JSON khắt khe Auth, phân loại `GlobalErrors` (`3819`, `1406`, `1264`, `1213`, `1452`, `1045`) không lộ SQL/secret |
| 12 | `AdaptersTest` | Unit Test | 2 | **2/2** | `BCryptPasswordHasher` và `LocalRsaTokenIssuer` |
| 13 | `RateLimiterTest` | Unit Test | 4 | **4/4** | `LoginRateLimiter` tách quota `loginIp`/`loginEmail`/`registerIp`, dọn bucket hết hạn và tránh khóa toàn cục khi đầy bảng |
| 14 | `LoginIpFilterTest` | Unit Test | 2 | **2/2** | `LoginIpFilter` trích xuất IP thật cho cả login và register, trả `429` kèm `Retry-After` mà không khóa chéo luồng login |
| **Tổng** | **14 test classes** | **Đa tầng** | **123** | **123/123** | **0 failures, 0 errors, 0 skipped** |

> [!NOTE]
> Tệp [`Phase1ConcurrencyProbe.java`](../../src/test/java/org/example/Phase1ConcurrencyProbe.java) giữ nguyên cấu trúc các assertion làm bằng chứng lỗi đồng thời của Pha 1; tệp này không chạy trong `./mvnw test` mặc định do quy ước tên `*Probe.java` của Surefire.

---

## 3. Kiểm chứng chi tiết lớp đồng thời (`ConcurrencyCorrectnessTests` C01 đến C13)

Mười ba kịch bản trong [`ConcurrencyCorrectnessTests.java`](../../src/test/java/org/example/concurrency/ConcurrencyCorrectnessTests.java) dùng `CountDownLatch` đồng bộ xuất phát đồng thời trên MySQL 8.4 thật, đối chứng trực diện với 10 probe `C01` đến `C10` của Pha 1 và mở rộng thêm ca `C11` đến `C13`:

| Kịch bản | Thiết lập thực nghiệm Pha 2 | Pha 1 (`Phase1ConcurrencyProbe`) | Kết quả Pha 2 (`ConcurrencyCorrectnessTests`) | Bất biến được chứng minh |
| :--- | :--- | :--- | :--- | :--- |
| **C01** | 20 khách đặt đồng thời món `id=1` (`stock=10`, mỗi khách 1 suất) | Oversell & Lost Update / Deadlock 1213 | **Đúng 10 đơn `201`, 10 phản hồi `409 INSUFFICIENT_STOCK`, 0 lỗi `5xx`**. `stock_quantity = 0`, `version = initialVersion + 10`, tổng bán = `10` | `INV-01`, `INV-02` |
| **C02** | 10 luồng cùng gửi `POST /api/orders` trên cùng tài khoản (`userId=4`) | Deadlock `CannotAcquireLockException` | **Đúng 1 đơn `201`, 9 phản hồi `400 EMPTY_CART`, 0 lỗi `5xx`**. Tồn kho trừ 1 lần, giỏ hàng sạch | `INV-03`, `INV-07` |
| **C03** | 5 luồng cùng hủy đơn `PENDING` (`id=1001`) qua `DELETE /api/orders/1001` | 2 luồng cùng trả `200`, lost update hoàn kho | **Đúng 1 phản hồi `200`, 4 phản hồi `409 INVALID_ORDER_TRANSITION`, 0 lỗi `5xx`**. Hoàn kho đúng 1 lần (`+2` món 1, `+2` món 5) | `INV-04`, `INV-05` |
| **C04** | Part A: 5 lượt đua `Employee confirm` vs `Customer cancel`; Part B: Employee hủy `1002`/`1003` | Cả 2 cùng trả `200` với trạng thái mâu thuẫn | **Đúng 1 bên `200`, bên còn lại `409 INVALID_ORDER_TRANSITION`** (0 lần cả hai thắng). Giữ nguyên `confirmedBy` & `confirmedAt` khi hủy | `INV-05`, Audit Trail |
| **C05** | Test `ETag` trên response `PUT`, `428` thiếu precondition, `409` stale version, Two-Admin concurrent `PUT`, Admin `PUT` vs checkout | Admin ghi đè mù mất 5 suất đã checkout | `428 VERSION_PRECONDITION_REQUIRED`, `409 CONCURRENCY_CONFLICT` chặn form cũ và đua 2 Admin; 6 lượt đua bảo toàn công thức tồn kho, `0` lỗi `5xx` | `ADR-002` / `OD-02` |
| **C06** | 5 lượt chạy đồng thời `orderService.create(4L)` và `cartService.addToCart(4L, food 3, qty 2)` | Không kiểm soát thứ tự snapshot | Tổng số lượng món 3 trong đơn mới + giỏ còn lại bằng chính xác `2` (tuần tự hóa qua Lock Anchor `users`) | `INV-06`, `INV-07` |
| **C07** | 5 vòng x 8 khách đặt đồng thời món `(1, 2)` và `(2, 1)` đảo ngược (`stock=5` mỗi món) | **5/5 lượt dính Deadlock 1213** | **5/5 vòng: đúng 5 đơn `201`, 3 phản hồi `409 INSUFFICIENT_STOCK`, 0 lỗi `5xx`**. Giữ thứ tự giỏ `[2, 1]` | `ADR-001` (`foodId ASC`) |
| **C08** | Giỏ gồm món 1 (đủ) và món 14 (`stock=1 < 2`, rồi `INACTIVE`) khi checkout | An toàn nhờ `@Transactional` | Rollback toàn bộ: ném `INSUFFICIENT_STOCK` / `FOOD_UNAVAILABLE`, giữ nguyên tồn kho món 1, không tạo đơn | Atomicity |
| **C09** | Gửi `POST /api/orders` thành công, sau đó gửi lại lần 2 (mô phỏng retry sau timeout) | `400 EMPTY_CART` | Lần 1 `201`, lần 2 `400 EMPTY_CART`, tổng đơn của user tăng `1` và kho trừ đúng `1` lần | `ADR-004` (`OD-06`) |
| **C10** | Part A: 10 luồng `addToCart(+1)` trên món đã có `qty=2`; Part B: 8 luồng `addToCart(+1)` cho `userId=6` chưa có giỏ | Lost update (`1 -> 2`); race `uq_carts_user` | Part A: **10/10 trả `200`, `finalQty = 12`**. Part B: **8/8 trả `200`, đúng `1` dòng `carts`, `finalQty = 8`** | `INV-06`, First-Cart Race |
| **C11** | Admin `DELETE /api/foods/{id}` (ngừng bán `INACTIVE`) đồng thời với Customer checkout nhiều vòng | Chưa kiểm chứng dưới `REPEATABLE READ` | Chỉ nhận `201` (trước deactivate) hoặc `409 FOOD_UNAVAILABLE`, `0` lỗi `500` và không báo nhầm `INSUFFICIENT_STOCK` | `OD-01`, `INV-08` |
| **C12** | Ngừng bán món (`DELETE`), công khai/Customer/Employee đọc `404`, Admin đọc `INACTIVE` với `ETag`, nhập kho và mở bán lại | Admin không đọc được món `INACTIVE` (`404`) | `DELETE` trả `204` kèm `ETag`; public nhận `404`; `ADMIN` đọc `200` kèm `ETag`, mở bán lại thành công | `ADR-002` |
| **C13** | Hai Admin sửa metadata đồng thời, `PUT` metadata thiếu/sai version, `DELETE` tuần tự/đồng thời với `PUT` | `PUT` metadata thiếu version ghi đè hoặc phục sinh món đã xóa | `PUT` thiếu version trả `428`; stale version trả `409`; không phục sinh món đã `DELETE` | `ADR-002` |

---

## 4. Kiểm chứng migration, ràng buộc dữ liệu & truy vấn (`DatabaseMigrationAndQueryTests`)

Bảy bài kiểm thử trong [`DatabaseMigrationAndQueryTests.java`](../../src/test/java/org/example/DatabaseMigrationAndQueryTests.java) chạy trên các container MySQL 8.4 độc lập (`FRESH_MYSQL` và `PHASE1_MYSQL`):
1. **`freshDbRunsV1AndV2MigrationsAndEnforcesAllCheckConstraints`:** Xác nhận `flyway_schema_history` có `version 1` và `version 2` (`success=true`); 3 cột `version` `bigint NOT NULL DEFAULT 0`; 3 composite index mới và không có index dư cho `order_items`; xác minh MySQL trả mã lỗi `3819` khi vi phạm từng ràng buộc trong 5 `CHECK`.
2. **`existingPhase1DbUpgradesViaFlywayBaselineAndPreservesSeedDataAndTotals`:** Khởi tạo DB bằng `db/schema.sql` + `db/seed.sql` (0 cột `version`), chạy Flyway với `Phase1BaselineValidator`. Kết quả: `version 1 (BASELINE)` và `version 2 (SQL)` thành công; bảo toàn nguyên vẹn toàn bộ số dòng ở 7 bảng và tổng tiền 8 đơn seed (`1001`..`1008`).
3. **`orderListingUsesConstantQueryCountWithoutHhh000104AndPreservesTotalsAndOrder`:** Với trang kích thước `1, 5, 20, 50`, số lượng prepared statements đều `<= 3`; trang vượt biên (`page=1000`) và bộ lọc rỗng đều `<= 2`; tổng tiền và thứ tự `createdAt DESC` khớp; 0 cảnh báo `HHH000104`.
4. **`atomicRepositoryHelpersSyncOnlyTargetEntityInL1CacheAndRespectVersions`:** Chứng minh `PersistenceContextSync.refreshIfManaged` chỉ làm mới đúng `Food`/`Order` bị cập nhật nguyên tử, giữ nguyên `User` và `Cart` trong L1 cache, đồng thời xác nhận 3 hàm chuyển trạng thái đơn từ chối sai version/trạng thái.
5. **`explainQueriesVerifyMysql84PlansForFoodsAndOrders`:** Chạy `ANALYZE TABLE` và `EXPLAIN` trên dữ liệu nhỏ `seed.sql` (18 món / 38 đơn): `foods` chọn `fk_foods_category` (còn `idx_foods_status_cat_id` nằm ở `possible_keys`); `orders` chọn `idx_orders_user_status_created` và `idx_orders_status_type_created`; `order_items` dùng `uq_order_items_order_food`.
6. **`flywayBaselineGuardRejectsForeignIncompleteOrDirtySchemasWithoutPartialMutation`:** Kiểm chứng [`Phase1BaselineValidator`](../../src/main/java/org/example/platform/config/Phase1BaselineValidator.java) ném `FlywayException` cho 3 tình huống: bảng ngoại lai, thiếu bảng Pha 1 và dữ liệu vi phạm `CHECK`.
7. **`u2ManualRollbackRestoresFkIndexPreservesDataAndAllowsCleanV2Remigration`:** Thực thi Mục B trong [`U2__phase2_rollback_manual.sql`](migrations/U2__phase2_rollback_manual.sql) qua JDBC trên DB cô lập không lỗi `1553`, giữ `fk_orders_user` chặn khóa ngoại sai (`1452`), bảo toàn 7 bảng và migrate lại được `V2`.

---

## 5. Kiểm chứng Docker Compose E2E và đối chứng Kaggle CPU Version 3

1. **API E2E (`scripts/test-endpoints.py` trên `HEAD`):** Chạy trên Docker Compose cô lập (`COMPOSE_PROJECT_NAME=byteme-e2e-head`, cổng `18081` / `13306`, MySQL 8.4 + `schema.sql` + `seed.sql` + Flyway `V1 -> V2`). Kết quả: **211 passed, 0 failed**, `cleanup=True`, `fatal=None`. Bao quát JWT RS256, RBAC 3 vai trò, đọc và mở bán lại món `INACTIVE` cho `ADMIN`, `ETag`, `If-Match`, `428`, `409 CONCURRENCY_CONFLICT`, giỏ hàng, checkout và hủy đơn hoàn kho.
2. **Kaggle CPU Benchmark (Notebook Version 3):** Chạy thực tế trên cùng cấu hình `Intel Xeon @ 2.20GHz` (`4 vCPU`), OpenJDK `21.0.13.1`, MySQL `8.0.46`, k6 `v0.56.0` cho cả Phase 1 và Phase 2 (`3` cặp lần chạy `B0..B7`, tổng `4,122.35s`):
   - **N+1 SQL (`B5`):** `Net Com_select/req` giảm từ `7.00` xuống `3.00` (`-57.14%`), `Net Questions/req` giảm từ `12.00` xuống `8.00` (`-33.33%`), phân trang đạt `3/3`.
   - **Giỏ hàng (`B4`):** Phase 1 mất trung vị `2,937` `[2,472..3,065]` cập nhật giỏ hàng (`0/3` correctness dù k6 threshold đạt `3/3`); Phase 2 đạt `0` lost updates (`3/3` correctness) nhưng RPS giảm `-54.29%` (`487.56 -> 222.84`) và P95 tăng lên `504.29 ms` (`0/3` đạt ngưỡng `< 300 ms`).
   - **Checkout tranh chấp (`B6`):** Phase 1 bán lố `13` `[11..19]` suất (`0/3` correctness), ghi nhận `13` `[6..20]` deadlock MySQL `1213` và `24` `[22..27]` lỗi HTTP `5xx`; Phase 2 bảo toàn `275/275` suất (`0` bán lố, `0` tồn âm), `0` deadlock quan sát thấy, `0` lỗi `5xx` và `0` lỗi `409` xung đột đồng thời (`3/3` correctness), tạo `150` đơn (`3.702` đơn/s) so với `166` đơn (`4.087` đơn/s) ở Phase 1, P95 tăng `36.79 -> 89.41 ms`.
   - **Các kịch bản vượt ngưỡng k6:** `B0` (`P95` ~10.5 giây) và `B7` (`P99` ~3.30 đến 3.45 giây) vượt ngưỡng ở cả hai pha do giới hạn CPU khi băm BCrypt cost 10; `B1` vượt ngưỡng `P95 < 100 ms` ở cả hai pha trên Kaggle 4 vCPU. Chi tiết đầy đủ xem tại [báo cáo Kaggle Version 3](../../kaggle/results/phase2-final-kaggle/README.md) và [so sánh Phase 1 vs Phase 2](PHASE1_VS_PHASE2_COMPARISON.md).

---

## 6. Khoảng trống kiểm thử và hạng mục chưa xác minh

<<<<<<< HEAD
Để kiểm chứng bất biến bảo toàn tồn kho trong điều kiện tải tranh chấp cao sau khi đưa DB về trạng thái chuẩn `reset-db.sql`, kịch bản `b6_checkout.js` được chạy với **20 VUs trong 40 giây**, phát sinh tổng cộng **6,325 HTTP requests** (`addToCart` + `POST /api/orders` trên 3 tài khoản khách và 5 món `14..18`):
- **Phản hồi `POST /api/orders`:**
  - **166** đơn thành công (`201 Created`, `checkout_success`)
  - **2,992** từ chối tranh chấp tồn kho (`409 Conflict`, `checkout_conflicts_409`)
  - **3** phản hồi giỏ rỗng (`400 Bad Request`, `EMPTY_CART`)
  - **0** lỗi `5xx` / Deadlock (`checks = 100%`)
- **Kiểm toán trực tiếp trên MySQL 8.4 sau khi kết thúc đợt chạy:**
  - `total_orders = 174` (chính xác bằng `8` đơn seed + `166` đơn `201 Created` mới)
  - `neg_stock_count = 0` (không có bản ghi nào âm tồn kho)
  - Bảo toàn tồn kho (`tồn cuối + tổng đã bán = tồn ban đầu`) khớp chính xác trên cả 5 món mục tiêu `14..18`:
    - Món `14`: `45 + 35 = 80`
    - Món `15`: `0 + 30 = 30`
    - Món `16`: `7 + 38 = 45`
    - Món `17`: `35 + 35 = 70`
    - Món `18`: `17 + 33 = 50`

### 5.4. Kiểm tra trên Kaggle CPU ngày 09/12/2026

[Manifest](../../kaggle/results/phase2-final-kaggle/kaggle_environment_manifest.json) ghi SHA-256 của hai JAR cùng các tệp đầu vào. [JSON tổng hợp](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json) ghi nhận Flyway Pha 2 thực hiện thành công V1 (`BASELINE`) và V2 (`SQL`).

| Phép kiểm tra | Pha 1 | Pha 2 |
|---|---:|---:|
| B4 · Request lỗi / tổng request | 1 / 28,933 | 0 / 11,366 |
| B5 · Kiểm tra phân trang đạt | 5/5 | 5/5 |
| B5 · SELECT / request | 7 | 3 |
| B6 · HTTP 201 / 409 / 400 / 5xx khi đặt đơn | 186 / 2,666 / 4 / 22 | 156 / 1,841 / 15 / 0 |
| B6 · Đơn trong DB kể cả 8 đơn mẫu | 194 | 164 |
| B6 · Tồn cuối + số suất đã bán so với tồn đầu | 286 / 275 | 275 / 275 |
| B6 · Số món có tồn âm | 0 | 0 |

B4 Pha 2 đạt 11,363/11,363 kiểm tra HTTP nhưng vượt ngưỡng P95 và P99. B5 đạt cả năm kiểm tra về tổng số đơn, trang không trùng, thứ tự, quyền sở hữu và chi tiết món.

B6 không đặt ngưỡng k6. Hai kiểm tra trên mỗi lần đặt đơn đều thất bại khi gặp 5xx, nên 22 phản hồi 5xx của Pha 1 tạo ra 44 lượt kiểm tra thất bại. Pha 2 đạt 4,024/4,024 lượt kiểm tra vì script chấp nhận 201, 400 và 409. Chỉ có HTTP status nên chưa thể quy từng phản hồi cho một lỗi nghiệp vụ hay lỗi DB cụ thể. Xem [đối soát từng món và log k6](../../kaggle/results/phase2-final-kaggle/README.md).
=======
1. **Độ phủ của `test-endpoints.py`:** Script E2E không kiểm tra header `ETag` trả về từ `POST /api/foods`, không kiểm tra giới hạn `413 PAYLOAD_TOO_LARGE` và `429 REGISTER_RATE_LIMITED` (các ca này được bao phủ bởi Maven integration/web tests).
2. **`EXPLAIN ANALYZE` quy mô lớn (`IMP-10`):** Chưa có kịch bản hay test đo `EXPLAIN ANALYZE` ở 3 ngưỡng dữ liệu lớn `D1..D3` (`ADR-003`). Trên tập 18 món hiện tại (cả MySQL 8.4 Testcontainers và MySQL 8.0.46 Kaggle), truy vấn `foods` vẫn chọn `fk_foods_category` thay vì `idx_foods_status_cat_id`.
3. **Tình huống biên ở `DatabaseMigrationAndQueryTests`:** Chưa có test riêng cho ca `Phase1BaselineValidator` từ chối schema đã có sẵn cột `version`, và bài test `U2` chỉ chạy Mục B trực tiếp qua JDBC chứ chưa mô phỏng lỗi DDL cắt ngang quá trình nâng cấp.
4. **Kiểm tra bảo mật và tuning runtime (`IMP-14`):** Chưa có lần quét OWASP ZAP mới sau `e163fbbf` (Pha 1) và chưa thực hiện parameter sweep Actuator/JFR cho cấu hình pool HikariCP/Tomcat trên cố định phần cứng.
>>>>>>> origin/TungBeng
