# Báo cáo triển khai kỹ thuật Pha 2: Hệ thống đặt đồ ăn ByteMe

- **Dự án:** ByteMe: Restaurant Ordering System
- **Nhánh làm việc:** `TungBeng` (baseline Pha 1: commit `510f6415b6af535ceec77213f0b0c7d5082123f7`, tag `p1-frozen-for-phase2`)
- **Mốc mã nguồn được kiểm toán (`HEAD`):** `5cf6acad47537b1dabed3ad250a636386697b1ef` (`5cf6aca`)
- **Nền tảng:** Java 21 (`21.0.10`), Spring Boot `3.5.16`, MySQL `8.4` (Docker/Testcontainers, InnoDB `REPEATABLE READ`), Spring Data JPA / Hibernate 6, Flyway
- **Trạng thái kiểm chứng theo mốc commit:**
  - Trên `HEAD` `5cf6aca`: `123/123` kiểm thử Maven (Docker MySQL `8.4`) và `7/7` unit test của `scripts/test_reset_database.py` đạt khi chạy lại kiểm toán.
  - Trên mốc `c3f7ec2` (trước đợt dọn mã nguồn `69a1a55`): `211/211` kiểm tra API trên Docker Compose cô lập (`scripts/test-endpoints.py`, `.local/endpoint-test-results.json`, chưa chạy lại sau `69a1a55`).
  - Trên mốc `155f971`: bộ benchmark Local và Kaggle Cloud CPU (`B0` đến `B7`, `N+1`, `B6` conservation; chưa chạy lại sau các commit sửa đổi tiếp theo).

---

## 1. Tổng quan kiến trúc và tiến trình triển khai (`Gate G0` đến `G4`)

Giai đoạn 2 của ByteMe xử lý các lỗi toàn vẹn dữ liệu khi chạy đồng thời, chuẩn hóa nâng cấp lược đồ CSDL bằng Flyway, thay thế truy vấn `N+1` trên `GET /api/orders`, chuẩn hóa hợp đồng `ETag`/`If-Match` và ánh xạ lỗi/truy vết API mà vẫn giữ nguyên cấu trúc phân tầng (`controller -> service -> repository`) và 18 endpoint (UC01 đến UC18) từ Pha 1.

Các điểm nền tảng cần phân biệt giữa Pha 1 và Pha 2:
- Cấu hình `spring.jpa.open-in-view: false`, JWT `RS256` (`LocalRsaTokenIssuer`, `NimbusJwtDecoder`), mã hóa mật khẩu BCrypt (`BCryptPasswordHasher`), `LoginIpFilter`/`LoginRateLimiter` cho đăng nhập (`/api/auth/token`) và mô hình 18 endpoint đã tồn tại từ Pha 1.
- Pha 2 bổ sung `ArchitectureTest` (ArchUnit `1.4.1`) kiểm tra 5 quy tắc bảo vệ ranh giới của tầng `..service..` (không phụ thuộc `..controller..`, `org.springframework.web`, `jakarta.persistence`, `org.hibernate`, `java.sql`, `javax.sql` và không gọi `JpaRepository.flush`). Bộ quy tắc này không bao phủ mọi chiều phụ thuộc giữa `controller` và `repository`.
- Chuỗi commit Pha 2 sau `p1-frozen-for-phase2`: `6816a78` (probe và benchmark Pha 1) -> `155f971` (triển khai Pha 2 và artifact benchmark) -> `c3f7ec2` (sửa hợp đồng quản trị món ăn, bảo mật đăng ký, `GlobalErrors` và sửa `U2`) -> `69a1a55` (loại bỏ `jjwt-*` không dùng trong `pom.xml`, xóa `package-lock.json`, tái cấu trúc 6 lớp Java, chỉnh định dạng 4 tài liệu Pha 1) -> `5cf6aca` (rút gọn `README.md`).

| Cổng | Mục tiêu chính | Thành phần đại diện | Trạng thái kiểm chứng |
| :--- | :--- | :--- | :--- |
| **G0 (Design & ADRs)** | Chốt 4 ADR (`ADR-001`..`ADR-004`, `OD-01`..`OD-06`) | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md), [`ADR-002`](adr/ADR-002-admin-food-inventory-contract.md), [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md), [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md) | Hoàn thành (có ghi chú đối chiếu tại từng ADR) |
| **G1 (Schema & Flyway)** | `flyway-core`/`flyway-mysql`, `Phase1BaselineValidator`, `ddl-auto: validate`, `V1`, `V2`, `U2` | [`Phase1BaselineValidator`](../../src/main/java/org/example/platform/config/Phase1BaselineValidator.java), [`V1`](../../src/main/resources/db/migration/V1__init_baseline_schema.sql), [`V2`](../../src/main/resources/db/migration/V2__phase2_concurrency_and_constraints.sql), [`U2`](migrations/U2__phase2_rollback_manual.sql) | Đạt trên MySQL 8.4 (`DatabaseMigrationAndQueryTests` 7/7 trên `HEAD`) |
| **G2 (Concurrency & Contract)** | Khóa neo `users`, Atomic SQL tồn kho, `foodId ASC`, conditional order transition, `ETag`/`If-Match`/`428`/`409`, `GlobalErrors` | `FoodRepositoryImpl`, `OrderRepositoryImpl`, `PersistenceContextSync`, `UserRepository`, `CartService`, `OrderService`, `FoodService`, `FoodController`, `GlobalErrors` | Đạt 13/13 `ConcurrencyCorrectnessTests` trên `HEAD`; `211/211` E2E tại `c3f7ec2` |
| **G3 (Read Path & Security)** | Two-Stage Fetching (`OrderRepository.findPage`), `EXPLAIN`, `CorrelationIdFilter`, giới hạn đăng ký & kích thước JSON | `OrderRepository`, `CorrelationIdFilter`, `LoginIpFilter`, `LoginRateLimiter`, `AuthJsonAdvice` | Đạt N+1 `<= 3` queries; `EXPLAIN ANALYZE` `D1`..`D3` và quét lại ZAP chưa thực hiện |
| **G4 (Verify & Bench)** | Hồi quy Maven, E2E, reset harness và benchmark Local/Kaggle `B0`..`B7` | `123/123` Maven (`HEAD`), `7/7` reset test (`HEAD`), [`benchmarks-local/all_results.json`](benchmarks-local/all_results.json), [`kaggle_benchmark_summary.json`](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json) | Maven & reset đạt trên `HEAD`; benchmark thuộc mốc `155f971` |

---

## 2. Quản trị schema & Flyway migration (`ADR-003` / `OD-05`)

### 2.1. Cấu hình, guard nâng cấp và tách biệt vòng đời migration
Trong `pom.xml`, dự án bổ sung `org.flywaydb:flyway-core` và `org.flywaydb:flyway-mysql` (theo BOM Spring Boot `3.5.16`). Tại `src/main/resources/application.yml`, Flyway và Hibernate schema validation được cấu hình cho cả CSDL trống lẫn CSDL Pha 1 đã có sẵn:
- `spring.jpa.hibernate.ddl-auto: validate` (kiểm tra schema thực tế khớp entity khi khởi động).
- `spring.flyway.enabled: true`
- `spring.flyway.locations: classpath:db/migration`
- `spring.flyway.baseline-on-migrate: true`
- `spring.flyway.baseline-version: 1`
- `spring.flyway.validate-on-migrate: true`

Để ngăn `baseline-on-migrate: true` tự động baseline nhầm một CSDL ngoại lai hoặc thiếu bảng/vi phạm điều kiện trước khi chạy `V2`, [`Phase1BaselineValidator`](../../src/main/java/org/example/platform/config/Phase1BaselineValidator.java) cài đặt Flyway `Callback` tại sự kiện `Event.BEFORE_BASELINE`:
- Kiểm tra sự tồn tại của đúng 7 bảng Pha 1 (`users`, `categories`, `foods`, `carts`, `cart_items`, `orders`, `order_items`) và các cột tương ứng trên từng bảng.
- Xác nhận chưa tồn tại cột `version` trên 3 bảng được nâng cấp và kiểm tra 0 vi phạm dữ liệu preflight (`stock_quantity >= 0`, `price > 0`, `cart_items.quantity > 0`, `order_items.quantity > 0`, `unit_price >= 0`).
- Ném `FlywayException` trước khi tạo `flyway_schema_history` nếu gặp bảng ngoại lai, thiếu bảng Pha 1, đã có cột `version` hoặc có dữ liệu vi phạm `CHECK`.

Tệp `src/main/resources/db/schema.sql` của Pha 1 được giữ nguyên để `DatabaseDesignTests` và script khởi tạo container Docker (`compose.yaml`) tiếp tục hoạt động. Khi DB được tạo sẵn từ `schema.sql` hợp lệ, Flyway chạy `Phase1BaselineValidator`, đánh dấu `V1` ở trạng thái `BASELINE` và chỉ thực thi `V2`. Trên MySQL trống, Flyway thực thi tuần tự `V1 -> V2`. Tệp `seed.sql` được tách riêng khỏi `db/migration` vì chứa dữ liệu thử nghiệm không idempotent.

### 2.2. Chi tiết `V1`, `V2`, số liệu lược đồ và quy trình khôi phục `U2`
1. **`V1__init_baseline_schema.sql`**: Khớp nguyên trạng `schema.sql` Pha 1 gồm 7 bảng InnoDB (`users`, `categories`, `foods`, `carts`, `cart_items`, `orders`, `order_items`) với **57 cột**, 7 `PRIMARY KEY`, 7 `UNIQUE`, 8 `FOREIGN KEY` và 7 `CHECK` (đều trên `users`).
2. **`V2__phase2_concurrency_and_constraints.sql`**:
   - **Cột phiên bản khóa lạc quan (`BIGINT NOT NULL DEFAULT 0`):** bổ sung `version` cho `foods`, `orders` và `cart_items`, nâng tổng số cột từ 57 lên **60 cột**.
   - **Năm ràng buộc `CHECK` mới (nâng tổng số `CHECK` toàn schema từ 7 lên 12):**
     - `chk_foods_stock_quantity`: `CHECK (stock_quantity >= 0)`
     - `chk_foods_price`: `CHECK (price > 0.00)`
     - `chk_cart_items_quantity`: `CHECK (quantity > 0)`
     - `chk_order_items_quantity`: `CHECK (quantity > 0)`
     - `chk_order_items_unit_price`: `CHECK (unit_price >= 0.00)`
   - **Ba chỉ mục kết hợp mới:**
     - `idx_foods_status_cat_id` trên `foods (status, category_id, id)`
     - `idx_orders_user_status_created` trên `orders (user_id, status, created_at DESC, id DESC)`
     - `idx_orders_status_type_created` trên `orders (status, order_type, created_at DESC, id DESC)`
     - Không tạo thêm chỉ mục riêng cho `order_items(order_id)` vì `uq_order_items_order_food (order_id, food_id)` đã hỗ trợ tra cứu theo tiền tố `order_id`.
3. **Xử lý rủi ro MySQL DDL Implicit Commit (`docs/phase2/migrations/U2__phase2_rollback_manual.sql`):**
   MySQL 8.4 tự động implicit commit ở mỗi câu lệnh DDL (`ALTER TABLE`, `CREATE INDEX`, `DROP INDEX`). Ngoài ra, khi `V2` tạo `idx_orders_user_status_created`, InnoDB xóa chỉ mục tự sinh `fk_orders_user` trên `orders(user_id)` và dùng chỉ mục mới để hậu thuẫn khóa ngoại. Vì vậy `U2` tạo lại `CREATE INDEX fk_orders_user ON orders (user_id);` trước khi xóa `idx_orders_user_status_created` để tránh `ERROR 1553` mà không phải gỡ ràng buộc khóa ngoại. Tài liệu `U2` gồm:
   - **Mục A (Preflight Checks):** kiểm tra 3 điều kiện dữ liệu (`invalid_foods_count`, `invalid_cart_items_count`, `invalid_order_items_count` đều bằng `0`) và hiện trạng cột/constraint/index.
   - **Mục B (Manual Rollback DDL):** tạo lại `fk_orders_user`, hạ các chỉ mục, ràng buộc và cột `version` theo thứ tự đảo ngược sau khi sao lưu bằng `mysqldump`. Trong `DatabaseMigrationAndQueryTests`, quy trình chạy Mục B trên CSDL cô lập `u2_rollback_test` thành công, giữ toàn vẹn dữ liệu 7 bảng, tiếp tục chặn `user_id` không hợp lệ qua `fk_orders_user` (`1452`) và cho phép chạy lại `V2`. Lưu ý: bài kiểm thử này tự tạo/xóa `flyway_schema_history` theo cấu trúc test và chạy trực tiếp Mục B qua JDBC, không mô phỏng lại tình huống fail giữa chừng của một câu lệnh DDL khi nâng cấp thực tế.

---

## 3. Giao thức đồng thời, khóa dữ liệu và toàn vẹn giao dịch (`ADR-001`)

### 3.1. Cập nhật tồn kho nguyên tử (`FoodRepositoryImpl`) & đồng bộ L1 cache (`PersistenceContextSync`)
Trong Pha 1, `FoodService.reserveStock()` đọc `Food` qua `findById`, kiểm tra `stockQuantity >= quantity` trong JVM rồi trừ trên entity, tạo lỗ hổng overselling/lost update (`C01`) và kích hoạt MySQL Deadlock `1213` khi Hibernate flush `UPDATE foods` sau bước `INSERT order_items` (nâng cấp từ FK S-Lock lên X-Lock).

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
- Nếu `decrementStockAtomic` trả về `0`, `FoodService.reserveStock()` gọi `findFoodForUpdate(id)` (`@Lock(LockModeType.PESSIMISTIC_WRITE)`) thay vì đọc snapshot MVCC dưới `REPEATABLE READ`, nhờ đó phân biệt được `404 FOOD_NOT_FOUND`, `409 FOOD_UNAVAILABLE` (món vừa chuyển sang `INACTIVE` ở `C11`), hoặc `409 INSUFFICIENT_STOCK`. Trong `FoodRepositoryImpl`, `decrementStockAtomic` luôn gọi `PersistenceContextSync.refreshIfManaged` kể cả khi `updated == 0` để tránh L1 cache giữ tồn kho cũ; riêng `incrementStockAtomic` chỉ gọi `refreshIfManaged` khi `updated > 0`.
- **Tránh dùng `@Modifying(clearAutomatically = true)`:** việc xóa toàn bộ Persistence Context trong cùng transaction checkout sẽ làm detached các entity đang được quản lý (`User`, `Cart`, `Order`). Thay vào đó, [`PersistenceContextSync.refreshIfManaged`](../../src/main/java/org/example/repository/PersistenceContextSync.java) kiểm tra nếu `(entityClass, id)` đang nằm trong L1 cache mới gọi `entityManager.refresh(managed)`, giữ nguyên trạng thái các entity khác. Toàn bộ thao tác `EntityManager` nằm trong `org.example.repository`, giữ tầng `..service..` tách khỏi `jakarta.persistence` và `org.hibernate`.

### 3.2. User Row Lock Anchor (`OD-03`) & thứ tự khóa toàn cục
Để xử lý đồng thời các thao tác giỏ hàng trên cùng một tài khoản (`C10` lost update khi `addToCart`, race condition `uq_carts_user` khi tạo giỏ lần đầu, `C02` double checkout và `C06` sửa giỏ song song checkout):
- `UserRepository` cung cấp `lockIdForUpdate(@Param("id") Long id)` sử dụng `@Lock(LockModeType.PESSIMISTIC_WRITE)`.
- `CartService.lockUser(userId)` được gọi ngay đầu transaction trong `addToCart`, `updateCartItem`, `removeCartItem`, `getItemsForCheckout` (bỏ `readOnly = true` để chạy trong RW transaction của `OrderService.create`) và `clearCart`.
- **Ý nghĩa dưới MySQL InnoDB `REPEATABLE READ`:** InnoDB tạo snapshot đọc tại câu `SELECT` non-locking đầu tiên của transaction. Khi gọi `lockIdForUpdate(userId)` trước mọi `SELECT` lên `carts`/`cart_items`, giao dịch sau phải chờ giao dịch trước nhả khóa dòng `users` rồi mới mở snapshot của mình, tránh đọc nhầm trạng thái giỏ cũ. Nắm X-Lock trên `users(userId)` cũng bao hàm S-Lock kiểm tra khóa ngoại khi `INSERT INTO carts`/`orders`.
- **Thứ tự khóa có hướng trên các luồng ứng dụng chính:**
  $$\text{users (by userId)} \longrightarrow \text{orders (existing orderId)} \longrightarrow \text{foods (by foodId ASC)} \longrightarrow \text{orders / order\_items (new insert)}$$
  Mỗi luồng nghiệp vụ đi theo một chiều:
  - Thao tác giỏ hàng: `users(userId) -> carts / cart_items`.
  - Checkout (`OrderService.create`): `users(userId) -> foods (foodId ASC) -> orders / order_items (insert) -> cart_items (delete)`.
  - Hủy đơn (`OrderService.cancel` / `updateStatus` sang `CANCELLED`): `orders(orderId) -> foods (foodId ASC)`.
  Trật tự này ngăn ngừa các chu trình khóa ứng dụng AB-BA đã quan sát ở `C01`, `C02`, `C07`. Tuy nhiên, thứ tự khóa mức bảng/dòng này không đồng nghĩa hệ thống miễn nhiễm mọi khả năng deadlock hoặc lock timeout của InnoDB (ví dụ gap lock hoặc luồng mới phát sinh về sau), nên tầng API vẫn ánh xạ SQL error `1213` và `1205` sang `409 CONCURRENT_UPDATE`.

### 3.3. Thứ tự `foodId ASC` và conditional order state transition (`OD-04`)
- **Trong `OrderService.create()`:** Danh sách `cart` (`LinkedHashMap` giữ thứ tự thêm vào giỏ) được sắp xếp theo khóa `foodId ASC` khi gọi `foodService.reserveStock(...)` để tránh deadlock đảo thứ tự món (`C07`). Khi tạo `OrderItem` và `OrderDto.items`, hệ thống vẫn duyệt lại `cart` theo thứ tự thêm ban đầu.
- **Trong `OrderService.cancel()` và `OrderService.updateStatus()`:**
  - `OrderRepositoryImpl` cung cấp 3 phương thức cập nhật có điều kiện nguyên tử (`cancelOrderAtomic`, `confirmOrderAtomic`, `advanceStatusAtomic`) đều gọi `entityManager.flush()` trước, kiểm tra `id`, trạng thái nguồn hợp lệ và `version = :expectedVersion`, tự tăng `version = version + 1L`, cập nhật `updatedAt`, và gọi `PersistenceContextSync.refreshIfManaged` khi `updated > 0`. Trong `advanceStatusAtomic`, câu lệnh JPQL được ghép chuỗi điều kiện `o.completedAt = :completedAt` ngay trong thân phương thức khi `completedAt != null`.
  - Khi hủy đơn (`cancel` của `CUSTOMER` với `[PENDING]`; `updateStatus` sang `CANCELLED` của `EMPLOYEE` với `[PENDING, CONFIRMED, PROCESSING]`), bước gọi `releaseOrderStockSorted(order)` (theo `foodId ASC`) chỉ chạy sau khi `if (updated != 1)` không bị kích hoạt. Nếu hai giao dịch hủy hoặc xác nhận và hủy chạy đua, chỉ một giao dịch đạt `updated == 1`; giao dịch còn lại nhận `409 INVALID_ORDER_TRANSITION` và không hoàn kho trùng.
  - Phản hồi DTO được dựng qua phương thức instance `OrderDto.fromEntity(order).withTransition(...)` (ghi nhận rằng bản thân `OrderDto` có 18 trường và không chứa trường `version`), cập nhật `status`, `confirmedBy`, `confirmedAt`, `cancelledAt`, `completedAt` và `updatedAt`.
  - Khi nhân viên hủy đơn từ `CONFIRMED` hoặc `PROCESSING`, `cancelOrderAtomic` giữ nguyên `confirmedBy` và `confirmedAt`.

---

## 4. Hợp đồng `ETag` / `If-Match` cho quản trị thực đơn (`ADR-002` / `OD-02`)

Để ngăn cả hai dạng lỗi ghi đè dữ liệu món ăn và tồn kho khi Admin cập nhật món (`PUT /api/foods/{id}`): giao dịch DB chồng chéo và dữ liệu form cũ trên trình duyệt (`C05`, `C12`, `C13`), hệ thống triển khai hợp đồng phiên bản thống nhất:

1. **Đọc món `INACTIVE` cho `ADMIN`, khóa dòng và header `ETag`:**
   - `FoodDto` mở rộng thêm trường `Long version` (giữ constructor 8 tham số để tương thích ngược các test cũ).
   - `FoodController.getFoodById` phân biệt theo quyền từ JWT: người dùng ẩn danh, `CUSTOMER` và `EMPLOYEE` chỉ đọc được món `ACTIVE` (`404 FOOD_NOT_FOUND` nếu `INACTIVE`), còn `ADMIN` mang Bearer JWT hợp lệ gọi `FoodService.getFoodByIdForAdmin(id)` để đọc cả món `INACTIVE` cùng `version` và `ETag` phục vụ nhập kho và mở bán lại.
   - `FoodController.withEtag(...)` đính kèm header `ETag: "<version>"` cho `GET /api/foods/{id}`, `POST /api/foods` (`201 Created`) và `PUT /api/foods/{id}` (`200 OK`); `DELETE /api/foods/{id}` trả header `ETag` trên `204 No Content` và hỗ trợ `If-Match` tùy chọn.
   - Trong `FoodService`, `createFood` xả qua `foodRepository.saveChanges(food)`; cả `updateFood` và `deleteFood` đều khóa dòng đích qua `findByIdForUpdate` và gọi `saveChanges(food)` (`saveAndFlush`) trước khi trả kết quả, giúp mọi thay đổi phản ánh ngay `version` mới và header `ETag` mới trên response.
2. **Tiếp nhận Precondition (`FoodController` & `FoodRequest`):**
   - Hỗ trợ đồng thời HTTP header `If-Match` (chấp nhận dạng `"3"`, `W/"3"`, `3`) và trường JSON `FoodRequest.expectedVersion` (`@Min(0)`).
   - `FoodController.parseIfMatchVersion` từ chối định dạng rỗng, không phải số hoặc số âm với `400 VALIDATION_ERROR`.
   - `FoodService.updateFood` kiểm tra nếu cả `If-Match` và `expectedVersion` đều được gửi nhưng khác giá trị nhau thì trả `400 VALIDATION_ERROR`.
3. **Quy tắc precondition thống nhất cho mọi `PUT /api/foods/{id}` (`FoodService.updateFood`):**
   - Mọi request `PUT /api/foods/{id}`, bất kể có truyền `stockQuantity` hay không, đều bắt buộc có `effectiveVersion` (`If-Match` hoặc `expectedVersion`). Nếu thiếu cả hai, hệ thống ném `BusinessException.preconditionRequired("VERSION_PRECONDITION_REQUIRED", ...)` ánh xạ ra HTTP `428 Precondition Required`. Nếu phiên bản không khớp DB (`!Objects.equals(food.getVersion(), effectiveVersion)`), hệ thống trả HTTP `409 CONCURRENCY_CONFLICT`.
   - Quy tắc này chặn tình trạng hai `ADMIN` sửa metadata đồng thời ghi đè mất dữ liệu của nhau và chặn `PUT` cũ phục sinh món đã bị `DELETE`, trong khi vẫn giữ nguyên `stockQuantity` hoặc `status` hiện tại nếu client truyền giá trị `null`.

---

## 5. Chuẩn hóa bảo mật đăng ký, xử lý ngoại lệ và truy vết (`AuthJsonAdvice`, `LoginRateLimiter`, `GlobalErrors`, `CorrelationIdFilter`)

### 5.1. Giới hạn tốc độ đăng ký và kích thước nội dung (`LoginIpFilter`, `LoginRateLimiter`, `AuthJsonAdvice`)
- `LoginIpFilter` mở rộng xử lý cả `POST /api/auth/register` bên cạnh `POST /api/auth/token`, dùng `applicationPath` chuẩn hóa đường dẫn servlet (`getServletPath()` hoặc fallback `getRequestURI()`), luôn lấy `request.getRemoteAddr()` và không tin cậy `X-Forwarded-For` hay ghi log mật khẩu/token.
- `LoginRateLimiter` tách 3 bảng đếm độc lập (`loginEmailBuckets`, `loginIpBuckets`, `registerIpBuckets`), quota đăng ký mặc định `auth.register.ip-limit = 30` request/IP/900 giây, trả `429 REGISTER_RATE_LIMITED` kèm `Retry-After` và `Cache-Control: no-store`. Khi một bảng đạt giới hạn kích thước bộ nhớ (`100,000` khóa), bộ đếm dọn mục hết hạn trước rồi mới loại mục cũ nhất trong chính bảng đó, tránh khóa nhầm toàn bộ người dùng khác hay ảnh hưởng luồng đăng nhập.
- `AuthJsonAdvice.beforeBodyRead` kiểm tra sớm `Content-Length` và đọc theo luồng giới hạn tối đa `auth.max-body-bytes` (mặc định `16384` byte), dừng ngay khi vượt ngưỡng và ném `BusinessException.payloadTooLarge` (`413 PAYLOAD_TOO_LARGE`) trước khi kiểm tra cấu trúc JSON chặt chẽ.

### 5.2. Ánh xạ ngoại lệ và an toàn log trong `GlobalErrors` và `MySqlAccountRepository`
[`GlobalErrors`](../../src/main/java/org/example/common/GlobalErrors.java) hợp nhất xử lý ngoại lệ persistence (`DataAccessException`, `TransactionSystemException`, `PersistenceException`, `AccountPersistenceException`) và không để [`MySqlAccountRepository`](../../src/main/java/org/example/repository/MySqlAccountRepository.java) nuốt `ConcurrencyFailureException`:
- `BusinessException.Type.PAYLOAD_TOO_LARGE` trả HTTP `413` (`PAYLOAD_TOO_LARGE`); `BusinessException.Type.PRECONDITION_REQUIRED` trả HTTP `428` (`VERSION_PRECONDITION_REQUIRED`).
- Lỗi độ dài hoặc tràn miền dữ liệu MySQL (`1406`, `1264`, `1690`, `1292`, `1366` hoặc SQLState nhóm `22xxx`, kể cả khi bọc trong `DataIntegrityViolationException`) trả **HTTP `400 VALIDATION_ERROR`**.
- Lỗi ràng buộc toàn vẹn (`1062` duplicate key, `1451`/`1452` foreign key, `3819` `CHECK` constraint kể cả qua `JpaSystemException` / `GenericJDBCException` hoặc SQLState nhóm `23xxx`) trả **HTTP `409 CONFLICT`**.
- Lỗi khóa lạc quan (`OptimisticLockingFailureException`, `OptimisticLockException`, `StaleObjectStateException`) trả **HTTP `409 CONCURRENCY_CONFLICT`**.
- Lỗi tranh chấp khóa (`ConcurrencyFailureException`, `PessimisticLockingFailureException`, `PessimisticLockException`, `LockTimeoutException`, hoặc `SQLException` mã `1213` / `1205`) trả **HTTP `409 CONCURRENT_UPDATE`**.
- Lỗi CSDL chưa phân loại (`1045`, lỗi kết nối, `IllegalStateException`...) vẫn trả **HTTP `500 INTERNAL_ERROR`** với thông báo chung ra client (`"Đã xảy ra lỗi hệ thống."`), không trả SQL thô, mật khẩu hay token ra HTTP response. Về phía server log, các lỗi đã phân loại (`400`/`409`) ghi `log.warn` kèm `correlationId`, URI, mã lỗi, `causeClass`, `sqlErrorCode` và `sqlState` (không in stack trace); riêng `persistenceFailure` (trước `500`) ghi `log.error` kèm `cause` và full stack trace (`e`) nhưng không in `sqlErrorCode`/`sqlState`, và `internal` ghi `log.error` kèm stack trace.

### 5.3. `CorrelationIdFilter` (`ADR-004` / Observability)
[`CorrelationIdFilter`](../../src/main/java/org/example/platform/observability/CorrelationIdFilter.java) (`@Order(Ordered.HIGHEST_PRECEDENCE)`) thực hiện cho mọi HTTP request:
- Đọc header `X-Correlation-Id` từ client nếu khớp mẫu an toàn `^[A-Za-z0-9._:-]{1,128}$`; nếu thiếu hoặc không hợp lệ thì sinh `UUID.randomUUID().toString()`.
- Đưa giá trị vào `MDC.put("correlationId", correlationId)` và gán lại header `X-Correlation-Id` trên `HttpServletResponse`, dọn sạch `MDC.remove("correlationId")` trong khối `finally`.
- `GlobalErrors` đính kèm `[correlationId=...]` vào log cảnh báo/lỗi để đối chiếu giữa phản hồi API phía client và nhật ký sự cố phía server.

### 5.4. Thay đổi dọn dẹp sau E2E (`69a1a55`, `5cf6aca`) và tồn đọng bảo mật
Sau mốc `c3f7ec2`, nhánh `TungBeng` có thêm hai commit trước đợt kiểm toán này:
- **Commit `69a1a55`:** gỡ bỏ 3 dependency `jjwt-*` không được dùng trong `pom.xml` (do [`AdapterConfiguration`](../../src/main/java/org/example/platform/config/AdapterConfiguration.java) sử dụng `spring-boot-starter-oauth2-resource-server` và `NimbusJwtDecoder`/`RSAKey`), xóa tệp `package-lock.json` dư thừa, tái cấu trúc 6 lớp Java (`SecurityConfiguration`, `FoodController`, `AdapterConfiguration`, `MySqlAccountRepository`, `AuthFailure`, và biên dịch sẵn regex trong `AuthValidation`), đồng thời chỉnh sửa định dạng 4 tài liệu Pha 1 (`architecture-single-restaurant.md`, `database-design.md`, `security-report.md`, `Project KTPM.md`). Bản đóng gói JAR sau `69a1a55` có SHA-256 `99954A7166DA922303AF8730F484C5B10D2191BE5646B3185FD5CE516B9507CE`.
- **Commit `5cf6aca`:** rút gọn `README.md` phục vụ trình bày đồ án.
- **Tồn đọng từ báo cáo bảo mật [`docs/security-report.md`](../security-report.md):** bản quét OWASP ZAP được ghi nhận từ ngày `25/10/2026` ở commit `e163fbbf` (trước Pha 2, không xuất hiện trong lịch sử Git nhánh hiện tại) còn 5 cảnh báo mức thấp/trung bình (`SEC-01`..`SEC-05`, nổi bật là thiếu `Content-Security-Policy` cho Swagger UI HTML và cảnh báo header/cross-domain). Các cảnh báo này chưa được quét ZAP lại trên mã nguồn Pha 2 hiện tại.

---

## 6. Tối ưu hóa đường đọc `GET /api/orders` & chỉ mục (`ADR-003` / `IMP-09`, `IMP-10`)

### 6.1. Loại bỏ N+1 query bằng Two-Stage Fetching
Ở Pha 1, `OrderRepository.search(...)` chỉ tải `Order` với `@OneToMany` `items` ở chế độ `LAZY`, gây truy vấn `N+1` trên `order_items` theo kích thước trang.
Nếu dùng trực tiếp `LEFT JOIN FETCH o.items` chung với `Pageable`, Hibernate phát cảnh báo `HHH000104: firstResult/maxResults specified with collection fetch; applying in memory` và kéo toàn bộ kết quả về RAM. Để xử lý mà vẫn giữ nguyên chữ ký `OrderService.list(...)` và `OrderPage` (loại bỏ `OrderRepository.search(...)`):
1. **Giai đoạn 1 (`OrderRepository.findPageIds`):** Truy vấn chỉ cột `o.id` kèm `Pageable` (`LIMIT/OFFSET` trên MySQL) theo thứ tự `o.createdAt desc, o.id desc`. Nếu trang rỗng (`ids.isEmpty()`), dừng ngay và trả về `List.of()`.
2. **Giai đoạn 2 (`OrderRepository.findAllWithItemsByIds`):** Truy vấn `select distinct o from Order o left join fetch o.items where o.id in :ids order by o.createdAt desc, o.id desc` không kèm `Pageable`. Trong `OrderRepository.findPage(...)`, danh sách trả về được sắp xếp lại theo đúng thứ tự `ids` của Giai đoạn 1.

**Kết quả đo kiểm N+1 trên `155f971` (Local và Kaggle):**
- Trên **Local `byteme-bench-mysql`** (50 request warm, `GET /api/orders?page=0&size=20` trả 5 đơn hàng): Pha 2 đạt **`Net Com_select` = 3.00/req** (`findPageIds` + `findAllWithItemsByIds` + `countMatching`) và **`Net Questions` = 8.00/req**. Lưu ý đối chiếu phương pháp: con số `16 Questions` của Pha 1 trong artifact `6816a78` xuất phát từ một lần đo chưa warm và chưa trừ chi phí truy vấn `SHOW GLOBAL STATUS` (~4 câu lệnh CLI), vì vậy không nên dùng trực tiếp tỷ lệ `16 -> 8` làm chuẩn đối chứng; còn `scripts/measure_n_plus_one.py` trên `HEAD` hiện lấy trung bình 10 request warm.
- Trên **Kaggle MySQL 8.0.46** (cùng phương pháp trừ hiệu chuẩn giữa Pha 1 và Pha 2): **`Net Com_select`/req giảm từ `7.0` xuống `3.0` (`-57.1%`)** và **`Net Questions`/req giảm từ `12.0` xuống `8.0` (`-33.3%`)**.
- Trong `DatabaseMigrationAndQueryTests` trên `HEAD` (`5cf6aca`), kiểm tra xác nhận 0 cảnh báo `HHH000104` trên mọi `pageSize` (`1, 5, 20, 50`) và trang rỗng, đồng thời tổng số `SELECT` mức `GET /api/orders` `<= 3`.

### 6.2. Kế hoạch thực thi (`EXPLAIN`) thực tế trên MySQL 8.4 và khoảng trống `IMP-10`
`DatabaseMigrationAndQueryTests#explainQueriesVerifyMysql84PlansForFoodsAndOrders` chạy `ANALYZE TABLE` và kiểm tra kế hoạch `EXPLAIN` (không phải `EXPLAIN ANALYZE`) trên dữ liệu nhỏ `seed.sql` (18 món ăn, 38 đơn hàng). Do điều kiện kiểm tra trong test chấp nhận chỉ mục xuất hiện ở cột `key` **hoặc** `possible_keys`, kết quả chạy trực tiếp trên MySQL 8.4 (`HEAD` `5cf6aca`) ghi nhận như sau:
- `[foods_active_category]` và `[foods_search_active_category]`: MySQL 8.4 thực tế chọn `key = fk_foods_category` (`type=ref`, `key_len=8`, `rows=4`, `Extra=Using where`), còn `idx_foods_status_cat_id` chỉ nằm trong `possible_keys`. Với tập dữ liệu nhỏ 18 dòng, optimizer chọn khóa ngoại 1 cột thay vì chỉ mục kết hợp mới; ngoài ra chỉ mục B-tree thông thường không tăng tốc biểu thức `LOWER(...) LIKE '%keyword%'`.
- `[orders_customer_list]`: chọn `key = idx_orders_user_status_created` (`type=range`, `key_len=90`, `rows=19`, `Extra=Using where; Using index; Using filesort`).
- `[orders_employee_queue_delivery]`: chọn `key = idx_orders_status_type_created` (`type=range`, `key_len=164`, `rows=18`, `Extra=Using where; Using index; Using filesort`). Do lọc `status IN (...)` tạo quét khoảng (`range`), MySQL vẫn dùng `Using filesort` cho `ORDER BY created_at DESC, id DESC`.
- `[orders_two_stage_items_fetch]`: bảng `orders` dùng `key=PRIMARY` (`type=range`, `rows=5`, `Using where; Using filesort`) và bảng `order_items` dùng `key=uq_order_items_order_food` (`type=ref`, `rows=2`, `Using index`).

**Khoảng trống chưa hoàn thành (`IMP-10` theo `ADR-003`):** Bộ đo `EXPLAIN ANALYZE` trên 3 quy mô dữ liệu giả lập `D1` (100 món / 1.000 đơn), `D2` (1.000 món / 10.000 đơn) và `D3` (10.000 món / 100.000 đơn) chưa được triển khai hoặc chạy kiểm chứng. Vì vậy hiệu quả sử dụng `idx_foods_status_cat_id` và chi phí `Using filesort` ở quy mô lớn mới dừng ở mức giả thuyết dựa trên cấu trúc chỉ mục, chưa có bằng chứng thực nghiệm.

---

## 7. Đánh giá chính sách runtime, đối chứng benchmark & hạn chế còn tồn tại

### 7.1. Chính sách runtime (`IMP-14`) và chênh lệch môi trường benchmark
Theo [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md), `application.yml` giữ nguyên mặc định Spring Boot: HikariCP `maximum-pool-size = 10`, Tomcat `threads.max = 200`, `spring.jpa.open-in-view: false`, BCrypt cost `10`. Tuy nhiên, cả hai đợt benchmark đối chứng Local và Kaggle (mốc `155f971`) đều truyền biến môi trường `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50`.
- Trên mốc `155f971` (tới 300 VUs ở `B1`, 200 VUs ở `B2`/`B7`, 500 VUs ở `B0`), không xuất hiện `ConnectionTimeoutException` từ HikariCP hoặc lỗi `5xx` cạn kiệt worker Tomcat; nút thắt CPU tại `B3`/`B0` nằm ở BCrypt cost `10` (~`64 ms` Local / ~`147 ms` Kaggle 4 vCPU).
- Tuy nhiên, dự án không thực hiện vòng quét tham số HikariCP/Tomcat cùng telemetry Actuator/JFR để chứng minh mức `10` hay `50` tối ưu hơn trên phần cứng cố định, nên `IMP-14` mới dừng ở mức phân tích log thực tế trong cấu hình benchmark.

### 7.2. Tổng hợp benchmark (`155f971`), phân tích sai lệch cũ và đánh đổi
Các số liệu đo tải dưới đây thuộc mốc `155f971` (trước `c3f7ec2`, `69a1a55`, `5cf6aca`). Những sửa đổi ở `c3f7ec2` bổ sung kiểm tra precondition trên đường quản trị `PUT /api/foods/{id}` và chẩn đoán `findByIdForUpdate` chỉ chạy khi `decrementStockAtomic` trả về `0`, không thay đổi đường đi thành công của checkout hay `GET /api/orders`, nhưng bản `HEAD` chưa được benchmark lại.
- **Bảo toàn tồn kho và truy vết log `B6` trên Kaggle (`.local/kaggle-final-logs/server_phase1.log` và `server_phase2.log`):**
  - Pha 1 bán lố `+8` suất (`283` so với `275` tồn ban đầu trên 5 món `14..18`).
  - Đối chiếu `server_phase1.log` cho thấy `7` phản hồi HTTP `500` tại `POST /api/orders` không phải MySQL `1213` deadlock như tên biến `checkout_deadlocks_5xx` trong `b6_checkout.js` gợi ý, mà là `StaleObjectStateException` / `ObjectOptimisticLockingFailureException` trên thực thể `CartItem` (ở Pha 1 không có `@Version`) khi các luồng xóa giỏ đồng thời (`EntityDeleteAction`). Ngoài ra log Pha 1 còn ghi nhận thêm `2` lỗi `500` (`EntityUpdateAction` trên `CartItem`) và `1` lỗi `409` (`1062`) ngay ở bước `POST /api/cart/items` bên trong kịch bản `B6` (chưa được `b6_checkout.js` kiểm tra check riêng), và `5` lỗi MySQL `1213` deadlock thực sự tại `POST /api/orders` đã bị `GlobalErrors` ánh xạ thành `409 CONCURRENT_UPDATE` nằm lẫn trong `2,972` phản hồi `409`. Kịch bản notebook đối chứng cũng từng truy vấn biến trạng thái `Innodb_deadlocks` không hợp lệ trên MySQL 8.0.
  - Pha 2 đạt `133` đơn `201`, bảo toàn `275/275` suất, `0` phản hồi `400 EMPTY_CART`, `0` lỗi `5xx`, và `server_phase2.log` hoàn toàn sạch lỗi nghiệp vụ hoặc deadlock. Đổi lại, P95 trên Kaggle tăng từ `28.14 ms` lên `70.94 ms` (`+152.1%`) và `Innodb_row_lock_time` tăng từ `5,404 ms` lên `83,442 ms` do xếp hàng khóa trên `users` và tuần tự hóa theo `foodId ASC`.
- **Tranh chấp giỏ hàng `B4`:** Pha 2 loại bỏ hoàn toàn `3` lỗi `1062 Duplicate entry` trên `cart_items.uq_cart_items_cart_food` ở Kaggle P1 (`checks = 100.00%`), nhưng làm P95 tăng mạnh từ `55.02 ms` lên `397.10 ms` (Kaggle) vì 100 VUs chia sẻ 3 tài khoản đều phải xếp hàng qua khóa neo `users`. (Ở `B4` Local tại `6816a78`, tỷ lệ `2.75%` lỗi của Pha 1 thực chất xuất phát từ kịch bản `b4_cart.js` chọn ngẫu nhiên trúng món ID `12` đang `INACTIVE`, trước khi kịch bản Kaggle cố định 17 món `ACTIVE`).
- **Ngưỡng k6 chưa đạt tại `B0`/`B1`/`B4` và lỗi tổng hợp `P99` Local:** Trên Kaggle Pha 2, `B0` ghi nhận P95 `6,186.77 ms` (không đạt ngưỡng `< 500 ms` do bão hòa BCrypt cost `10` ở 500 VUs trên 4 vCPU), `B1` P95 `113.55 ms` (vượt ngưỡng `< 100 ms`), và `B4` P95 `397.10 ms` (vượt ngưỡng `< 300 ms`). Trên Local, tệp tổng hợp `all_results.json` đã ghi nhầm `max_ms` vào trường `p99_ms` (khiến `B0` Local bị hiểu nhầm trượt `p(99) < 1200` với `1877.792 ms`, dù `B0_summary.json` thực tế đạt ngưỡng k6).

### 7.3. Phạm vi trì hoãn (`IMP-13`) và các giới hạn chưa hoàn thiện
1. **`Idempotency-Key` (`OD-06`, `DEFERRED`):** Không triển khai bảng lưu idempotency cho `POST /api/orders`. Khóa neo `users` (`C02`) và `400 EMPTY_CART` khi retry sau timeout (`C09`) ngăn tạo đơn thứ hai khi giỏ đã dọn trống, nhưng client không nhận lại `OrderDto` của đơn cũ và vẫn có thể tạo đơn mới nếu thêm lại món trước khi thử lại. Hạn chế này đã được ghi nhận trong `openapi.yaml`.
2. **Hợp đồng `DELETE /api/foods/{id}`:** Response trả header `ETag` mới và hỗ trợ `If-Match` nếu client gửi, nhưng không bắt buộc `428` khi thiếu `If-Match` (khác với `PUT /api/foods/{id}`).
3. **`LoginRateLimiter` đơn node:** Đếm trong `ConcurrentHashMap` trên RAM một instance và lấy IP trực tiếp từ `request.getRemoteAddr()`, chưa hỗ trợ triển khai đa node hoặc đứng sau reverse proxy cần `X-Forwarded-For` tin cậy.
4. **Hạng mục chưa kiểm chứng lại trên `HEAD` (`5cf6aca`):** `scripts/test-endpoints.py` (`211/211` ở `c3f7ec2`), hai bộ benchmark `155f971`, `EXPLAIN ANALYZE` `D1`..`D3` và quét bảo mật ZAP sau Pha 2.

---

## 8. Ma trận truy vết triển khai Pha 2

| Vấn đề hoặc yêu cầu | Hành vi Phase 1 | Thay đổi Phase 2 | Bằng chứng source code | Bằng chứng test | Trạng thái | Tài liệu liên quan |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Bảo vệ kiến trúc phân tầng & `open-in-view` | Không có test ArchUnit; đã tắt `open-in-view: false` | Thêm 5 quy tắc ArchUnit kiểm tra ranh giới `..service..`; giữ `open-in-view: false` | `application.yml`; `ArchitectureTest` | `ArchitectureTest`: 5/5 PASS trên `HEAD` | **VERIFIED** (phạm vi `..service..`) | [`architecture-single-restaurant.md`](../architecture-single-restaurant.md) |
| Trừ/hoàn kho nguyên tử & mất cập nhật (`C01`, `C08`, `C11`) | Đọc-sửa-ghi trên JVM qua `findById`, dễ oversell và deadlock `1213` | `decrementStockAtomic`/`incrementStockAtomic`, `@Version`, `PersistenceContextSync`, `findFoodForUpdate` | `FoodRepositoryImpl`, `FoodService`, `PersistenceContextSync`, `Food` | `ConcurrencyCorrectnessTests` `C01`, `C08`, `C11`; Kaggle `B6` `275/275` (`155f971`) | **VERIFIED** | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md) |
| Khóa neo `users` cho giỏ & checkout (`C02`, `C06`, `C09`, `C10`) | Không khóa tuần tự, phát sinh double checkout, duplicate cart item (`1062`), mất cập nhật | `UserRepository.lockIdForUpdate` gọi đầu giao dịch trong `CartService`; bỏ `readOnly` ở `getItemsForCheckout` | `UserRepository`, `CartService`, `OrderService`, `CartItem` (`@Version`) | `ConcurrencyCorrectnessTests` `C02`, `C06`, `C09`, `C10`; `B4` Kaggle `100.00%` (`155f971`) | **VERIFIED** | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md) |
| Thứ tự khóa đa món & chuyển trạng thái đơn (`C03`, `C04`, `C07`) | Duyệt theo thứ tự giỏ hàng; hủy/xác nhận dùng `save` thông thường dễ hoàn kho hai lần | Sắp xếp `foodId ASC` khi trừ/hoàn kho; `OrderRepositoryImpl` update điều kiện theo `status` & `version`, `OrderDto.withTransition` | `OrderService`, `OrderRepositoryImpl`, `OrderDto`, `Order` (`@Version`) | `ConcurrencyCorrectnessTests` `C03`, `C04`, `C07`; `OrderServiceTest`, `OrderIntegrationTest` | **VERIFIED** | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md) |
| Quản trị thực đơn `ETag`, `If-Match`, `428`/`409` & `INACTIVE` (`C05`, `C12`, `C13`) | `PUT` bỏ qua version, cho ghi đè form cũ; không rõ `INACTIVE` cho Admin | `ETag`, `If-Match`/`expectedVersion`, bắt buộc `428`/`409` cho mọi `PUT /api/foods/{id}`, `ADMIN` đọc `INACTIVE` | `FoodController`, `FoodService`, `FoodRequest`, `FoodDto`, `openapi.yaml` | `ConcurrencyCorrectnessTests` `C05`, `C12`, `C13`; `FoodServiceTest`, `FoodCartSecurityTest`; `211/211` E2E (`c3f7ec2`) | **VERIFIED** | [`ADR-002`](adr/ADR-002-admin-food-inventory-contract.md) |
| Flyway migration `V1`/`V2`, baseline guard & `U2` | Không dùng Flyway, chỉ `schema.sql`, không có `CHECK` số học hay `version` | `V1`, `V2` (+3 `version`, +5 `CHECK`, +3 index), `Phase1BaselineValidator`, `ddl-auto: validate`, `U2` | `V1`, `V2`, `Phase1BaselineValidator`, `application.yml`, `U2` | `DatabaseMigrationAndQueryTests` (7/7 trên `HEAD`) | **VERIFIED** (rollback Mục B qua JDBC test) | [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md) |
| Loại bỏ `N+1` trên `GET /api/orders` (`IMP-09`) | Lazy load `Order.items` sinh `N` câu `SELECT` phụ theo trang | Two-Stage Fetching (`findPageIds` + `findAllWithItemsByIds`), bỏ `OrderRepository.search` | `OrderRepository`, `OrderService` | `DatabaseMigrationAndQueryTests` (`<= 3` SELECT, 0 `HHH000104`); Kaggle `B5` (`7.0 -> 3.0 Net Com_select`) | **VERIFIED** | [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md) |
| Chỉ mục & kế hoạch thực thi quy mô `D1`..`D3` (`IMP-10`) | Chưa có composite index cho tìm kiếm món và phân trang đơn | Thêm 3 composite index trong `V2` và kiểm tra `EXPLAIN` trên dữ liệu `seed.sql` | `V2__phase2_concurrency_and_constraints.sql` | `DatabaseMigrationAndQueryTests` (MySQL 8.4 chọn `fk_foods_category` trên `foods` 18 dòng; chưa chạy `D1`..`D3`) | **PARTIAL** | [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md) |
| Bảo mật đăng ký, giới hạn JSON, ánh xạ lỗi & Correlation ID | Chưa rate-limit đăng ký/giới hạn body 16 KB; thiếu ánh xạ `1213`/`3819`/stale `CartItem`; thiếu MDC trace | Mở rộng `LoginIpFilter`/`LoginRateLimiter` sang `/api/auth/register`, `AuthJsonAdvice` (`413`), `GlobalErrors`, `CorrelationIdFilter` | `LoginIpFilter`, `LoginRateLimiter`, `AuthJsonAdvice`, `GlobalErrors`, `MySqlAccountRepository`, `CorrelationIdFilter` | `AuthIntegrationTest`, `AuthWebAndServiceTest`, `RateLimiterTest`, `LoginIpFilterTest`, `OrderWebTest`, `OrderIntegrationTest` (`HEAD`) | **VERIFIED** (chưa quét lại ZAP) | [`security-report.md`](../security-report.md) |
| Sửa cảnh báo ZAP `SEC-01`..`SEC-05` & tái quét sau Pha 2 | Báo cáo ZAP ngày `25/10/2026` (`e163fbbf`) ghi 5 cảnh báo (gồm thiếu CSP Swagger UI) | Chưa bổ sung CSP Swagger UI hoặc thực hiện lần quét ZAP mới cho Pha 2 | `SecurityConfiguration.java`, `docs/security-report.md` | Không có artifact quét ZAP mới ở Pha 2 | **NOT_IMPLEMENTED** | [`security-report.md`](../security-report.md) |
| Dọn dẹp `pom.xml` (`jjwt-*`) & refactor 6 lớp Java (`69a1a55`) | Còn `jjwt-*` không dùng trong `pom.xml` và `package-lock.json` | Gỡ `jjwt-*`, xóa `package-lock.json`, refactor 6 lớp Java (`AdapterConfiguration` giữ Nimbus RS256) | `pom.xml`, `AdapterConfiguration`, `AuthValidation`, `AuthFailure`, `SecurityConfiguration`, `FoodController`, `MySqlAccountRepository` | `123/123` Maven tests trên `HEAD` (`211/211` E2E chưa chạy lại sau `69a1a55`) | **VERIFIED** (hồi quy Maven); **PARTIAL** (E2E) | [`FINAL_RELEASE_REPORT.md`](FINAL_RELEASE_REPORT.md) |
| Đánh giá pool runtime (`IMP-14`) | Mặc định Spring Boot (`Hikari 10`, `Tomcat 200`) | Giữ mặc định `application.yml`; chỉ đặt Hikari `50` ở biến môi trường benchmark | `application.yml`, benchmark env manifests | Không có sweep tham số pool/Actuator/JFR | **PARTIAL** | [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md) |
| `Idempotency-Key` cho `POST /api/orders` (`IMP-13`) | Không hỗ trợ replay theo key | Giữ `DEFERRED`; tài liệu hóa hành vi `400 EMPTY_CART` ở `openapi.yaml` | `openapi.yaml`, `OrderController` | `C09` kiểm chứng retry giỏ rỗng trả `400`, không replay `OrderDto` | **DEFERRED** | [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md) |
| `EXPLAIN ANALYZE` trên dữ liệu lớn `D1`..`D3` | Không có kịch bản đo kích thước lớn | Không tạo dataset `D1`..`D3` trong repo hoặc test | Không có file/script | Không có test | **NOT_IMPLEMENTED** | [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md) |
