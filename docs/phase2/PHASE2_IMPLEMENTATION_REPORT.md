# Báo cáo triển khai kỹ thuật Pha 2: Hệ thống đặt đồ ăn ByteMe

<<<<<<< HEAD
- **Dự án:** ByteMe: Restaurant Ordering Backend
- **Nhánh làm việc:** `TungBeng` (dựa trên baseline Pha 1 commit `510f6415b6af535ceec77213f0b0c7d5082123f7`, tag `p1-frozen-for-phase2`)
- **Nền tảng:** Java 21, Spring Boot 3.5.16, MySQL 8.4 (InnoDB `REPEATABLE READ`), Spring Data JPA / Hibernate 6, Flyway
Báo cáo ghi nhận kết quả triển khai, kiểm thử cục bộ và [đối chứng Kaggle ngày 09/12/2026](../../kaggle/results/phase2-final-kaggle/README.md).
=======
- **Dự án:** ByteMe: Restaurant Ordering System
- **Nhánh làm việc:** `TungBeng` (baseline Pha 1: commit `510f6415b6af535ceec77213f0b0c7d5082123f7`, tag `p1-frozen-for-phase2`)
- **Mốc mã nguồn ứng dụng (`HEAD` app source):** `69a1a55d4156cb500edc9e1a32269398bd598516` (`HEAD` tài liệu trước đợt cập nhật Kaggle Version 3: `c4835df59213033563e07b35dcda6be2079eb783`)
- **Nền tảng:** Java 21, Spring Boot `3.5.16`, MySQL `8.4` (Docker/Testcontainers) và MySQL `8.0.46` (Kaggle Ubuntu 24.04.5), Spring Data JPA / Hibernate 6, Flyway
- **Trạng thái kiểm chứng:**
  - Trên mã nguồn ứng dụng `69a1a55` / `HEAD`: `123/123` kiểm thử Maven (Docker MySQL `8.4`), `211/211` kiểm thử API E2E trên Docker Compose cô lập (`scripts/test-endpoints.py`), và `7/7` unit test của `scripts/test_reset_database.py` đều đạt.
  - Trên Kaggle Cloud CPU ([Notebook Version 3](https://www.kaggle.com/code/tungbeng/byteme-phase-2-benchmark)): đã chạy đối chứng lại sạch với `application-phase1.jar` (`187f7af47fb56ee6d3ad3136ebc46eac232d53b26a8010b1149fbfa30a5c2224`) và `application-phase2.jar` (`e375c0d98626c7450ed48d7e8ba05014f074d050e8c5d10d95168cb7bb4fc13`) qua 3 cặp lần chạy `B0` đến `B7`.
>>>>>>> origin/TungBeng

---

## 1. Tổng quan kiến trúc và tiến trình triển khai (`Gate G0` đến `G4`)

Giai đoạn 2 của ByteMe xử lý các lỗi toàn vẹn dữ liệu khi chạy đồng thời, chuẩn hóa nâng cấp lược đồ CSDL bằng Flyway, thay thế truy vấn `N+1` trên `GET /api/orders`, chuẩn hóa hợp đồng `ETag`/`If-Match` và ánh xạ lỗi/truy vết API mà vẫn giữ nguyên cấu trúc phân tầng (`controller -> service -> repository`) và 18 endpoint (UC01 đến UC18) từ Pha 1.

Các điểm nền tảng cần phân biệt giữa Pha 1 và Pha 2:
- Cấu hình `spring.jpa.open-in-view: false`, JWT `RS256` (`LocalRsaTokenIssuer`, `NimbusJwtDecoder`), mã hóa mật khẩu BCrypt (`BCryptPasswordHasher`), `LoginIpFilter`/`LoginRateLimiter` cho đăng nhập (`/api/auth/token`) và mô hình 18 endpoint đã tồn tại từ Pha 1.
- Pha 2 bổ sung `ArchitectureTest` (ArchUnit `1.4.1`) kiểm tra 5 quy tắc bảo vệ ranh giới của tầng `..service..` (không phụ thuộc `..controller..`, `org.springframework.web`, `jakarta.persistence`, `org.hibernate`, `java.sql`, `javax.sql` và không gọi `JpaRepository.flush`). Bộ quy tắc này không bao phủ mọi chiều phụ thuộc giữa `controller` và `repository`.
- Chuỗi commit triển khai chính sau `p1-frozen-for-phase2`: `6816a78` (probe và kiểm toán Pha 1) -> `155f971` (triển khai Pha 2) -> `c3f7ec2` (hợp đồng quản trị món ăn, bảo mật đăng ký, `GlobalErrors` và sửa `U2`) -> `69a1a55` (loại bỏ `jjwt-*`, tái cấu trúc 6 lớp Java) -> `5cf6aca` & `c4835df` (cập nhật báo cáo và đối soát) -> đợt rerun Kaggle Version 3 và dọn tài liệu hiện tại.

| Cổng | Mục tiêu chính | Thành phần đại diện | Trạng thái kiểm chứng |
| :--- | :--- | :--- | :--- |
<<<<<<< HEAD
| **G0 (Design & ADRs)** | Chốt 4 quyết định kiến trúc `ADR-001`..`ADR-004` (`OD-01`..`OD-06`) | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md), [`ADR-002`](adr/ADR-002-admin-food-inventory-contract.md), [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md), [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md) | Hoàn thành |
| **G1 (Schema & Flyway)** | Bổ sung `flyway-core`/`flyway-mysql`, `Phase1BaselineValidator`, `ddl-auto: validate`, `V1` baseline, `V2` cột `version`, `CHECK`, composite index và `U2` rollback thủ công | `Phase1BaselineValidator`, [`V1`](../../src/main/resources/db/migration/V1__init_baseline_schema.sql), [`V2`](../../src/main/resources/db/migration/V2__phase2_concurrency_and_constraints.sql), [`U2`](migrations/U2__phase2_rollback_manual.sql) | Hoàn thành |
| **G2 (Concurrency P0)** | Khóa neo `users`, Atomic SQL tồn kho, `foodId ASC`, Conditional Order Transition (`OrderDto.withTransition`), `ETag`/`If-Match`/`428`/`409`, `GlobalErrors` | `FoodRepositoryImpl`, `OrderRepositoryImpl`, `PersistenceContextSync`, `UserRepository`, `CartService`, `OrderService`, `FoodService`, `FoodController`, `GlobalErrors` | Hoàn thành |
| **G3 (Read Path & Observability)** | Two-Stage Fetching (`OrderRepository.findPage`), kiểm chứng `EXPLAIN` MySQL 8.4, `CorrelationIdFilter` | `OrderRepository`, `CorrelationIdFilter`, `DatabaseMigrationAndQueryTests` | Hoàn thành |
| **G4 (Verification & Bench)** | 123/123 Maven tests (C01–C13, 7/7 Migration/Query/Rollback), xác minh rollback U2 trên MySQL 8.4 | `ConcurrencyCorrectnessTests`, `DatabaseMigrationAndQueryTests`, [local ở mốc 155f971](benchmarks-local/all_results.json), [Kaggle ngày 09/12/2026](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json) | Đã đo B0–B7. Pha 2 vượt ngưỡng độ trễ B0, B1, B4 trên Kaggle. |
=======
| **G0 (Design & ADRs)** | Chốt 4 ADR (`ADR-001`..`ADR-004`, `OD-01`..`OD-06`) | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md), [`ADR-002`](adr/ADR-002-admin-food-inventory-contract.md), [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md), [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md) | Hoàn thành |
| **G1 (Schema & Flyway)** | `flyway-core`/`flyway-mysql`, `Phase1BaselineValidator`, `ddl-auto: validate`, `V1`, `V2`, `U2` | [`Phase1BaselineValidator`](../../src/main/java/org/example/platform/config/Phase1BaselineValidator.java), [`V1`](../../src/main/resources/db/migration/V1__init_baseline_schema.sql), [`V2`](../../src/main/resources/db/migration/V2__phase2_concurrency_and_constraints.sql), [`U2`](migrations/U2__phase2_rollback_manual.sql) | Đạt trên MySQL 8.4 (`DatabaseMigrationAndQueryTests` 7/7) |
| **G2 (Concurrency & Contract)** | Khóa neo `users`, Atomic SQL tồn kho, `foodId ASC`, conditional order transition, `ETag`/`If-Match`/`428`/`409`, `GlobalErrors` | `FoodRepositoryImpl`, `OrderRepositoryImpl`, `PersistenceContextSync`, `UserRepository`, `CartService`, `OrderService`, `FoodService`, `FoodController`, `GlobalErrors` | Đạt 13/13 `ConcurrencyCorrectnessTests`; `211/211` E2E trên `69a1a55` |
| **G3 (Read Path & Security)** | Two-Stage Fetching (`OrderRepository.findPage`), `EXPLAIN`, `CorrelationIdFilter`, giới hạn đăng ký & kích thước JSON | `OrderRepository`, `CorrelationIdFilter`, `LoginIpFilter`, `LoginRateLimiter`, `AuthJsonAdvice` | Đạt N+1 `<= 3` queries (`7.00 -> 3.00` trên Kaggle); `EXPLAIN ANALYZE` `D1`..`D3` và quét lại ZAP chưa thực hiện |
| **G4 (Verify & Bench)** | Hồi quy Maven, E2E, reset harness và benchmark Kaggle CPU Version 3 (`B0`..`B7`) | `123/123` Maven, `211/211` E2E, `7/7` reset test, [`kaggle_benchmark_summary.json`](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json) | Đã chạy kiểm chứng đầy đủ trên cùng mã nguồn ứng dụng mới nhất |
>>>>>>> origin/TungBeng

---

## 2. Quản trị schema, lược đồ quan hệ (ERD) & Flyway migration (`ADR-003` / `OD-05`)

### 2.1. Lược đồ quan hệ (ERD) cập nhật Pha 2

```mermaid
erDiagram
    users ||--o| carts : "owns (Lock Anchor)"
    users ||--o{ orders : "places"
    users o|--o{ orders : "confirms (audit)"
    categories ||--o{ foods : "classifies"
    carts ||--o{ cart_items : "contains"
    foods ||--o{ cart_items : "references"
    orders ||--o{ order_items : "contains"
    foods ||--o{ order_items : "references"

    users {
        bigint id PK
        varchar email UK
        varchar phone UK
        varchar role
        varchar status
    }
    foods {
        bigint id PK
        bigint category_id FK
        varchar name UK
        decimal price "CHECK > 0"
        int stock_quantity "CHECK >= 0"
        varchar status
        bigint version "V2 @Version"
    }
    cart_items {
        bigint id PK
        bigint cart_id FK
        bigint food_id FK
        int quantity "CHECK > 0"
        bigint version "V2 @Version"
    }
    orders {
        bigint id PK
        bigint user_id FK
        varchar status
        bigint version "V2 @Version"
        varchar order_type
        bigint confirmed_by FK
    }
    order_items {
        bigint id PK
        bigint order_id FK
        bigint food_id FK
        varchar food_name "Snapshot"
        decimal unit_price "CHECK >= 0"
        int quantity "CHECK > 0"
    }
```

### 2.2. Cấu hình, guard nâng cấp và tách biệt vòng đời migration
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

### 2.3. Chi tiết `V1`, `V2`, số liệu lược đồ và quy trình khôi phục `U2`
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

## 3. Giao thức đồng thời, khóa dữ liệu và luồng giao dịch (`ADR-001`)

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

### 3.2. User Row Lock Anchor (`OD-03`) & đồ thị thứ tự khóa toàn cục (Lock-Order DAG)
Để xử lý đồng thời các thao tác giỏ hàng trên cùng một tài khoản (`C10` lost update khi `addToCart`, race condition `uq_carts_user` khi tạo giỏ lần đầu, `C02` double checkout và `C06` sửa giỏ song song checkout):
- `UserRepository` cung cấp `lockIdForUpdate(@Param("id") Long id)` sử dụng `@Lock(LockModeType.PESSIMISTIC_WRITE)`.
- `CartService.lockUser(userId)` được gọi ngay đầu transaction trong `addToCart`, `updateCartItem`, `removeCartItem`, `getItemsForCheckout` (bỏ `readOnly = true` để chạy trong RW transaction của `OrderService.create`) và `clearCart`.
- **Ý nghĩa dưới MySQL InnoDB `REPEATABLE READ`:** InnoDB tạo snapshot đọc tại câu `SELECT` non-locking đầu tiên của transaction. Khi gọi `lockIdForUpdate(userId)` trước mọi `SELECT` lên `carts`/`cart_items`, giao dịch sau phải chờ giao dịch trước nhả khóa dòng `users` rồi mới mở snapshot của mình, tránh đọc nhầm trạng thái giỏ cũ. Nắm X-Lock trên `users(userId)` cũng bao hàm S-Lock kiểm tra khóa ngoại khi `INSERT INTO carts`/`orders`.

```mermaid
flowchart LR
    U["users (by userId)\nLock Anchor FOR UPDATE"] --> C["carts / cart_items"]
    U --> F["foods (by foodId ASC)\nAtomic UPDATE X-Lock"]
    O["orders (existing orderId)\nConditional Atomic UPDATE"] --> F
    F --> OI["orders / order_items (new INSERT)\nFK S-Lock trên users đã được U bao hàm"]
```

Mỗi luồng nghiệp vụ đi một chiều theo đồ thị khóa trên:
- Thao tác giỏ hàng: `users(userId) -> carts / cart_items`.
- Checkout (`OrderService.create`): `users(userId) -> foods (foodId ASC) -> orders / order_items (insert) -> cart_items (delete)`.
- Hủy đơn (`OrderService.cancel` / `updateStatus` sang `CANCELLED`): `orders(orderId) -> foods (foodId ASC)`.
Trật tự này ngăn ngừa các chu trình khóa ứng dụng AB-BA đã quan sát ở `C01`, `C02`, `C07`. Tuy nhiên, thứ tự khóa mức bảng/dòng này không đồng nghĩa hệ thống miễn nhiễm mọi khả năng deadlock hoặc lock timeout của InnoDB (ví dụ gap lock hoặc luồng mới phát sinh về sau), nên tầng API vẫn ánh xạ SQL error `1213` và `1205` sang `409 CONCURRENT_UPDATE`.

### 3.3. Luồng tuần tự Checkout (UC13) và Hủy đơn hoàn kho (UC15 / UC17)

#### Sequence Diagram UC13: Tạo đơn hàng & trừ kho nguyên tử

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Khách hàng
    participant Filter as CorrelationId + Security
    participant API as OrderController
    participant Order as OrderService
    participant Cart as CartService
    participant UserRepo as UserRepository
    participant Food as FoodService / FoodRepoImpl
    participant OrderRepo as OrderRepository
    participant DB as MySQL (InnoDB)

    Customer->>Filter: POST /api/orders + Bearer JWT
    Filter->>API: AuthenticatedUser(customerId, CUSTOMER)
    API->>Order: create(customerId, request) [@Transactional]
    Order->>Order: applyOrderTypeRules(request)
    Order->>Cart: getItemsForCheckout(customerId)
    Cart->>UserRepo: lockIdForUpdate(customerId) [SQL ĐẦU TIÊN]
    UserRepo->>DB: SELECT id FROM users WHERE id = ? FOR UPDATE (X-Lock Anchor)
    Cart->>DB: SELECT carts & cart_items (sau khi giữ X-Lock)
    alt Giỏ hàng rỗng
        Order-->>Customer: 400 EMPTY_CART (Rollback)
    else Có món trong giỏ
        loop Duyệt món theo thứ tự foodId ASC
            Order->>Food: reserveStock(foodId, quantity)
            Food->>DB: UPDATE foods SET stock = stock - qty, version = version + 1 WHERE id = ? AND status = 'ACTIVE' AND stock >= qty
            alt affectedRows == 0
                Food-->>Customer: 404 FOOD_NOT_FOUND / 409 FOOD_UNAVAILABLE / 409 INSUFFICIENT_STOCK (Rollback toàn bộ)
            end
        end
        Order->>OrderRepo: save(Order PENDING + OrderItem theo thứ tự giỏ)
        OrderRepo->>DB: INSERT orders, order_items
        Order->>Cart: clearCart(customerId)
        Cart->>DB: DELETE cart_items
        Order->>DB: COMMIT
        Order-->>Customer: 201 Created + OrderDto + X-Correlation-Id
    end
```

#### Sequence Diagram UC15 / UC17: Hủy đơn hàng & hoàn kho đúng một lần

```mermaid
sequenceDiagram
    autonumber
    actor Actor as Customer / Employee
    participant Order as OrderService
    participant OrderRepo as OrderRepositoryImpl
    participant Food as FoodService / FoodRepoImpl
    participant DB as MySQL (InnoDB)

    Actor->>Order: DELETE /api/orders/{id} hoặc PUT /status CANCELLED
    Order->>DB: SELECT orders + order_items WHERE id = ? (lấy status, expectedVersion)
    Order->>Order: Kiểm tra tồn tại (404), quyền (403), hợp lệ state machine (409)
    Order->>OrderRepo: cancelOrderAtomic(orderId, allowedStatuses, expectedVersion, now)
    OrderRepo->>DB: UPDATE orders SET status='CANCELLED', cancelled_at=:now, version=version+1 WHERE id=:id AND status IN (:allowed) AND version=:ver
    alt updated != 1 (giao dịch khác đã đổi trạng thái/version)
        Order-->>Actor: 409 INVALID_ORDER_TRANSITION (KHÔNG hoàn kho)
    else updated == 1
        OrderRepo->>OrderRepo: PersistenceContextSync.refreshIfManaged(Order)
        loop Duyệt OrderItem theo foodId ASC
            Order->>Food: releaseStock(foodId, quantity)
            Food->>DB: UPDATE foods SET stock = stock + qty, version = version + 1 WHERE id = ?
        end
        Order->>DB: COMMIT
        Order-->>Actor: 200 OK (giữ nguyên confirmedBy/confirmedAt nếu có)
    end
```

- **Trong `OrderService.create()`:** Danh sách `cart` (`LinkedHashMap` giữ thứ tự thêm vào giỏ) được sắp xếp theo khóa `foodId ASC` khi gọi `foodService.reserveStock(...)` để tránh deadlock đảo thứ tự món (`C07`). Khi tạo `OrderItem` và `OrderDto.items`, hệ thống vẫn duyệt lại `cart` theo thứ tự thêm ban đầu.
- **Trong `OrderService.cancel()` và `OrderService.updateStatus()`:**
  - `OrderRepositoryImpl` cung cấp 3 phương thức cập nhật có điều kiện nguyên tử (`cancelOrderAtomic`, `confirmOrderAtomic`, `advanceStatusAtomic`) đều gọi `entityManager.flush()` trước, kiểm tra `id`, trạng thái nguồn hợp lệ và `version = :expectedVersion`, tự tăng `version = version + 1L`, cập nhật `updatedAt`, và gọi `PersistenceContextSync.refreshIfManaged` khi `updated > 0`. Trong `advanceStatusAtomic`, câu lệnh JPQL được ghép chuỗi điều kiện `o.completedAt = :completedAt` ngay trong thân phương thức khi `completedAt != null`.
  - Khi hủy đơn (`cancel` của `CUSTOMER` với `[PENDING]`; `updateStatus` sang `CANCELLED` của `EMPLOYEE` với `[PENDING, CONFIRMED, PROCESSING]`), bước gọi `releaseOrderStockSorted(order)` (theo `foodId ASC`) chỉ chạy sau khi `if (updated != 1)` không bị kích hoạt.
  - Phản hồi DTO được dựng qua phương thức instance `OrderDto.fromEntity(order).withTransition(...)` (`OrderDto` có 18 trường và không chứa trường `version`), giữ nguyên `confirmedBy` và `confirmedAt` khi nhân viên hủy đơn từ `CONFIRMED` hoặc `PROCESSING`.

---

## 4. Hợp đồng `ETag` / `If-Match` cho quản trị thực đơn (`ADR-002` / `OD-02`)

Để ngăn cả hai dạng lỗi ghi đè dữ liệu món ăn và tồn kho khi Admin cập nhật món (`PUT /api/foods/{id}`): giao dịch DB chồng chéo và dữ liệu form cũ trên trình duyệt (`C05`, `C12`, `C13`), hệ thống triển khai hợp đồng phiên bản thống nhất:
1. **Đọc món `INACTIVE` cho `ADMIN`, khóa dòng và header `ETag`:** `FoodDto` mở rộng thêm `Long version`; `FoodController.getFoodById` phân biệt `ADMIN` để gọi `FoodService.getFoodByIdForAdmin(id)`; `FoodController.withEtag(...)` đính kèm `ETag: "<version>"` cho `GET /api/foods/{id}`, `POST /api/foods`, `PUT /api/foods/{id}` và `DELETE /api/foods/{id}`; `FoodService` khóa dòng qua `findByIdForUpdate` và xả bằng `saveChanges(food)`.
2. **Tiếp nhận Precondition:** Hỗ trợ `If-Match` (`"3"`, `W/"3"`, `3`) và `FoodRequest.expectedVersion` (`@Min(0)`), từ chối bất đồng bộ hoặc định dạng sai bằng `400 VALIDATION_ERROR`.
3. **Quy tắc precondition thống nhất cho mọi `PUT /api/foods/{id}`:** Mọi request `PUT /api/foods/{id}`, bất kể có truyền `stockQuantity` hay không, đều bắt buộc có `effectiveVersion` (`428 VERSION_PRECONDITION_REQUIRED` nếu thiếu, `409 CONCURRENCY_CONFLICT` nếu sai). `DELETE /api/foods/{id}` trả `ETag` nhưng chưa bắt buộc `428` nếu thiếu `If-Match`.

---

## 5. Chuẩn hóa bảo mật đăng ký, xử lý ngoại lệ và truy vết

1. **Giới hạn tốc độ đăng ký và kích thước nội dung (`LoginIpFilter`, `LoginRateLimiter`, `AuthJsonAdvice`):** `LoginIpFilter` mở rộng xử lý `/api/auth/register` theo `request.getRemoteAddr()`; `LoginRateLimiter` tách 3 bảng đếm độc lập (`loginEmailBuckets`, `loginIpBuckets`, `registerIpBuckets`, giới hạn đăng ký 30 req/IP/900s -> `429 REGISTER_RATE_LIMITED`); `AuthJsonAdvice.beforeBodyRead` dừng đọc ngay khi vượt `16384` byte (`413 PAYLOAD_TOO_LARGE`).
2. **Ánh xạ ngoại lệ và an toàn log (`GlobalErrors`, `MySqlAccountRepository`):** Phân loại lỗi độ dài/miền MySQL (`1406`, `1264`, `1690`, `1292`, `1366`, `22xxx` -> `400 VALIDATION_ERROR`), ràng buộc (`1062`, `1451`/`1452`, `3819`, `23xxx` -> `409 CONFLICT`), khóa lạc quan (`409 CONCURRENCY_CONFLICT`), tranh chấp khóa (`1213`/`1205` -> `409 CONCURRENT_UPDATE`), không để lộ SQL hay secret ra HTTP response.
3. **`CorrelationIdFilter`:** Đọc hoặc sinh `X-Correlation-Id` khớp `^[A-Za-z0-9._:-]{1,128}$`, gắn `MDC` và header response cho mọi request.
4. **Dọn dẹp `pom.xml` (`69a1a55`):** Gỡ bỏ 3 dependency `jjwt-*` không dùng, xóa `package-lock.json`, biên dịch sẵn regex trong `AuthValidation`. Bản quét OWASP ZAP từ Pha 1 (`e163fbbf`, còn `SEC-01`..`SEC-05`) chưa được chạy lại ở Pha 2.

---

## 6. Tối ưu hóa đường đọc `GET /api/orders` & chỉ mục (`ADR-003` / `IMP-09`, `IMP-10`)

1. **Two-Stage Fetching:** Thay `OrderRepository.search(...)` bằng `findPageIds` (lấy ID theo `Pageable` `LIMIT/OFFSET`) rồi `findAllWithItemsByIds` (`left join fetch o.items where o.id in :ids`), giữ nguyên thứ tự ID và tránh `HHH000104`.
2. **Kết quả trên Kaggle CPU Version 3 (`3` lần chạy):** `Net Com_select/req` giảm từ `7.00` xuống `3.00` (`-57.14%`), `Net Questions/req` giảm từ `12.00` xuống `8.00` (`-33.33%`), xác minh phân trang `3/3 PASS`.
3. **Kế hoạch thực thi `EXPLAIN` thực tế:** Trên cả MySQL 8.4 Testcontainers và MySQL 8.0.46 Kaggle (`seed.sql`), truy vấn `orders` chọn `idx_orders_user_status_created` và `idx_orders_status_type_created`; riêng truy vấn `foods` vẫn chọn `fk_foods_category` thay vì `idx_foods_status_cat_id` do bảng `foods` có 18 dòng trong seed. Chưa đo `EXPLAIN ANALYZE` trên bộ dữ liệu lớn `D1..D3`.

---

## 7. Đánh giá chính sách runtime, benchmark Kaggle Version 3 và giới hạn

<<<<<<< HEAD
### 7.1. Cấu hình và bằng chứng cho IMP-14

Theo [ADR-004](adr/ADR-004-deferred-scope-and-runtime-policy.md), ứng dụng giữ HikariCP tối đa 10 kết nối, Tomcat tối đa 200 luồng, `open-in-view=false` và BCrypt cost 10. Benchmark local ở mốc `155f971` và [lần đo Kaggle ngày 09/12/2026](../../kaggle/results/phase2-final-kaggle/kaggle_environment_manifest.json) đều đặt `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50`.

B3 Pha 2 có P50 khoảng 64 ms ở local và 218.44 ms trên Kaggle. Đây là độ trễ HTTP của cả lần đăng nhập. Trong B6 trên Kaggle, tổng thời gian chờ khóa dòng tăng từ 7,961 lên 103,378 ms.

Giữ quyết định cấu hình hiện tại. Dữ liệu Kaggle chưa có chuỗi đo CPU, số luồng Tomcat bận và thời gian chờ kết nối HikariCP để phân biệt ảnh hưởng của từng thành phần. Cần thu thập các chỉ số này trước khi đề xuất thay đổi kích thước pool.
=======
1. **Chính sách runtime (`ADR-004` / `IMP-14`):** `application.yml` giữ nguyên mặc định (`Hikari 10`, `Tomcat 200`, `open-in-view: false`, BCrypt cost `10`), còn cấu hình benchmark trên Kaggle dùng `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50` và `-Xms2g -Xmx6g`. Chưa thực hiện vòng sweep Actuator/JFR để kết luận `10` hay `50` tối ưu hơn.
2. **Tổng hợp Kaggle Version 3 và đánh đổi:** Chi tiết toàn bộ 8 kịch bản `B0..B7`, phân loại lỗi `B6` và đánh đổi khóa ở `B4` được ghi nhận tại [báo cáo Kaggle Version 3](../../kaggle/results/phase2-final-kaggle/README.md) và [so sánh Phase 1 vs Phase 2](PHASE1_VS_PHASE2_COMPARISON.md). Điểm mấu chốt: Phase 2 loại bỏ hoàn toàn lost update giỏ hàng ở `B4` (`2,937 -> 0`), loại bỏ oversell (`13 -> 0`), deadlock `1213` (`13 -> 0`) và lỗi `5xx` (`24 -> 0`) ở `B6`, nhưng trả giá bằng tăng `InnoDB_row_lock_time` ở B4/B6/B7 và giảm RPS ở B1 (`-16.27%`), B2 (`-9.16%`), B4 (`-54.29%`) và B6 (`-26.27%`).
3. **`Idempotency-Key` (`OD-06`, `DEFERRED`):** Không triển khai bảng idempotency cho `POST /api/orders`; retry sau timeout dựa vào `400 EMPTY_CART` khi giỏ đã dọn trống (đã ghi rõ giới hạn trong `openapi.yaml`).

---

## 8. Ma trận truy vết triển khai Pha 2
>>>>>>> origin/TungBeng

| Vấn đề hoặc yêu cầu | Hành vi Phase 1 | Thay đổi Phase 2 | Bằng chứng source code | Bằng chứng kiểm chứng | Trạng thái | Tài liệu liên quan |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Bảo vệ kiến trúc phân tầng & `open-in-view` | Không có test ArchUnit; đã tắt `open-in-view: false` | Thêm 5 quy tắc ArchUnit cho `..service..`; giữ `open-in-view: false` | `application.yml`, `ArchitectureTest` | `ArchitectureTest`: `5/5 PASS` (`HEAD`) | **VERIFIED** (phạm vi `..service..`) | [`architecture-single-restaurant.md`](../architecture-single-restaurant.md) |
| Trừ/hoàn kho nguyên tử (`C01`, `C08`, `C11`) | Đọc-sửa-ghi JVM qua `findById`, dễ oversell và deadlock `1213` | `decrementStockAtomic` / `incrementStockAtomic`, `@Version`, `PersistenceContextSync`, `findFoodForUpdate` | `FoodRepositoryImpl`, `FoodService`, `PersistenceContextSync`, `Food` | `ConcurrencyCorrectnessTests` `C01`, `C08`, `C11`; Kaggle V3 `B6` `275/275` | **VERIFIED** | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md) |
| Khóa neo `users` (`C02`, `C06`, `C09`, `C10`) | Không khóa tuần tự, phát sinh lost update và duplicate `1062` | `UserRepository.lockIdForUpdate` đầu giao dịch trong `CartService`; `@Version` trên `CartItem` | `UserRepository`, `CartService`, `OrderService`, `CartItem` | `C02`, `C06`, `C09`, `C10`; Kaggle V3 `B4` `0` lost updates (`3/3` correctness) | **VERIFIED** | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md) |
| Thứ tự `foodId ASC` & chuyển trạng thái đơn (`C03`, `C04`, `C07`) | Duyệt theo thứ tự giỏ; `save` dễ hoàn kho hai lần | Sắp xếp `foodId ASC`; `OrderRepositoryImpl` update có điều kiện | `OrderService`, `OrderRepositoryImpl`, `OrderDto`, `Order` | `C03`, `C04`, `C07`; Kaggle V3 `B6` `0` deadlock quan sát thấy | **VERIFIED** | [`ADR-001`](adr/ADR-001-concurrency-and-transaction-protocol.md) |
| Quản trị thực đơn `ETag`, `If-Match`, `428`/`409` (`C05`, `C12`, `C13`) | `PUT` bỏ qua version; `ADMIN` không đọc được món `INACTIVE` | `ETag`, `If-Match`/`expectedVersion`, `428`/`409` cho `PUT /api/foods/{id}`, `ADMIN` đọc `INACTIVE` | `FoodController`, `FoodService`, `FoodRequest`, `FoodDto`, `openapi.yaml` | `C05`, `C12`, `C13`; `FoodServiceTest`; `211/211` E2E (`HEAD`) | **VERIFIED** | [`ADR-002`](adr/ADR-002-admin-food-inventory-contract.md) |
| Flyway `V1`/`V2`, guard & `U2` | Chỉ có `schema.sql`, không có `CHECK` số học hay `version` | `V1`, `V2`, `Phase1BaselineValidator`, `ddl-auto: validate`, `U2` | `V1`, `V2`, `Phase1BaselineValidator`, `application.yml`, `U2` | `DatabaseMigrationAndQueryTests` (`7/7 PASS` trên `HEAD`) | **VERIFIED** (rollback Mục B qua JDBC) | [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md) |
| Loại bỏ `N+1` trên `GET /api/orders` (`IMP-09`) | Lazy load `Order.items` sinh `N` câu `SELECT` | Two-Stage Fetching (`findPageIds` + `findAllWithItemsByIds`) | `OrderRepository`, `OrderService` | `DatabaseMigrationAndQueryTests` (`<= 3` SQL, 0 `HHH000104`); Kaggle V3 `B5` (`7.00 -> 3.00` `Com_select`) | **VERIFIED** | [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md) |
| Chỉ mục & `EXPLAIN ANALYZE` `D1`..`D3` (`IMP-10`) | Chưa có 3 composite index | Thêm 3 composite index trong `V2` | `V2__phase2_concurrency_and_constraints.sql` | MySQL 8.4 & Kaggle 8.0 dùng 2 index `orders`; `foods` vẫn chọn `fk_foods_category` trên seed 18 món | **PARTIAL** | [`ADR-003`](adr/ADR-003-flyway-migration-and-read-optimization.md) |
| Bảo mật đăng ký, JSON limit, `GlobalErrors`, Correlation ID | Chưa rate-limit register, chưa giới hạn JSON body, thiếu MDC trace | `LoginIpFilter`, `LoginRateLimiter`, `AuthJsonAdvice` (`413`), `GlobalErrors`, `CorrelationIdFilter`, gỡ `jjwt-*` | `LoginIpFilter`, `LoginRateLimiter`, `AuthJsonAdvice`, `GlobalErrors`, `CorrelationIdFilter`, `pom.xml` | `123/123` Maven; `211/211` E2E (`HEAD`) | **VERIFIED** (chưa quét lại ZAP) | [`security-report.md`](../security-report.md) |
| Quét lại OWASP ZAP `SEC-01`..`SEC-05` | Báo cáo ZAP ngày `25/10/2026` (`e163fbbf`) | Chưa bổ sung CSP Swagger UI hay quét ZAP lại | `SecurityConfiguration.java`, `docs/security-report.md` | Không có artifact quét ZAP mới ở Pha 2 | **NOT_IMPLEMENTED** | [`security-report.md`](../security-report.md) |
| Tinh chỉnh pool runtime (`IMP-14`) & `Idempotency-Key` (`IMP-13`) | Mặc định Spring Boot; không có replay key | Giữ mặc định `application.yml`; trì hoãn `Idempotency-Key` | `application.yml`, `openapi.yaml` | Không có sweep Actuator/JFR; `C09` kiểm chứng `400 EMPTY_CART` | **PARTIAL** / **DEFERRED** | [`ADR-004`](adr/ADR-004-deferred-scope-and-runtime-policy.md) |
