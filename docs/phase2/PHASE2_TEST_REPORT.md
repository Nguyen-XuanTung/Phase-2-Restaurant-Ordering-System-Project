# Báo cáo kiểm thử và xác minh chất lượng Pha 2: ByteMe

- **Dự án:** ByteMe Restaurant Ordering Backend
- **Nhánh:** `TungBeng`
- **Phạm vi:** Kiểm thử đơn vị, kiểm thử kiến trúc (ArchUnit), kiểm thử tích hợp MySQL 8.4 (Testcontainers), kiểm thử đồng thời (`C01` đến `C13`), kiểm thử rollback `U2`, kiểm thử bảo mật đăng ký và xử lý ngoại lệ.
**Lưu ý môi trường và mốc commit:** Trên `HEAD` hiện tại (`5cf6aca`), kiểm thử Maven (**123/123** trên Docker MySQL `8.4`, 14 lớp) và unit test reset DB (`scripts/test_reset_database.py`: **7/7 OK** dùng mock `subprocess.run`) đã được chạy lại và xác minh đạt. Riêng bộ API black-box Docker Compose (`scripts/test-endpoints.py`: **211/211** ở cổng `18081` / `13306`, `cleanup=True`, `fatal=None`) được ghi nhận tại mốc `c3f7ec2` trước đợt dọn mã nguồn `69a1a55`, và hai bộ benchmark đối chứng Local / Kaggle Cloud (`B0` đến `B7`, `N+1`, `B6` conservation) thuộc artifact tại mốc `155f971` (chưa chạy lại sau đó).

---

## 1. Tổng hợp kết quả xác minh đa tầng

| Tầng / Bộ kiểm thử | Công cụ / Lệnh thực thi | Kết quả xác minh | Ghi chú trọng tâm |
| :--- | :--- | :--- | :--- |
| **Toàn bộ Maven Test Suite** | `mvn -B test` | **123/123 PASS** (0 fail, 0 error, 0 skip) | 14 lớp test (Unit, WebMvc, ArchUnit, Testcontainers MySQL 8.4) |
| **Kiến trúc phân tầng (`..service..`)** | `ArchitectureTest` (ArchUnit 1.4.1) | **5/5 PASS (`HEAD`)** | Kiểm tra `..service..` không phụ thuộc `..controller..`, Web, JPA, Hibernate, JDBC và không gọi `JpaRepository.flush` (không kiểm tra mọi chiều giữa controller và repository) |
| **Migration, Guard, CHECK, U2, EXPLAIN** | `DatabaseMigrationAndQueryTests` | **7/7 PASS (`HEAD`)** | Flyway `V1 -> V2`, `Phase1BaselineValidator` (test 3/4 tình huống), upgrade `schema.sql`, rollback Mục B `U2` qua JDBC, 5 `CHECK`, Two-Stage Fetch `<= 3` SQL, `EXPLAIN` trên dữ liệu nhỏ |
| **Đồng thời tích cực (`C01` đến `C13`)** | `ConcurrencyCorrectnessTests` | **13/13 PASS (`HEAD`)** | Chứng minh trên MySQL 8.4 thật kèm assertion cho từng ca (bao gồm `C06`, `ADMIN` đọc/mở bán lại `INACTIVE` ở `C12`, chặn stale metadata/`DELETE` vs `PUT` ở `C13`) |
| **Black-box API trên Docker Compose** | `python -X utf8 scripts/test-endpoints.py` | **211/211 PASS (`c3f7ec2`)** | Ghi nhận trước `69a1a55` (`0` fail, `cleanup=True`, `fatal=None`); chưa kiểm tra `ETag` trên `POST /api/foods`, `413` hay `429 REGISTER_RATE_LIMITED` |
| **Database Reset Harness** | `python -X utf8 scripts/test_reset_database.py` | **7/7 OK (`HEAD`)** | Unit test mock `subprocess.run` kiểm tra logic bảo vệ cờ CLI và mã thoát an toàn, không chạy thực tế trên MySQL |
| **Đo SQL N+1 (`GET /api/orders`)** | Artifact `155f971`: Local & Kaggle MySQL 8.0.46 | **Net `Com_select`/req = 3.00** (`Net Questions`/req = 8.00) | Kaggle đối chứng chuẩn: `Com_select` `7.0 -> 3.0`, `Questions` `12.0 -> 8.0` (`16` ở Local P1 là raw chưa warm/chưa trừ lệnh CLI; script `HEAD` chạy 10 req warm) |
| **B6 Conservation Run (`155f971`)** | k6 `b6_checkout.js` (Local & Kaggle) | Local: **166 `201`, 0 `5xx`**; Kaggle P2: **133 `201`, 0 `5xx`, 0 `400`** | Bảo toàn `275/275` đơn vị tồn kho món `14..18` (Kaggle P1 bán lố `+8` suất; `server_phase1.log` ghi nhận `7` `500` trên `/orders` và `2` `500` trên `/cart/items` do khóa lạc quan `CartItem`, cộng `5` deadlock `1213` ánh xạ `409`) |

---

## 2. Chi tiết bộ kiểm thử Maven (123 tests / 14 test classes)

| STT | Lớp kiểm thử | Loại kiểm thử | Số test | Kết quả | Nội dung chính |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | `ArchitectureTest` | ArchUnit 1.4.1 | 5 | **5/5** | Ranh giới tầng `controller` -> `service` -> `repository`; cấm `..service..` import Web/JPA/Hibernate/SQL hoặc gọi phương thức `JpaRepository` |
| 2 | `DatabaseDesignTests` | Testcontainers MySQL 8.4 | 10 | **10/10** | Kiểm chứng thiết kế 7 bảng Pha 1 qua `db/schema.sql` + `db/seed.sql` |
| 3 | `DatabaseMigrationAndQueryTests` | Testcontainers MySQL 8.4 | 7 | **7/7** | Flyway `V1->V2`, `Phase1BaselineValidator`, upgrade `schema.sql->V2`, rollback `U2` trên DB cô lập và migrate lại `V2`, 5 `CHECK`, Two-Stage Fetch <= 3 SQL, `PersistenceContextSync`, `EXPLAIN` |
| 4 | `ConcurrencyCorrectnessTests` | Testcontainers MySQL 8.4 | 13 | **13/13** | Xác minh `C01` đến `C13` qua HTTP `TestRestTemplate` và Service trên MySQL 8.4 thật |
| 5 | `FoodServiceTest` | Unit Test (Mockito) | 13 | **13/13** | Logic CRUD món ăn, `getFoodByIdForAdmin`, `428`/`409`/`If-Match`/`expectedVersion` thống nhất cho cả metadata, `deleteFood` hỗ trợ `If-Match`, `decrementStockAtomic` & `incrementStockAtomic` |
| 6 | `OrderServiceTest` | Unit Test (Mockito) | 11 | **11/11** | Tạo đơn, quy tắc `DINE_IN`/`DELIVERY`, thứ tự trừ/hoàn kho `foodId ASC` trong khi giữ thứ tự `OrderDto.items`, state machine |
| 7 | `OrderWebTest` | `@WebMvcTest` | 11 | **11/11** | RBAC Order, validation, ánh xạ `GlobalErrors` (`OptimisticLockingFailureException`, `PessimisticLockingFailureException`, `TransactionSystemException` bọc `1213`/`1205` -> `409`, non-concurrency -> `500`), thông điệp trung lập, `X-Correlation-Id` |
| 8 | `FoodCartSecurityTest` | `@WebMvcTest` | 11 | **11/11** | RBAC Food/Cart, `ADMIN` đọc món `INACTIVE` với `ETag`, `DELETE` trả `ETag` và kiểm tra `If-Match`, validation biên cột, `428`, `409` |
| 9 | `OrderIntegrationTest` | Testcontainers MySQL 8.4 | 14 | **14/14** | Luồng end-to-end Cart -> Checkout -> Confirm/Status/Cancel với Flyway `V1/V2` |
| 10 | `AuthIntegrationTest` | Testcontainers MySQL 8.4 | 10 | **10/10** | Đăng ký, đăng nhập RS256 JWT, spam đăng ký `429`, giới hạn body `16384`/`16385` (`413`), MySQL thực tế `3819`/`1406`/`1264` |
| 11 | `AuthWebAndServiceTest` | `@WebMvcTest` + Unit | 10 | **10/10** | Giới hạn kích thước body đọc theo luồng `413`, JSON khắt khe Auth, phân loại `GlobalErrors` (`3819`, `1406`, `1264`, `1213`, `1452`, `1045`) không lộ SQL/secret |
| 12 | `AdaptersTest` | Unit Test | 2 | **2/2** | `BCryptPasswordHasher` và `LocalRsaTokenIssuer` |
| 13 | `RateLimiterTest` | Unit Test | 4 | **4/4** | `LoginRateLimiter` tách quota `loginIp`/`loginEmail`/`registerIp`, dọn bucket hết hạn và tránh khóa toàn cục khi đầy bảng |
| 14 | `LoginIpFilterTest` | Unit Test | 2 | **2/2** | `LoginIpFilter` trích xuất IP thật cho cả login và register, trả `429` kèm `Retry-After` mà không khóa chéo luồng login |
| **Tổng** | **14 test classes** | **Đa tầng** | **123** | **123/123** | **0 failures, 0 errors, 0 skipped** |

> [!NOTE]
> Tệp [`Phase1ConcurrencyProbe.java`](../../src/test/java/org/example/Phase1ConcurrencyProbe.java) được giữ nguyên cấu trúc các assertion làm bằng chứng thực nghiệm cho lỗi đồng thời của Pha 1; tệp này không chạy trong `./mvnw test` mặc định do quy ước đặt tên `*Probe.java` của Surefire (chỉ xóa 1 dấu `}` thừa ở dòng 305 để khớp cú pháp biên dịch Java từ baseline).

---

## 3. Kiểm chứng chi tiết lớp đồng thời (`ConcurrencyCorrectnessTests` C01 đến C13)

Mười ba kịch bản trong [`ConcurrencyCorrectnessTests.java`](../../src/test/java/org/example/concurrency/ConcurrencyCorrectnessTests.java) dùng `CountDownLatch` đồng bộ xuất phát đồng thời trên MySQL 8.4 thật, đối chứng trực diện với 10 probe `C01` đến `C10` của Pha 1 và mở rộng thêm ca `C11` đến `C13`:

| Kịch bản | Thiết lập thực nghiệm Pha 2 | Pha 1 (`Phase1ConcurrencyProbe`) | Kết quả Pha 2 (`ConcurrencyCorrectnessTests`) | Bất biến được chứng minh |
| :--- | :--- | :--- | :--- | :--- |
| **C01** | 20 khách đặt đồng thời món `id=1` (`stock=10`, mỗi khách 1 suất) | Oversell & Lost Update (Part A) / Deadlock 1213 (Part B) | **Đúng 10 đơn `201`, 10 phản hồi `409 INSUFFICIENT_STOCK`, 0 lỗi `5xx`**. `stock_quantity = 0`, `version = initialVersion + 10`, tổng số lượng bán = `10` | `INV-01`, `INV-02` |
| **C02** | 10 luồng cùng gửi `POST /api/orders` trên cùng tài khoản (`userId=4`) | Deadlock `CannotAcquireLockException` | **Đúng 1 đơn `201`, 9 phản hồi `400 EMPTY_CART`, 0 lỗi `5xx`**. Tồn kho trừ 1 lần, giỏ hàng sạch | `INV-03`, `INV-07` |
| **C03** | 5 luồng cùng hủy đơn `PENDING` (`id=1001`) qua `DELETE /api/orders/1001` | 2 luồng cùng trả `200`, lost update hoàn kho | **Đúng 1 phản hồi `200`, 4 phản hồi `409 INVALID_ORDER_TRANSITION`, 0 lỗi `5xx`**. Hoàn kho đúng 1 lần (`+2` món 1, `+2` món 5) | `INV-04`, `INV-05` |
| **C04** | Part A: 5 lượt đua `Employee confirm` vs `Customer cancel`; Part B: Employee hủy `1002` (`CONFIRMED`) và đua hủy `1003` (`PROCESSING`) | Cả 2 cùng trả `200` với trạng thái mâu thuẫn | **Đúng 1 bên `200`, bên còn lại `409 INVALID_ORDER_TRANSITION`** (0 lần cả hai cùng thắng). Khi Employee hủy `1002`/`1003`, `confirmedBy` & `confirmedAt` được bảo toàn nguyên vẹn | `INV-05`, Audit Trail |
| **C05** | Test đủ `ETag` tươi ngay trên response `PUT` (chaining `PUT` nối tiếp không cần `GET`), `428` thiếu precondition cho cả metadata và tồn kho, `409` stale version, Two-Admin concurrent `PUT`, Admin mở form cũ vs checkout, `If-Match`, và 6 lượt đua song song Admin `PUT` vs Customer checkout | Admin ghi đè mù mất 5 suất đã checkout | `428 VERSION_PRECONDITION_REQUIRED`, `409 CONCURRENCY_CONFLICT` chặn mọi form/giao dịch cũ và cuộc đua 2 Admin; `PUT` tăng `version`/`ETag` tức thì; 6 lượt đua bảo toàn đúng công thức tồn kho và 0 lỗi `5xx` | `ADR-002` / `OD-02` |
| **C06** | 5 lượt chạy đồng thời `orderService.create(4L)` và `cartService.addToCart(4L, food 3, qty 2)` | Không kiểm soát thứ tự snapshot (bản probe Pha 1 `Phase1ConcurrencyProbe` chỉ gắn nhãn `CLI_VALIDATED` không có assertion JVM) | Kiểm chứng trực tiếp trong `ConcurrencyCorrectnessTests`: tổng số lượng món 3 trong đơn mới + giỏ hàng còn lại bằng chính xác `2` (tuần tự hóa qua Lock Anchor `users`) | `INV-06`, `INV-07` |
| **C07** | 5 vòng x 8 khách đặt đồng thời món `(1, 2)` và `(2, 1)` đảo ngược (`stock=5` mỗi món) | **5/5 lượt dính Deadlock 1213** | **5/5 vòng: đúng 5 đơn `201`, 3 phản hồi `409 INSUFFICIENT_STOCK`, 0 lỗi `5xx`**. Đồng thời xác minh `OrderDto.items` vẫn giữ thứ tự giỏ `[2, 1]` | `ADR-001` (`foodId ASC`) |
| **C08** | Giỏ gồm món 1 (đủ) và món 14 (`stock=1 < 2`, rồi `INACTIVE`) khi checkout | An toàn nhờ `@Transactional` | Rollback toàn bộ: ném `INSUFFICIENT_STOCK` / `FOOD_UNAVAILABLE`, giữ nguyên tồn kho món 1, không tạo đơn, giữ nguyên giỏ | Atomicity |
| **C09** | Gửi `POST /api/orders` thành công, sau đó gửi lại lần 2 (mô phỏng retry sau timeout) | `400 EMPTY_CART` | Lần 1 `201`, lần 2 `400 EMPTY_CART`, tổng đơn của user chỉ tăng `1` và kho trừ đúng `1` lần | `ADR-004` (`OD-06`) |
| **C10** | Part A: 10 luồng `addToCart(+1)` trên món đã có `qty=2`; Part B: 8 luồng `addToCart(+1)` đồng thời cho `userId=6` chưa có giỏ | Lost update (`1 -> 2` thay vì `6`); race `uq_carts_user` | Part A: **10/10 trả `200`, `finalQty = 12`**. Part B: **8/8 trả `200`, đúng `1` dòng `carts`, `finalQty = 8`** | `INV-06`, First-Cart Race |
| **C11** | Admin gọi `DELETE /api/foods/{id}` (ngừng bán `INACTIVE`) đồng thời với Customer checkout cùng món ăn nhiều vòng liên tiếp | Chưa có bài test cạnh tranh deactivate vs checkout dưới `REPEATABLE READ` | Customer chỉ nhận `201` (trước deactivate) hoặc `409 FOOD_UNAVAILABLE` (`findByIdForUpdate` chẩn đoán đúng trạng thái), 0 lỗi `500` và không báo nhầm `INSUFFICIENT_STOCK` | `OD-01`, `INV-08` |
| **C12** | Admin ngừng bán món (`DELETE`), ẩn danh/Customer/Employee truy vấn `GET /api/foods/{id}` và list/search, Admin đọc lại món `INACTIVE` với `ETag`, nhập kho và kích hoạt bán lại | Admin không đọc được món `INACTIVE` (`404`) và `DELETE` không trả `ETag` | `DELETE` trả `204` kèm `ETag`; public/Customer/Employee nhận `404`; `ADMIN` đọc `200` kèm `ETag`, bị `409` nếu gửi version cũ và mở bán lại thành công với `ETag` mới | `ISSUE A` (`ADR-002`) |
| **C13** | Hai Admin sửa metadata đồng thời, `PUT` metadata thiếu/sai version, `PUT` metadata đua với `PUT` tồn kho, và `DELETE` tuần tự/đồng thời với `PUT` | `PUT` metadata không có version ghi đè mất cập nhật mới hoặc phục sinh món đã `DELETE` | `PUT` metadata thiếu version trả `428`; stale version trả `409`; mọi cuộc đua 2 Admin và `DELETE` vs `PUT` chỉ có đúng 1 bên thắng, không phục sinh món đã `DELETE` | `ISSUE B` (`ADR-002`) |

---

## 4. Kiểm chứng migration, ràng buộc dữ liệu & truy vấn (`DatabaseMigrationAndQueryTests`)

Bảy bài kiểm thử trong [`DatabaseMigrationAndQueryTests.java`](../../src/test/java/org/example/DatabaseMigrationAndQueryTests.java) chạy trên các container MySQL 8.4 độc lập (`FRESH_MYSQL` và `PHASE1_MYSQL`):
1. **`freshDbRunsV1AndV2MigrationsAndEnforcesAllCheckConstraints`:** Xác nhận `flyway_schema_history` có `version 1` và `version 2` (`success=true`); 3 cột `version` kiểu `bigint NOT NULL DEFAULT 0`; 3 composite index mới và không có index dư cho `order_items`; đồng thời xác minh MySQL trả mã lỗi **`3819`** khi vi phạm từng ràng buộc trong 5 `CHECK` (`chk_foods_stock_quantity`, `chk_foods_price`, `chk_cart_items_quantity`, `chk_order_items_quantity`, `chk_order_items_unit_price`).
2. **`existingPhase1DbUpgradesViaFlywayBaselineAndPreservesSeedDataAndTotals`:** Khởi tạo DB bằng `db/schema.sql` + `db/seed.sql` (0 cột `version`), chạy Flyway với `Phase1BaselineValidator`, `baselineOnMigrate(true)` và `baselineVersion("1")`. Kết quả: `version 1 (BASELINE)` và `version 2 (SQL)` thành công; 100% số dòng ở 7 bảng (`8 users`, `6 categories`, `18 foods`, `5 carts`, `6 cart_items`, `8 orders`, `16 order_items`) và tổng tiền của cả 8 đơn seed (`1001`..`1008`) được bảo toàn nguyên vẹn.
3. **`orderListingUsesConstantQueryCountWithoutHhh000104AndPreservesTotalsAndOrder`:** Chèn thêm 30 đơn đa món, bật `hibernate.generate_statistics=true` và gắn `ListAppender` theo dõi log `org.hibernate`. Với các kích thước trang `1, 5, 20, 50` (cả `CUSTOMER` lẫn `EMPLOYEE`), số lượng prepared statements đều **$\le 3$**; trang vượt biên (`page=1000`) và bộ lọc rỗng đều **$\le 2$**; tổng tiền và thứ tự `createdAt DESC` khớp chính xác; **0 cảnh báo `HHH000104`**.
4. **`atomicRepositoryHelpersSyncOnlyTargetEntityInL1CacheAndRespectVersions`:** Chứng minh `PersistenceContextSync.refreshIfManaged` chỉ làm mới đúng `Food`/`Order` bị cập nhật nguyên tử, giữ nguyên các entity `User` và `Cart` trong L1 cache (`entityManager.contains(...) == true`), đồng thời kiểm tra `confirmOrderAtomic`, `advanceStatusAtomic`, `cancelOrderAtomic` từ chối sai version/trạng thái và bảo toàn `confirmedBy`/`confirmedAt`.
5. **`explainQueriesVerifyMysql84PlansForFoodsAndOrders`:** Chạy `ANALYZE TABLE` và kiểm tra `EXPLAIN` (chưa phải `EXPLAIN ANALYZE` trên tập dữ liệu lớn `D1`..`D3`) với điều kiện khớp ở cột `key` hoặc `possible_keys`. Thực tế trên MySQL 8.4 với dữ liệu nhỏ `seed.sql` (18 món / 38 đơn): truy vấn `foods` chọn `key = fk_foods_category` (trong khi `idx_foods_status_cat_id` nằm trong `possible_keys`); truy vấn `orders` chọn `idx_orders_user_status_created` và `idx_orders_status_type_created` (vẫn có `Using filesort` vì điều kiện `status IN (...)`); bảng `order_items` dùng `uq_order_items_order_food`.
6. **`flywayBaselineGuardRejectsForeignIncompleteOrDirtySchemasWithoutPartialMutation`:** Kiểm chứng [`Phase1BaselineValidator`](../../src/main/java/org/example/platform/config/Phase1BaselineValidator.java) ném `FlywayException` trước khi tạo `flyway_schema_history` cho 3 tình huống trong test: (a) DB chứa bảng ngoại lai (`unrelated_items`), (b) DB thiếu bảng Pha 1 (`incomplete_schema_test` chỉ có `users`), và (c) dữ liệu vi phạm `CHECK` (`foods.stock_quantity = -3`); tình huống thứ tư (từ chối DB đã có cột `version`) được cài đặt trong mã nguồn của validator nhưng chưa có ca test riêng trong lớp này.
7. **`u2ManualRollbackRestoresFkIndexPreservesDataAndAllowsCleanV2Remigration`:** Kiểm chứng trên DB cô lập `u2_rollback_test` (`V1 -> V2 -> seed.sql`): xác nhận InnoDB đã xóa `fk_orders_user` khi tạo `idx_orders_user_status_created`, thực thi Mục B trong [`U2__phase2_rollback_manual.sql`](migrations/U2__phase2_rollback_manual.sql) qua JDBC không gặp lỗi `1553`, xác nhận `fk_orders_user` vẫn chặn `user_id` sai (`1452`), bảo toàn dữ liệu 7 bảng và tổng tiền 8 đơn, sau đó xóa bảng lịch sử test và migrate lại `V2`. Lưu ý: bài test không mô phỏng tình huống lỗi DDL nửa chừng giữa lúc chạy `V2`.

---

## 5. Kiểm thử end-to-end Docker Compose, reset harness, N+1 & B6 conservation

### 5.1. Kiểm thử API black-box (`scripts/test-endpoints.py`) & reset harness (`scripts/test_reset_database.py`)
- Trên stack Docker Compose cô lập (cổng `18081` / `13306`, MySQL 8.4 + `schema.sql` + `seed.sql` + Backend Flyway baseline `V1 -> V2`), kịch bản `scripts/test-endpoints.py` ghi nhận tại mốc `c3f7ec2` đạt **211 passed, 0 failed**, `cleanupVerified=True`, `fatal=None`. Kịch bản bao quát JWT, phân quyền 3 vai trò, `ADMIN` đọc và mở bán lại món `INACTIVE`, `ETag` trên `GET`/`PUT`/`DELETE` (chưa kiểm tra `ETag` trên `POST /api/foods`), nối tiếp `If-Match`, `428` cho cập nhật có và không có `stockQuantity`, `409 CONCURRENCY_CONFLICT`, checkout và hủy đơn hoàn kho. Các kiểm tra `413 PAYLOAD_TOO_LARGE` và `429 REGISTER_RATE_LIMITED` được kiểm chứng ở tầng Maven (`AuthWebAndServiceTest`, `AuthIntegrationTest`), không nằm trong `test-endpoints.py`. Chưa chạy lại E2E sau commit dọn mã nguồn `69a1a55`.
- Bộ `scripts/test_reset_database.py` (**7/7 OK** trên `HEAD` `5cf6aca`) dùng `unittest.mock` kiểm tra an toàn dòng lệnh của script reset (không chạy truy vấn SQL thực tế lên MySQL).

### 5.2. Đo thực tế SQL N+1 (`155f971` trên `byteme-bench-mysql`)
Thử nghiệm gọi `GET /api/orders?page=0&size=20` lặp 50 request warm (mỗi lần trả 5 đơn hàng):
- **Net `Com_select` / request:** **3.00** (3 truy vấn: `findPageIds`, `findAllWithItemsByIds`, `countMatching`).
- **Net `Questions` / request:** **8.00** (gồm 3 truy vấn dữ liệu và các câu lệnh giao thức/transaction/connection). Lưu ý con số `16 Questions` ở Pha 1 cục bộ đến từ 1 request chưa warm và chưa trừ truy vấn CLI `SHOW GLOBAL STATUS` (~4 lệnh); bản `scripts/measure_n_plus_one.py` trong repo `HEAD` chạy 10 request warm. So sánh chuẩn cùng phương pháp là số liệu Kaggle (`Com_select` `7.0 -> 3.0`, `Questions` `12.0 -> 8.0`).

### 5.3. Đợt chạy B6 Conservation Audit sau `reset-db.sql`
*(Lưu ý phân biệt: bảng tổng hợp `all_results.json` ghi nhận lượt B6 nằm trong chuỗi suite B0 đến B7 với 6,317 requests và 139 đơn `201 Created`; đợt chạy dưới đây là phiên B6 kiểm toán độc lập chạy ngay sau `reset-db.sql` và truy vấn trực tiếp MySQL trước khi B7 xóa lại dữ liệu.)*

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

### 5.4. Xác minh tự động trong đợt chạy Kaggle Cloud CPU (`DONE`)
Trên Kaggle Kernel `tungbeng/byteme-phase-2-benchmark` (Version 1, kết quả tại [`kaggle_benchmark_summary.json`](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json)), Pha 2 được xác minh đối chứng với Pha 1 ở mốc `155f971`:
- **Checksum & Flyway:** Tất cả `15` tệp artifact trong gói khớp `SHA256SUMS.txt` (trên tổng `16` tệp của dataset gồm cả `SHA256SUMS.txt`); `flyway_history` ghi nhận `1 (BASELINE)` và `2 (SQL)` đều `success = 1`.
- **N+1 & Phân trang (`B5`):** `Net Com_select`/req giảm từ `7.0` (Pha 1) xuống `3.0` (Pha 2), `Net Questions`/req từ `12.0` xuống `8.0`; `b5_pagination_audit` đạt `5/5` kiểm tra (`emp_total_elements_eq_5`, `emp_disjoint_pages`, `emp_created_at_desc`, `cust_ownership_only_4`, `items_populated`).
- **Tranh chấp giỏ hàng (`B4`, 17 món `ACTIVE`):** Pha 1 phát sinh `3` lỗi `Duplicate entry` trên `cart_items.uq_cart_items_cart_food` (`checks = 99.99%`); Pha 2 đạt **`100.00%` `checks` (`16,532/16,532`), `0` lỗi DB/HTTP** (P95 `397.10 ms` do xếp hàng khóa dòng `users` giữa 100 VUs / 3 tài khoản).
- **Bảo toàn tồn kho (`B6`):** Pha 1 bán lố `+8` suất (`283` so với `275`) và trả `2` phản hồi `400 EMPTY_CART`. Đối chiếu nhật ký gốc `server_phase1.log` xác nhận trong `B6` Pha 1 có `7` lỗi HTTP `500` tại `POST /api/orders` (từ `StaleObjectStateException` / `ObjectOptimisticLockingFailureException` trên `CartItem` không có `@Version` ở Pha 1, được `b6_checkout.js` đếm nhầm tên trường `checkout_deadlocks_5xx`), cộng thêm `2` lỗi HTTP `500` và `1` lỗi `409` (`1062`) tại `POST /api/cart/items` bị bỏ qua ở script k6, cùng `5` deadlock InnoDB `1213` thực sự tại `POST /api/orders` đã bị `GlobalErrors` ánh xạ vào nhóm `409` (`2,972` phản hồi); ngoài ra notebook đối chứng truy vấn nhầm biến trạng thái `Innodb_deadlocks` không tồn tại trên MySQL 8.0. Pha 2 đạt `133` phản hồi `201 Created`, `2,251` phản hồi `409 Conflict`, `0` phản hồi `400 EMPTY_CART`, `0` lỗi `5xx`, `total_orders = 141`, `neg_stock_count = 0`, bảo toàn `275/275` suất (`14: 55+25`, `15: 0+30`, `16: 13+32`, `17: 49+21`, `18: 23+27`) và `server_phase2.log` sạch lỗi.
  *(Số liệu Kaggle trong mục này thuộc artifact đối chứng tại commit `155f971`, không được chạy lại sau đợt sửa có mục tiêu cuối.)*

---

## 6. Khoảng trống kiểm thử và hạng mục chưa xác minh trên `HEAD`

1. **API E2E sau `69a1a55`:** Bộ `scripts/test-endpoints.py` (`211/211`) chạy ở mốc `c3f7ec2`; sau khi `69a1a55` tái cấu trúc 6 lớp Java (gồm `SecurityConfiguration`, `FoodController`, `AdapterConfiguration`, `MySqlAccountRepository`, `AuthFailure`, `AuthValidation`) và gỡ `jjwt-*`, chưa chạy lại `test-endpoints.py` trên stack Docker Compose.
2. **Độ phủ của `test-endpoints.py`:** Script không kiểm tra header `ETag` trả về từ `POST /api/foods`, không kiểm tra giới hạn `413 PAYLOAD_TOO_LARGE` và `429 REGISTER_RATE_LIMITED` (những ca này hiện được bao phủ bởi Maven integration/web tests).
3. **`EXPLAIN ANALYZE` quy mô lớn (`IMP-10`):** Chưa có kịch bản hay test đo `EXPLAIN ANALYZE` ở 3 ngưỡng `D1`..`D3` (`ADR-003`). Trên tập 18 món hiện tại, `foods` chọn `fk_foods_category` thay vì `idx_foods_status_cat_id`.
4. **Tình huống biên ở `DatabaseMigrationAndQueryTests`:** Chưa có test riêng cho ca `Phase1BaselineValidator` từ chối schema đã có sẵn cột `version`, và bài test `U2` chỉ chạy Mục B trực tiếp qua JDBC chứ chưa mô phỏng lỗi DDL cắt ngang quá trình nâng cấp.
5. **Tái quét bảo mật và benchmark mới:** Chưa có lần quét OWASP ZAP mới sau `e163fbbf` (Pha 1) và chưa chạy lại Local/Kaggle benchmark sau `155f971`.
