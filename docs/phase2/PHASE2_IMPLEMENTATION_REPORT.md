# Báo cáo triển khai kỹ thuật Pha 2 — Hệ thống đặt đồ ăn ByteMe

- **Dự án:** ByteMe — Restaurant Ordering Backend
- **Nhánh làm việc:** `TungBeng` (dựa trên baseline Pha 1 commit `510f6415b6af535ceec77213f0b0c7d5082123f7`, tag `p1-frozen-for-phase2`)
- **Nền tảng:** Java 21, Spring Boot 3.5.16, MySQL 8.4 (InnoDB `REPEATABLE READ`), Spring Data JPA / Hibernate 6, Flyway
**Trạng thái:** Hoàn tất triển khai, tinh chỉnh clean-code và xác minh đầy đủ cả môi trường cục bộ lẫn đối chứng **Kaggle Cloud CPU (`DONE`)** tại [`kaggle/results/phase2-final-kaggle/README.md`](../../kaggle/results/phase2-final-kaggle/README.md).

---

## 1. Tổng quan tiến trình triển khai (Gate G0 – G4)

Giai đoạn 2 của dự án ByteMe tập trung xử lý các lỗ hổng toàn vẹn dữ liệu khi chạy đồng thời (concurrency anomalies), quản trị nâng cấp lược đồ cơ sở dữ liệu (versioned schema migration), tối ưu hóa truy vấn đọc `N+1` và chuẩn hóa hợp đồng lỗi/truy vết API mà **không làm phá vỡ ranh giới kiến trúc phân tầng (`Package-by-Layer`)** hay 18 endpoint UC01–UC18 đã thiết lập từ Pha 1.

| Cổng (Gate) | Mục tiêu & Quyết định kiến trúc | Tài liệu / Thành phần chính | Trạng thái |
| :--- | :--- | :--- | :--- |
| **G0 (Design & ADRs)** | Chốt 4 quyết định kiến trúc `ADR-001`..`ADR-004` (`OD-01`..`OD-06`) | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md), [`ADR-002`](adr/ADR-002-admin-food-inventory-contract.md), [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md), [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md) | Hoàn thành |
| **G1 (Schema & Flyway)** | Bổ sung `flyway-core`/`flyway-mysql`, `Phase1BaselineValidator`, `ddl-auto: validate`, `V1` baseline, `V2` cột `version`, `CHECK`, composite index và `U2` rollback thủ công | `Phase1BaselineValidator`, [`V1`](../../src/main/resources/db/migration/V1__init_baseline_schema.sql), [`V2`](../../src/main/resources/db/migration/V2__phase2_concurrency_and_constraints.sql), [`U2`](migrations/U2__phase2_rollback_manual.sql) | Hoàn thành |
| **G2 (Concurrency P0)** | Khóa neo `users`, Atomic SQL tồn kho, `foodId ASC`, Conditional Order Transition (`OrderDto.withTransition`), `ETag`/`If-Match`/`428`/`409`, `GlobalErrors` | `FoodRepositoryImpl`, `OrderRepositoryImpl`, `PersistenceContextSync`, `UserRepository`, `CartService`, `OrderService`, `FoodService`, `FoodController`, `GlobalErrors` | Hoàn thành |
| **G3 (Read Path & Observability)** | Two-Stage Fetching (`OrderRepository.findPage`), kiểm chứng `EXPLAIN` MySQL 8.4, `CorrelationIdFilter` | `OrderRepository`, `CorrelationIdFilter`, `DatabaseMigrationAndQueryTests` | Hoàn thành |
| **G4 (Verification & Bench)** | 111/111 Maven tests (`C01`–`C11`, 6/6 Migration/Query), 203/203 black-box API (`test-endpoints.py`), 7/7 `test_reset_database.py`, B0–B7 Local & Kaggle Cloud + N+1/B6 audit | `ConcurrencyCorrectnessTests`, [`benchmarks-local/all_results.json`](benchmarks-local/all_results.json), [`kaggle_benchmark_summary.json`](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json) | Hoàn thành (Local & Kaggle DONE) |

---

## 2. Quản trị schema & Flyway migration (`ADR-003` / `OD-05`)

### 2.1. Cấu hình, guard nâng cấp và tách biệt vòng đời migration
Trong `pom.xml`, dự án bổ sung `org.flywaydb:flyway-core` và `org.flywaydb:flyway-mysql` (theo BOM Spring Boot 3.5.16). Tại `src/main/resources/application.yml`, Flyway và Hibernate validation được kích hoạt chặt chẽ cho cả CSDL trống lẫn CSDL Pha 1 đã tồn tại:
- `spring.jpa.hibernate.ddl-auto: validate` (xác minh schema thực tế khớp entity/mappings khi khởi động).
- `spring.flyway.enabled: true`
- `spring.flyway.locations: classpath:db/migration`
- `spring.flyway.baseline-on-migrate: true`
- `spring.flyway.baseline-version: 1`
- `spring.flyway.validate-on-migrate: true`

Để ngăn `baseline-on-migrate: true` tự động baseline nhầm một CSDL lạ hoặc thiếu bảng/bẩn dữ liệu trước khi chạy `V2`, [`Phase1BaselineValidator`](../../src/main/java/org/example/platform/config/Phase1BaselineValidator.java) cài đặt Flyway `Callback` tại sự kiện `Event.BEFORE_BASELINE`:
- Kiểm tra sự tồn tại chính xác của 7 bảng Pha 1 (`users`, `categories`, `foods`, `carts`, `cart_items`, `orders`, `order_items`) và các cột bắt buộc trên từng bảng.
- Xác nhận chưa tồn tại cột `version` (chỉ định đúng là schema Pha 1) và kiểm tra 0 vi phạm dữ liệu preflight (`stock_quantity >= 0`, `price > 0`, `cart_items.quantity > 0`, `order_items.quantity > 0`, `unit_price >= 0`).
- Từ chối bằng `FlywayException` (dừng migration sạch sẽ trước khi tạo `flyway_schema_history`) nếu gặp CSDL ngoại lai, thiếu bảng/cột, đã tồn tại cột `version` hoặc có dữ liệu vi phạm `CHECK`.

Tệp `src/main/resources/db/schema.sql` của Pha 1 được **giữ nguyên** để bảo đảm `DatabaseDesignTests` và các kịch bản khởi tạo container Docker (`./src/main/resources/db/schema.sql:/docker-entrypoint-initdb.d/01-schema.sql:ro` trong `compose.yaml`) hoạt động bình thường. Khi DB được tạo sẵn từ `schema.sql` hợp lệ (như Docker Compose hoặc môi trường nâng cấp Pha 1), Flyway kiểm tra qua `Phase1BaselineValidator`, đánh dấu `V1` ở trạng thái `BASELINE` và chỉ thực thi `V2`. Trên MySQL trống, Flyway thực thi tuần tự `V1 -> V2`. Tệp `seed.sql` chứa dữ liệu mẫu không idempotent được tách riêng khỏi `db/migration` để tránh nạp dữ liệu thử nghiệm ngoài ý muốn vào môi trường thực tế.

### 2.2. Chi tiết `V1`, `V2` và quy trình khôi phục `U2`
1. **`V1__init_baseline_schema.sql`**: Chứa nguyên văn 7 bảng baseline Pha 1 (`users`, `categories`, `foods`, `carts`, `cart_items`, `orders`, `order_items`) dùng InnoDB và múi giờ `+00:00`.
2. **`V2__phase2_concurrency_and_constraints.sql`**:
   - **Cột phiên bản khóa lạc quan (`BIGINT NOT NULL DEFAULT 0`):** bổ sung `version` cho `foods` (sau cột `status`), `orders` (sau cột `status`) và `cart_items` (sau cột `quantity`).
   - **Năm ràng buộc `CHECK` bảo vệ bất biến số học ở tầng CSDL (Defense-in-Depth):**
     - `chk_foods_stock_quantity`: `CHECK (stock_quantity >= 0)`
     - `chk_foods_price`: `CHECK (price > 0.00)`
     - `chk_cart_items_quantity`: `CHECK (quantity > 0)`
     - `chk_order_items_quantity`: `CHECK (quantity > 0)`
     - `chk_order_items_unit_price`: `CHECK (unit_price >= 0.00)`
   - **Ba chỉ mục kết hợp không trùng lặp:**
     - `idx_foods_status_cat_id` trên `foods (status, category_id, id)`
     - `idx_orders_user_status_created` trên `orders (user_id, status, created_at DESC, id DESC)`
     - `idx_orders_status_type_created` trên `orders (status, order_type, created_at DESC, id DESC)`
     - *Lưu ý:* Không tạo chỉ mục dư cho `order_items(order_id)` vì ràng buộc duy nhất `uq_order_items_order_food (order_id, food_id)` đã phục vụ sẵn tra cứu tiền tố `order_id`.
3. **Xử lý rủi ro MySQL DDL Implicit Commit (`docs/phase2/migrations/U2__phase2_rollback_manual.sql`):**
   Khác với một số hệ quản trị hỗ trợ transactional DDL, MySQL 8.4 thực hiện implicit commit trước và sau mỗi câu lệnh `ALTER TABLE` / `CREATE INDEX` / `DROP INDEX`. Do đó `U2` không đặt trong thư mục quét của Flyway mà được cung cấp như kịch bản vận hành gồm:
   - **Mục A (Preflight Checks):** kiểm tra 3 điều kiện dữ liệu (`invalid_foods_count`, `invalid_cart_items_count`, `invalid_order_items_count` đều phải bằng `0`) và kiểm tra hiện trạng cột/constraint/index trước khi nâng cấp.
   - **Mục B (Manual Rollback DDL):** hạ các index, constraint và cột `version` theo thứ tự đảo ngược sau khi sao lưu `mysqldump`, kèm xử lý `flyway_schema_history` nếu cần.

---

## 3. Giao thức đồng thời, khóa dữ liệu và toàn vẹn giao dịch (`ADR-001`)

### 3.1. Cập nhật tồn kho nguyên tử (`FoodRepositoryImpl`) & đồng bộ L1 cache (`PersistenceContextSync`)
Trong Pha 1, `FoodService.reserveStock()` đọc `Food` qua `findById`, kiểm tra `stockQuantity >= quantity` trong JVM rồi trừ trên entity — tạo lỗ hổng overselling/lost update (`C01`) và kích hoạt MySQL Deadlock `1213` khi Hibernate flush `UPDATE foods` sau bước `INSERT order_items` (nâng cấp từ FK S-Lock lên X-Lock).

Ở Pha 2:
- Thực thể `Food`, `Order`, `CartItem` được bổ sung trường `@Version private Long version;`.
- Giao diện `FoodRepositoryCustom` và lớp cài đặt `FoodRepositoryImpl` thực thi cập nhật SQL nguyên tử trực tiếp xuống MySQL:
  - `decrementStockAtomic(long id, int quantity)`:
    ```sql
    UPDATE foods
    SET stock_quantity = stock_quantity - :qty,
        version = version + 1,
        updated_at = UTC_TIMESTAMP(6)
    WHERE id = :id
      AND status = 'ACTIVE'
      AND stock_quantity >= :qty
    ```
  - `incrementStockAtomic(long id, int quantity)`:
    ```sql
    UPDATE foods
    SET stock_quantity = stock_quantity + :qty,
        version = version + 1,
        updated_at = UTC_TIMESTAMP(6)
    WHERE id = :id
    ```
    (Cho phép hoàn kho ngay cả khi món đã chuyển sang `INACTIVE` để bảo toàn quy tắc nghiệp vụ hủy đơn cũ).
- Nếu `decrementStockAtomic` trả về `0`, `FoodService.reserveStock()` gọi `findFoodForUpdate(id)` (`@Lock(LockModeType.PESSIMISTIC_WRITE)`) thay vì đọc snapshot MVCC thông thường dưới `REPEATABLE READ`, giúp chẩn đoán chính xác trạng thái vừa được giao dịch Admin commit: `404 FOOD_NOT_FOUND`, `409 FOOD_UNAVAILABLE` (ví dụ món vừa chuyển sang `INACTIVE` song song checkout ở `C11`), hoặc `409 INSUFFICIENT_STOCK`. Đồng thời `FoodRepositoryImpl.decrementStockAtomic` luôn gọi `PersistenceContextSync.refreshIfManaged` kể cả khi `updated == 0` để tránh entity `Food` trong L1 cache mang trạng thái cũ.
- **Tránh dùng `@Modifying(clearAutomatically = true)`:** việc xóa toàn bộ Persistence Context trong cùng transaction checkout sẽ làm detached các entity đang quản lý (`User`, `Cart`, `Order`). Thay vào đó, [`PersistenceContextSync.refreshIfManaged`](../../src/main/java/org/example/repository/PersistenceContextSync.java) sử dụng Hibernate `SessionImplementor` và `PersistenceContext` để kiểm tra đúng thực thể `(entityClass, id)`: nếu thực thể đó đang nằm trong L1 cache (`entityManager.contains(managed)`), hệ thống mới gọi `entityManager.refresh(managed)`, giữ nguyên trạng thái quản lý của các thực thể khác. Toàn bộ thao tác `EntityManager` được đóng gói trong package `org.example.repository`, tuân thủ quy tắc `ArchitectureTest` cấm tầng `..service..` import `jakarta.persistence` hay `org.hibernate`.

### 3.2. User Row Lock Anchor (`OD-03`) & Chứng minh thứ tự khóa toàn cục (Lock DAG)
Để xử lý đồng thời các bất thường liên quan đến giỏ hàng trên cùng một tài khoản (`C10` lost update khi `addToCart`, race condition `uq_carts_user` khi tạo giỏ lần đầu, `C02` double checkout và `C06` sửa giỏ song song checkout):
- `UserRepository` cung cấp `lockIdForUpdate(@Param("id") Long id)` sử dụng `@Lock(LockModeType.PESSIMISTIC_WRITE)` (`SELECT u.id FROM users u WHERE u.id = :id FOR UPDATE`).
- `CartService.lockUser(userId)` được gọi **là câu lệnh SQL đầu tiên** ngay khi mở transaction trong `addToCart`, `updateCartItem`, `removeCartItem`, `getItemsForCheckout` (bỏ `readOnly = true` để chạy trong RW transaction của `OrderService.create`) và `clearCart`.
- **Ý nghĩa dưới MySQL InnoDB `REPEATABLE READ`:** InnoDB thiết lập snapshot đọc nhất quán (consistent read snapshot) tại câu `SELECT` non-locking đầu tiên của transaction. Nhờ việc gọi `lockIdForUpdate(userId)` *trước* mọi truy vấn `SELECT` lên `carts`/`cart_items`, giao dịch đến sau phải chờ giao dịch trước nhả khóa dòng `users` trước khi thiết lập snapshot của chính mình — loại bỏ hiện tượng đọc dữ liệu cũ từ snapshot quá khứ. Đồng thời, do bảng `carts` và `orders` đều có khóa ngoại tham chiếu `users(id)`, việc nắm X-Lock trên `users(userId)` ngay từ đầu bao hàm luôn S-Lock kiểm tra khóa ngoại khi `INSERT INTO carts`/`orders`.
- **Global Lock-Order DAG (Đồ thị khóa có hướng không chu trình):**
  $$\text{users (by userId)} \longrightarrow \text{orders (existing orderId)} \longrightarrow \text{foods (by foodId ASC)} \longrightarrow \text{orders / order\_items (new insert)}$$
  Mỗi luồng nghiệp vụ chỉ đi theo một chiều trên đồ thị:
  - Thao tác giỏ hàng: `users(userId) -> carts / cart_items`.
  - Checkout (`OrderService.create`): `users(userId) -> foods (foodId ASC) -> orders / order_items (insert) -> cart_items (delete)`.
  - Hủy đơn (`OrderService.cancel` / `updateStatus` sang `CANCELLED`): `orders(orderId) -> foods (foodId ASC)`.
  Không có luồng nào giữ khóa `orders` hay `foods` rồi mới quay lại xin khóa `users`, nhờ đó ngăn ngừa chu trình khóa AB–BA trên đa tài nguyên.

### 3.3. Thứ tự `foodId ASC` và conditional order state transition (`OD-04`)
- **Trong `OrderService.create()`:** Danh sách `cart` (kiểu `LinkedHashMap` giữ thứ tự thêm vào giỏ) được sắp xếp theo khóa `foodId ASC` khi gọi `foodService.reserveStock(entry.getKey(), entry.getValue())` để tránh deadlock đảo thứ tự món (`C07`). Tuy nhiên, khi dựng `OrderItem` và `OrderDto.items`, `OrderService` vẫn duyệt lại `cart` theo thứ tự chèn ban đầu để giữ nguyên hành vi trình bày DTO của Pha 1.
- **Trong `OrderService.cancel()` và `OrderService.updateStatus()`:**
  - `OrderRepositoryImpl` cung cấp 3 phương thức cập nhật có điều kiện nguyên tử (`cancelOrderAtomic`, `confirmOrderAtomic`, `advanceStatusAtomic`) đều kiểm tra đồng thời `id`, trạng thái nguồn hợp lệ và `version = :expectedVersion`, tự tăng `version = version + 1L` và cập nhật `updatedAt`. Phần dựng query chuyển trạng thái trong `advanceStatusAtomic` dùng một helper tham số hóa chung cho `PROCESSING`/`SHIPPING`/`COMPLETED`.
  - Khi hủy đơn (`cancel` cho `CUSTOMER` chỉ với `[PENDING]`; `updateStatus` sang `CANCELLED` cho `EMPLOYEE` với `[PENDING, CONFIRMED, PROCESSING]`), quyền gọi `releaseOrderStockSorted(order)` (sắp xếp `OrderItem` theo `foodId ASC`) được gắn chặt với điều kiện `if (updated != 1) throw invalidTransition();`. Nếu hai giao dịch hủy hoặc xác nhận và hủy chạy đua, chỉ duy nhất một giao dịch đạt `updated == 1`; giao dịch còn lại nhận `409 INVALID_ORDER_TRANSITION` và không hoàn kho lần hai.
  - Phản hồi DTO sau chuyển trạng thái được dựng qua `OrderDto.withTransition(...)` (tái sử dụng `OrderDto.fromEntity(order)`), đảm bảo đồng bộ `status`, `confirmedBy`, `confirmedAt`, `cancelledAt`, `completedAt`, `updatedAt`.
  - Khi nhân viên hủy đơn đã ở trạng thái `CONFIRMED` hoặc `PROCESSING`, câu lệnh `cancelOrderAtomic` giữ nguyên giá trị `confirmedBy` và `confirmedAt` phục vụ audit trail.

---

## 4. Hợp đồng `ETag` / `If-Match` cho quản trị món ăn (`ADR-002` / `OD-02`)

Để ngăn cả hai dạng lỗi ghi đè tồn kho khi Admin cập nhật món (`PUT /api/foods/{id}`): (i) giao dịch DB chồng chéo với checkout/cancel và (ii) dữ liệu form cũ trên trình duyệt của Admin sau khi khách đã đặt đơn (`C05`), Pha 2 triển khai chính sách 2 chế độ:

1. **Phản hồi phiên bản, khóa dòng & Header `ETag`:**
   - `FoodDto` mở rộng thêm trường `Long version` (giữ constructor 8 tham số để tương thích ngược các test cũ).
   - `FoodController.withEtag(...)` đính kèm header `ETag: "<version>"` cho `GET /api/foods/{id}`, `POST /api/foods` (`201 Created`) và `PUT /api/foods/{id}` (`200 OK`).
   - Trong `FoodService`, `createFood` xả qua `foodRepository.saveChanges(food)`; cả `updateFood` và `deleteFood` đều khóa dòng đích qua `findByIdForUpdate` và gọi `saveChanges(food)` (`saveAndFlush`) trước khi trả kết quả, giúp mọi thay đổi trong `PUT /api/foods/{id}` phản ánh ngay `version` mới tăng và header `ETag` mới cho các thao tác `PUT` nối tiếp (khi thực sự có thay đổi trường dữ liệu trên DB), đồng thời tránh xung đột `@Version` giả giữa các admin cùng thao tác.
2. **Tiếp nhận Precondition (`FoodController` & `FoodRequest`):**
   - Hỗ trợ đồng thời HTTP header `If-Match` (chấp nhận dạng `"3"`, `W/"3"`, `3`) và trường JSON `FoodRequest.expectedVersion` (`@Min(0)`).
   - `FoodController.parseIfMatchVersion` từ chối định dạng rỗng, không phải số hoặc số âm với `400 VALIDATION_ERROR`.
   - `FoodService.updateFood` kiểm tra nếu cả `If-Match` và `expectedVersion` đều được gửi nhưng khác giá trị nhau $\to$ `400 VALIDATION_ERROR`.
3. **Quy tắc bắt buộc khi sửa tồn kho (`FoodService.updateFood`):**
   - **Khi `request.stockQuantity() != null`:** Bắt buộc phải có `effectiveVersion` (`If-Match` hoặc `expectedVersion`). Nếu thiếu cả hai $\to$ `BusinessException.preconditionRequired("VERSION_PRECONDITION_REQUIRED", ...)` ánh xạ ra **HTTP `428 Precondition Required`**. Nếu có nhưng `!Objects.equals(food.getVersion(), effectiveVersion)` $\to$ **HTTP `409 CONCURRENCY_CONFLICT`**.
   - **Khi `request.stockQuantity() == null`:** Admin chỉ sửa thông tin mô tả/tên/giá/trạng thái và giữ nguyên `stockQuantity` hiện tại. Nếu có gửi precondition mà lệch version vẫn trả `409 CONCURRENCY_CONFLICT`; nếu không gửi precondition thì vẫn cho phép cập nhật metadata, trong khi `@Version` và khóa dòng bảo vệ ở mức transaction nếu có xung đột ghi đồng thời trước khi commit.

---

## 5. Chuẩn hóa xử lý ngoại lệ đồng thời và truy vết (`GlobalErrors` & `CorrelationIdFilter`)

### 5.1. Ánh xạ ngoại lệ và an toàn log trong `GlobalErrors`
[`GlobalErrors`](../../src/main/java/org/example/common/GlobalErrors.java) bổ sung xử lý cho cả ngoại lệ xảy ra khi thực thi truy vấn lẫn ngoại lệ bị Spring bọc khi commit transaction:
- `BusinessException.Type.PRECONDITION_REQUIRED` $\to$ HTTP `428` (`VERSION_PRECONDITION_REQUIRED`).
- `OptimisticLockingFailureException` $\to$ HTTP `409 CONCURRENCY_CONFLICT` với thông điệp nghiệp vụ trung lập (`"Dữ liệu đã được cập nhật bởi giao dịch khác, vui lòng tải lại và thử lại."`).
- `PessimisticLockingFailureException`, `ConcurrencyFailureException` $\to$ HTTP `409 CONCURRENT_UPDATE`.
- `DataIntegrityViolationException`: trả `409 CONFLICT` với thông điệp chung, đồng thời chỉ ghi log warning tên lớp nguyên nhân gốc (`cause`) và `sqlErrorCode` (không ghi log chuỗi thông báo SQL thô hoặc dữ liệu PII như email/SĐT).
- `TransactionSystemException`: hàm `findConcurrencyCause(...)` duyệt chuỗi `getCause()` (dùng `IdentityHashMap` tránh vòng lặp cause) kết hợp `NestedExceptionUtils.getMostSpecificCause(root)`:
  - Nếu gặp `OptimisticLockingFailureException` hoặc `OptimisticLockException` $\to$ HTTP `409 CONCURRENCY_CONFLICT`.
  - Nếu gặp `ConcurrencyFailureException`, `PessimisticLockException`, `LockTimeoutException`, hoặc `SQLException` có MySQL error code `1213` (Deadlock) hay `1205` (Lock wait timeout) $\to$ HTTP `409 CONCURRENT_UPDATE`.
  - Các `TransactionSystemException` không phải lỗi đồng thời vẫn giữ nguyên **HTTP `500 INTERNAL_ERROR`** để không che giấu lỗi hệ thống thực sự.

### 5.2. `CorrelationIdFilter` (`ADR-004` / Observability)
[`CorrelationIdFilter`](../../src/main/java/org/example/platform/observability/CorrelationIdFilter.java) (`@Order(Ordered.HIGHEST_PRECEDENCE)`) thực hiện cho mọi HTTP request:
- Đọc header `X-Correlation-Id` từ client nếu khớp mẫu an toàn `^[A-Za-z0-9._:-]{1,128}$`; nếu thiếu hoặc không hợp lệ thì sinh `UUID.randomUUID().toString()`.
- Đưa giá trị vào `MDC.put("correlationId", correlationId)` và gán lại header `X-Correlation-Id` trên `HttpServletResponse`, dọn sạch `MDC.remove("correlationId")` trong khối `finally`.
- `GlobalErrors` đính kèm `[correlationId=...]` vào log cảnh báo/lỗi để đối chiếu nhanh giữa phản hồi API phía client và nhật ký sự cố phía server.

---

## 6. Tối ưu hóa đường đọc `GET /api/orders` & chỉ mục (`ADR-003` / `IMP-09`, `IMP-10`)

### 6.1. Loại bỏ N+1 query bằng Two-Stage Fetching
Ở Pha 1, `OrderRepository.search(...)` chỉ tải `Order` với `@OneToMany` `items` ở chế độ `LAZY`, khiến một request `GET /api/orders?page=0&size=20` trả 5 đơn hàng sinh ra **16 `Questions`** (1 câu lấy trang `orders` + 1 câu `count` + 5 câu truy vấn `order_items` cho từng đơn + các câu liên quan).

Nếu dùng trực tiếp `LEFT JOIN FETCH o.items` chung với `Pageable`, Hibernate sẽ phát cảnh báo `HHH000104: firstResult/maxResults specified with collection fetch; applying in memory` và kéo toàn bộ bảng `orders` về RAM để phân trang. Để xử lý dứt điểm mà vẫn giữ nguyên API `OrderService.list(...)` và `OrderPage` (và loại bỏ phương thức `OrderRepository.search(...)` không còn sử dụng):
1. **Giai đoạn 1 (`OrderRepository.findPageIds`):** Truy vấn chỉ cột `o.id` kèm `Pageable` (`LIMIT/OFFSET` thực thi chuẩn tại MySQL) theo thứ tự `o.createdAt desc, o.id desc`. Nếu trang rỗng (`ids.isEmpty()`), dừng ngay và trả về `List.of()` (chỉ tốn 2 truy vấn gồm `findPageIds` + `countMatching`).
2. **Giai đoạn 2 (`OrderRepository.findAllWithItemsByIds`):** Truy vấn `select distinct o from Order o left join fetch o.items where o.id in :ids order by o.createdAt desc, o.id desc` **không có `Pageable`**. Trong `OrderRepository.findPage(...)`, các thực thể trả về được sắp xếp lại theo đúng thứ tự danh sách `ids` của Giai đoạn 1.

**Kết quả đo kiểm thực tế trên `byteme-bench-mysql`** (`GET /api/orders?page=0&size=20` lặp 50 request warm, trả 5 đơn hàng):
- **Net `Com_select` / request:** giảm xuống chính xác **3.00** (`findPageIds` + `findAllWithItemsByIds` + `countMatching`), đạt độ phức tạp $O(1)$ không phụ thuộc kích thước trang.
- **Net `Questions` / request:** **8.00** (bao gồm 3 `SELECT` nghiệp vụ và các câu lệnh quản trị connection/read-only transaction của HikariCP/MySQL), giảm 50% so với **16 Questions** ở Pha 1.
- Trong `DatabaseMigrationAndQueryTests`, xác nhận 0 cảnh báo `HHH000104` trên mọi `pageSize` (`1, 5, 20, 50`) và trang rỗng.

### 6.2. Kiểm chứng kế hoạch thực thi (`EXPLAIN`) trên MySQL 8.4
`DatabaseMigrationAndQueryTests#explainQueriesVerifyMysql84PlansForFoodsAndOrders` chạy `ANALYZE TABLE foods, orders, order_items` và xác minh kế hoạch `EXPLAIN` sử dụng các chỉ mục của `V2`:
- Truy vấn danh mục `foods` (`status = 'ACTIVE' AND category_id = 1 ORDER BY id`): khớp `idx_foods_status_cat_id`.
- Truy vấn tìm kiếm `foods` theo `category_id` (`LOWER(name) LIKE '%phở%' OR ...`): sử dụng `idx_foods_status_cat_id` để thu hẹp tập ứng viên theo `(status, category_id)` trước khi quét biểu thức chuỗi con (ghi nhận trung thực theo `ADR-003` rằng chỉ mục B-tree thông thường không tăng tốc trực tiếp mẫu wildcard đứng đầu `%keyword%` hay hàm `LOWER(...)`).
- Truy vấn danh sách đơn hàng Customer (`user_id = 4 AND status IN (...) ORDER BY created_at DESC, id DESC LIMIT 20`): khớp `idx_orders_user_status_created`.
- Truy vấn hàng đợi Employee (`status IN (...) AND order_type = 'DELIVERY' ORDER BY created_at DESC, id DESC LIMIT 20`): khớp `idx_orders_status_type_created`.
- Truy vấn Stage 2 Two-Stage Fetch (`orders o LEFT JOIN order_items i ON o.id = i.order_id WHERE o.id IN (...)`): bảng `order_items` dùng `uq_order_items_order_food`.

---

## 7. Đánh giá chính sách runtime (`IMP-14`) & phạm vi trì hoãn (`IMP-13`)

### 7.1. Đánh giá trung thực `IMP-14` (HikariCP Max 50 / Tomcat Max 200)
Theo [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md), nhóm kỹ thuật giữ nguyên cấu hình runtime mặc định của môi trường thực nghiệm (HikariCP `maximum-pool-size = 50`, Tomcat `threads.max = 200`, `spring.jpa.open-in-view: false` đã có từ Pha 1, BCrypt cost factor 10) để bảo đảm tính khoa học cho kiểm thử đối chứng (ablation).

Trong toàn bộ chuỗi benchmark local Pha 2 (`B0` đến `B7` với mức tải lên tới **300 VUs** ở `B1`, **200 VUs** ở `B2`/`B7`, và **500 VUs** ở `B0`) lẫn đợt chạy đối chứng trên **Kaggle Cloud 4 vCPU `AMD EPYC 7B12`** (`24,921` requests ở `B0` 500 VUs, `112,667` requests ở `B1` 300 VUs), hệ thống ghi nhận:
- **0 lỗi `ConnectionTimeoutException`** từ HikariCP.
- **0 lỗi 5xx** hay từ chối kết nối do cạn kiệt Tomcat worker threads.
- Điểm giới hạn hiệu năng duy nhất ở `B3`/`B0` nằm tại chi phí CPU thuần của BCrypt cost=10 (~`64 ms` Local / ~`147 ms` Kaggle 4 vCPU), không phải nghẽn connection pool.

Vì không xuất hiện bằng chứng nghẽn pool hay thread thrashing, việc điều chỉnh tham số Tomcat/HikariCP ở `IMP-14` là **không cần thiết** và được giữ nguyên theo đúng tiêu chí bằng chứng của `ADR-004`.

### 7.2. Trạng thái `IMP-13` (`Idempotency-Key` — `DEFERRED`)
Hạng mục `Idempotency-Key` cho `POST /api/orders` (`OD-06`) tiếp tục giữ trạng thái **trì hoãn (`DEFERRED`)** ngoài phạm vi Pha 2. Cần nhấn mạnh sự khác biệt kỹ thuật: cơ chế `OD-03` (Lock Anchor `users`) xử lý double checkout *đồng thời* (`C02`: 1 đơn `201`, các request còn lại `400 EMPTY_CART`), và `400 EMPTY_CART` khi retry sau timeout (`C09`) giúp tránh tạo đơn thứ hai khi giỏ vẫn rỗng; tuy nhiên đây **không phải** cơ chế idempotent replay thực sự vì client không nhận lại `OrderDto` của đơn đã tạo và vẫn có thể tạo đơn mới nếu kịp thêm món vào giỏ trước khi retry. Giới hạn này đã được ghi minh bạch trong [`openapi.yaml`](../../src/main/resources/static/openapi.yaml).
