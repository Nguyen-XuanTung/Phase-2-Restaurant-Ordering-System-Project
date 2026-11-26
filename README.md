# ByteMe Backend

Backend REST API đặt món cho nhà hàng phục vụ một cơ sở, hỗ trợ ăn tại chỗ (`DINE_IN`) và giao hàng tận nơi (`DELIVERY`). Phiên bản pha 2 bổ sung kiểm soát đồng thời ở tầng giao dịch và cơ sở dữ liệu, quản trị schema bằng Flyway, hợp đồng `ETag` / `If-Match` cho tồn kho, loại bỏ truy vấn `N+1` trên danh sách đơn hàng và gắn `X-Correlation-Id` cho truy vết lỗi.

Tài liệu OpenAPI 3.0 được phục vụ tại `http://localhost:8080/openapi.yaml` và giao diện Swagger UI tại `http://localhost:8080/swagger-ui/index.html`.

## Tổng quan

Hệ thống cung cấp 18 endpoint phục vụ ba vai trò tách biệt:
- `CUSTOMER`: đăng ký, đăng nhập, xem hoặc tìm thực đơn, quản lý giỏ hàng cá nhân, đặt đơn từ giỏ hàng hiện tại, xem đơn và hủy đơn khi còn ở trạng thái `PENDING`.
- `EMPLOYEE`: xem danh sách đơn hàng cần xử lý, xác nhận đơn và cập nhật tiến độ (`PROCESSING`, `SHIPPING`, `COMPLETED`, `CANCELLED`).
- `ADMIN`: thêm mới, cập nhật thông tin, điều chỉnh tồn kho (có kiểm soát phiên bản) và ngừng kinh doanh món ăn.

Khi tạo đơn hàng, backend tự lấy danh sách món và đơn giá từ giỏ hàng, lưu snapshot tên và giá tại thời điểm mua, trừ tồn kho và dọn giỏ trong cùng một transaction. Khi đơn bị hủy (khách hủy ở `PENDING` hoặc nhân viên hủy ở `PENDING`, `CONFIRMED`, `PROCESSING`), tồn kho được hoàn lại đúng một lần.

## Công nghệ sử dụng

- Java 21, Spring Boot 3.5.16
- Spring Web, Spring Security (JWT RS256, BCrypt cost 10), Spring Data JPA / Hibernate 6 (`open-in-view: false`)
- MySQL 8.4 (InnoDB `REPEATABLE READ`), Flyway Core + Flyway MySQL
- SpringDoc OpenAPI 2.8.17
- JUnit 5, Mockito, Testcontainers (MySQL 8.4), ArchUnit 1.4.1, k6

## Kiến trúc tổng quan

Hệ thống tổ chức theo kiến trúc phân tầng kỹ thuật (`controller` -> `service` -> `repository` -> `entity`), giữ xác thực stateless bằng JWT RS256, tách ranh giới giao dịch tại tầng `service` và tắt OSIV (`spring.jpa.open-in-view: false`). Quy tắc phụ thuộc được kiểm chứng tự động bằng ArchUnit sao cho tầng `service` không phụ thuộc trực tiếp vào Web MVC, Hibernate hay `JpaRepository.flush`.

## Cài đặt và chạy thử

### 1. Sinh cặp khóa RSA cho JWT

Yêu cầu Python 3 với thư viện `cryptography==50.0.2`:

```sh
python3 -m venv .venv

# Linux / macOS:
.venv/bin/pip install cryptography==50.0.2
.venv/bin/python scripts/generate-keys.py

# Windows (PowerShell):
.\.venv\Scripts\pip install cryptography==50.0.2
.\.venv\Scripts\python scripts/generate-keys.py
```

### 2. Khởi chạy bằng Docker Compose

```sh
# Chuẩn bị khóa cho container backend
python scripts/prepare-docker-keys.py

# Khởi chạy MySQL 8.4 và Backend (Flyway tự động baseline V1 và nâng cấp V2)
docker compose up --build -d

# Nạp dữ liệu mẫu (chạy một lần sau khi container sẵn sàng)
docker compose exec mysql sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" < /opt/byteme/seed.sql'
```

*(Có thể truyền biến môi trường `SERVER_PORT` và `DB_PORT` nếu cổng mặc định `8080` / `3306` đang được dùng.)*

### 3. Hoặc chạy trực tiếp trên máy host

Khởi chạy container MySQL:

```sh
docker compose up mysql -d
```

Sau đó chạy ứng dụng Spring Boot:

```sh
# Linux / macOS:
DB_URL=jdbc:mysql://localhost:3306/starter DB_USERNAME=starter DB_PASSWORD=local-development-only ./mvnw spring-boot:run
```

```powershell
# Windows (PowerShell):
$env:DB_URL="jdbc:mysql://localhost:3306/starter"; $env:DB_USERNAME="starter"; $env:DB_PASSWORD="local-development-only"; .\mvnw.cmd spring-boot:run
```

### 4. Khởi tạo CSDL và Flyway migration

Khi chạy với Docker Compose, MySQL khởi tạo lược đồ nền từ `src/main/resources/db/schema.sql`. Khi ứng dụng Spring Boot khởi động với `spring.jpa.hibernate.ddl-auto: validate`, `Phase1BaselineValidator` kiểm tra 7 bảng nền, các cột bắt buộc và tính hợp lệ dữ liệu trước khi Flyway đánh dấu `V1__init_baseline_schema.sql` (`BASELINE`) và chạy `V2__phase2_concurrency_and_constraints.sql` (thêm 3 cột `version`, 5 ràng buộc `CHECK` và 3 composite index). Với cơ sở dữ liệu trống, Flyway thực thi tuần tự `V1` rồi `V2`; dữ liệu mẫu `seed.sql` được tách riêng khỏi thư mục migration.

### 5. Tài khoản mẫu sau khi nạp `seed.sql`

Mật khẩu chung cho các tài khoản mẫu trong `seed.sql` là `ByteMeDemo!2026`:
- `ADMIN`: `admin@byteme.example`
- `EMPLOYEE`: `huong.employee@byteme.example`, `nam.employee@byteme.example`
- `CUSTOMER`: `an.customer@byteme.example`, `binh.customer@byteme.example`, `chi.customer@byteme.example`

Để lấy nhanh token mẫu phục vụ thử API cục bộ:

```sh
bash scripts/issue-local-tokens.sh
```

## Cải tiến chính ở pha 2

Các thay đổi thiết kế chi tiết được ghi trong bộ ADR ([ADR-001](docs/phase2/adr/ADR-001-concurrency-and-transaction-protocol.md) đến [ADR-004](docs/phase2/adr/ADR-004-deferred-scope-and-runtime-policy.md)):

1. **Kiểm soát đồng thời giỏ hàng, checkout và hoàn kho (`ADR-001`):**
   - Khóa dòng `users` bằng `SELECT ... FOR UPDATE` (`UserRepository.lockIdForUpdate`) làm truy vấn đầu tiên trong các transaction ghi giỏ hàng và checkout, ngăn lost update giỏ hàng, lỗi trùng `uq_carts_user` và double checkout cùng tài khoản dưới mức cô lập `REPEATABLE READ`.
   - Trừ và hoàn tồn kho dùng câu lệnh UPDATE điều kiện nguyên tử kết hợp `@Version` (`FoodRepositoryImpl.decrementStockAtomic` / `incrementStockAtomic`) kèm đồng bộ L1 cache chọn lọc qua `PersistenceContextSync.refreshIfManaged`, tránh xóa toàn bộ `EntityManager`. Khi trừ kho thất bại (`updated == 0`), `FoodService.reserveStock()` khóa đọc qua `findByIdForUpdate` để phân biệt đúng `409 FOOD_UNAVAILABLE` và `409 INSUFFICIENT_STOCK`.
   - Sắp xếp món ăn theo `foodId ASC` khi khóa và cập nhật tồn kho để tránh deadlock AB-BA nhưng vẫn giữ thứ tự hiển thị của giỏ hàng trong `OrderDto.items`.
   - Chuyển trạng thái đơn hàng dùng UPDATE nguyên tử kiểm tra cả `status` và `version` (`OrderRepositoryImpl`), chỉ cho phép hoàn kho khi `affectedRows == 1`.
   - Ánh xạ các lỗi khóa/lạc quan và `TransactionSystemException` có nguyên nhân deadlock `1213` hoặc lock-wait timeout `1205` sang HTTP `409` với thông điệp trung lập, không lộ SQL thô hay PII.

2. **Hợp đồng `ETag` và `If-Match` cho cập nhật món ăn (`ADR-002`):**
   - Bổ sung trường `version` trên `Food` và `FoodDto`; trả header `ETag` trên `GET /api/foods/{id}`, `POST /api/foods`, `PUT /api/foods/{id}` và `DELETE /api/foods/{id}`.
   - `GET /api/foods/{id}` cho phép `ADMIN` có Bearer JWT hợp lệ đọc cả món `INACTIVE` cùng `version` và `ETag` hiện tại để nhập kho và mở bán lại, trong khi người dùng ẩn danh, `CUSTOMER` và `EMPLOYEE` vẫn nhận `404 FOOD_NOT_FOUND`.
   - Mọi request `PUT /api/foods/{id}` bắt buộc gửi `If-Match` hoặc `expectedVersion` (kể cả khi sửa metadata và bỏ qua `stockQuantity`); thiếu trả `428 VERSION_PRECONDITION_REQUIRED`, lệch phiên bản trả `409 CONCURRENCY_CONFLICT`. Bỏ qua `stockQuantity` vẫn giữ nguyên tồn kho hiện tại; `DELETE /api/foods/{id}` hỗ trợ `If-Match` tùy chọn.

3. **Bảo mật đăng ký tài khoản và chuẩn hóa xử lý lỗi:**
   - `LoginIpFilter` và `LoginRateLimiter` giới hạn tần suất `POST /api/auth/register` theo IP nguồn thực tế (`auth.register.ip-limit`, mặc định 30 request trong 900 giây, trả `429 REGISTER_RATE_LIMITED` kèm `Retry-After`), dùng bảng đếm tách biệt theo từng nhóm và dọn mục hết hạn trước khi thay thế mục cũ nhất để không khóa nhầm toàn bộ người dùng hay ảnh hưởng luồng đăng nhập.
   - `AuthJsonAdvice` giới hạn kích thước nội dung request Auth/Register theo luồng đọc ở mức mặc định 16384 byte (`auth.max-body-bytes`), từ chối sớm bằng `413 PAYLOAD_TOO_LARGE` trước khi nạp toàn bộ dữ liệu lớn vào bộ nhớ, giữ nguyên kiểm tra JSON chặt chẽ.
   - `GlobalErrors` và `MySqlAccountRepository` phân biệt lỗi dữ liệu đầu vào vượt độ dài/phạm vi (`1406`, `1264`, `1690`, SQLState `22xxx` trả `400 VALIDATION_ERROR`), lỗi ràng buộc dữ liệu (`1062`, `1451`, `1452`, `CHECK` `3819` kể cả qua `JpaSystemException` trả `409 CONFLICT`), tranh chấp khóa (`1213`, `1205` trả `409 CONCURRENT_UPDATE`), và lỗi nội bộ (`500 INTERNAL_ERROR`) mà không làm rò rỉ SQL thô hay thông tin nhạy cảm.

4. **Flyway migration và tối ưu truy vấn (`ADR-003`):**
   - Kích hoạt Flyway (`baseline-on-migrate: true`, `baseline-version: 1`) kết hợp `spring.jpa.hibernate.ddl-auto: validate` và `Phase1BaselineValidator` để chặn baseline nhầm DB lạ hoặc dữ liệu không hợp lệ trước khi chạy `V1` và `V2` (`version`, 5 ràng buộc `CHECK`, 3 composite index). `seed.sql` được tách riêng khỏi thư mục migration; kịch bản rollback thủ công `docs/phase2/migrations/U2__phase2_rollback_manual.sql` khôi phục chỉ mục `fk_orders_user` trước khi xóa `idx_orders_user_status_created` để tránh `ERROR 1553` trên MySQL 8.4 và giữ nguyên ràng buộc khóa ngoại.
   - `OrderRepository.findPage` tách 2 bước (`findPageIds` có phân trang trên khóa chính rồi `findAllWithItemsByIds` với `LEFT JOIN FETCH`), giữ cố định số câu truy vấn đọc trang đơn hàng ở mức <= 3 câu SQL và loại bỏ cảnh báo `HHH000104`.

5. **Truy vết request và giới hạn phạm vi (`ADR-004`):**
   - `CorrelationIdFilter` đọc hoặc sinh `X-Correlation-Id`, ghi vào SLF4J MDC và header phản hồi.
   - Cơ chế `Idempotency-Key` (`IMP-13`) tiếp tục giữ ở trạng thái `DEFERRED`. Cấu hình runtime trong `application.yml` giữ nguyên mặc định của Spring Boot (HikariCP `maximum-pool-size = 10`, Tomcat max threads `200`, BCrypt cost `10`); riêng các đợt chạy benchmark đối chứng trên Kaggle tăng `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50` qua biến môi trường.

## Danh sách API

| UC | Method | Endpoint | Vai trò | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| UC01 | POST | `/api/auth/register` | Public | Đăng ký tài khoản khách hàng |
| UC02 | POST | `/api/auth/token` | Public | Đăng nhập lấy accessToken JWT |
| UC03 | GET | `/api/foods?categoryId=` | Public | Xem danh sách món đang bán |
| UC04 | GET | `/api/foods/{id}` | Public / ADMIN | Xem chi tiết món (`ADMIN` đọc được cả món `INACTIVE`, kèm `ETag`) |
| UC05 | GET | `/api/foods/search?q=&categoryId=` | Public | Tìm kiếm món theo từ khóa và danh mục |
| UC06 | POST | `/api/foods` | ADMIN | Tạo món ăn mới (trả `ETag`) |
| UC07 | PUT | `/api/foods/{id}` | ADMIN | Cập nhật món (bắt buộc `If-Match` hoặc `expectedVersion`) |
| UC08 | DELETE | `/api/foods/{id}` | ADMIN | Ngừng kinh doanh món (soft delete, trả `ETag`, hỗ trợ `If-Match`) |
| UC09 | GET | `/api/cart` | CUSTOMER | Xem giỏ hàng hiện tại |
| UC10 | POST | `/api/cart/items` | CUSTOMER | Thêm món vào giỏ hàng |
| UC11 | PUT | `/api/cart/items/{cartItemId}` | CUSTOMER | Cập nhật số lượng món trong giỏ |
| UC12 | DELETE | `/api/cart/items/{cartItemId}` | CUSTOMER | Xóa món khỏi giỏ |
| UC13 | POST | `/api/orders` | CUSTOMER | Tạo đơn hàng từ giỏ |
| UC14 | GET | `/api/orders/{orderId}` | CUSTOMER / EMPLOYEE | Xem chi tiết đơn hàng |
| UC15 | DELETE | `/api/orders/{orderId}` | CUSTOMER | Hủy đơn ở trạng thái `PENDING` |
| UC16 | POST | `/api/orders/{orderId}/confirm` | EMPLOYEE | Xác nhận đơn hàng |
| UC17 | PUT | `/api/orders/{orderId}/status` | EMPLOYEE | Cập nhật trạng thái đơn (`PROCESSING`, `SHIPPING`, `COMPLETED`, `CANCELLED`) |
| UC18 | GET | `/api/orders?status=&orderType=&page=&size=` | EMPLOYEE / CUSTOMER | Tra cứu danh sách đơn phân trang |

## Kiểm thử và đo tải

Chạy các bài unit test, WebMvc test và ArchUnit không cần Docker:

```sh
# Linux / macOS:
./mvnw test -Dtest="!*IntegrationTest,!DatabaseDesignTests,!DatabaseMigrationAndQueryTests,!ConcurrencyCorrectnessTests"
```

```powershell
# Windows (PowerShell):
.\mvnw.cmd test "-Dtest=!*IntegrationTest,!DatabaseDesignTests,!DatabaseMigrationAndQueryTests,!ConcurrencyCorrectnessTests"
```

Chạy toàn bộ 123 bài test trên 14 lớp kiểm thử (yêu cầu Docker cho Testcontainers MySQL 8.4):

```sh
# Linux / macOS:
./mvnw test

# Windows (PowerShell):
.\mvnw.cmd test
```

Chạy kiểm thử API end-to-end trên stack Docker Compose đang chạy và kiểm tra script reset CSDL:

```sh
python -X utf8 scripts/test-endpoints.py
python -X utf8 scripts/test_reset_database.py
```

Tóm tắt kết quả xác minh:
- **Maven Test Suite (`.\mvnw.cmd -B test`):** 123/123 đạt (0 fail, 0 error, 0 skip), gồm kiểm thử kiến trúc `ArchitectureTest` (5/5), kiểm thử đồng thời `ConcurrencyCorrectnessTests` C01–C13 trên MySQL 8.4 (13/13), `DatabaseMigrationAndQueryTests` (7/7, gồm rollback `U2` và re-migrate `V2`), `OrderIntegrationTest` (14/14), `DatabaseDesignTests` (10/10), `AuthIntegrationTest` (10/10) và các unit/WebMvc test.
- **Docker Compose End-to-End (`scripts/test-endpoints.py`):** 211/211 đạt trên stack cô lập cổng `18081` / `13306` (`cleanup=True`, `fatal=None`), đã xác minh đầy đủ `ADMIN` đọc/mở bán lại món `INACTIVE`, `DELETE` trả `ETag`, `PUT` metadata yêu cầu precondition và toàn bộ luồng Auth/Food/Cart/Order.
- **Database Reset Harness (`scripts/test_reset_database.py`):** 7/7 đạt ở mốc kiểm tra baseline.
- **Đo tải đối chứng Pha 1 vs Pha 2 (thuộc artifact trước đợt sửa cuối tại commit `155f971`, không chạy lại Kaggle sau đợt sửa có mục tiêu):**
  - Bộ số liệu cục bộ (Windows + MySQL 8.4 container): chi tiết tại [docs/phase2/PHASE1_VS_PHASE2_COMPARISON.md](docs/phase2/PHASE1_VS_PHASE2_COMPARISON.md) và [docs/phase2/benchmarks-local/all_results.json](docs/phase2/benchmarks-local/all_results.json).
  - Bộ số liệu Kaggle Cloud CPU (4 vCPU AMD EPYC 7B12, Ubuntu 24.04.5, MySQL 8.0.46): chi tiết tại [kaggle/results/phase2-final-kaggle/README.md](kaggle/results/phase2-final-kaggle/README.md). Trên Kaggle, `B5` cải thiện hiệu quả truy vấn (`7.0` xuống `3.0` SELECT/request, RPS tăng từ `626.73` lên `657.11`, `P95` giảm từ `67.65ms` xuống `54.58ms`), `B6` cải thiện tính đúng đắn (`0` HTTP `5xx` so với `7` lỗi `5xx` ở pha 1 xuất phát từ xung đột khóa lạc quan Hibernate chưa được ánh xạ trước pha 2, bảo toàn 100% tồn kho 5 món thử nghiệm), và `B4` không phát sinh lỗi `Duplicate entry` (0 lỗi so với 3 ở pha 1) nhưng suy giảm hiệu năng do tranh chấp khóa dòng `users` khi 100 VU ghi đồng thời trên 3 tài khoản (RPS giảm từ `625.71` xuống `274.23`, `P95` lên `397.10ms`, vượt ngưỡng `300ms`). Trạng thái `COMPLETE` của notebook Kaggle xác nhận toàn bộ phép đo ở thời điểm `155f971` đã hoàn tất, không đồng nghĩa mọi ngưỡng k6 đều đạt.

## Cấu trúc thư mục

```text
.
├── docs/
│   ├── architecture-single-restaurant.md
│   ├── database-design.md
│   ├── Project KTPM.md
│   ├── security-report.md
│   └── phase2/                  # Đặc tả, ADR, báo cáo kiểm thử, so sánh và phát hành Pha 2
├── kaggle/
│   ├── results/
│   │   ├── phase1-baseline/     # Baseline lịch sử Pha 1
│   │   └── phase2-final-kaggle/ # Kết quả đối chứng Pha 1 vs Pha 2 trên Kaggle CPU
│   └── script/                  # Notebook và 8 kịch bản k6 (B0–B7)
├── scripts/                     # Sinh khóa RSA, chạy API E2E, reset DB, chạy benchmark cục bộ
├── src/main/java/org/example/
│   ├── common/                  # BusinessException, GlobalErrors, CurrentUser
│   ├── config/                  # SecurityConfiguration
│   ├── controller/              # REST controllers (Auth, Food, Cart, Order)
│   ├── dto/                     # Request / Response DTOs
│   ├── entity/                  # JPA entities (Food, Order, CartItem có @Version) và enums
│   ├── platform/                # Bảo mật JWT RS256, BCrypt, rate limit, Flyway validator, CorrelationIdFilter
│   ├── repository/              # Spring Data JPA, FoodRepositoryImpl, OrderRepositoryImpl, PersistenceContextSync
│   ├── service/                 # Xử lý nghiệp vụ & transaction
│   └── shared/api/              # AuthenticatedUser, Role
└── src/main/resources/
    ├── application.yml
    ├── static/openapi.yaml
    └── db/                      # schema.sql, seed.sql, migration/{V1,V2}
```

## Tài liệu chi tiết

- [Danh mục tài liệu Pha 2](docs/phase2/README.md)
- [Báo cáo tổng hợp đồ án Pha 1 + Pha 2](docs/phase2/ByteMe_Phase1_Phase2_Final_Report.md)
- [Báo cáo triển khai kỹ thuật Pha 2](docs/phase2/PHASE2_IMPLEMENTATION_REPORT.md)
- [Báo cáo kiểm thử Pha 2](docs/phase2/PHASE2_TEST_REPORT.md)
- [So sánh thực nghiệm Pha 1 vs Pha 2 (Local & Kaggle)](docs/phase2/PHASE1_VS_PHASE2_COMPARISON.md)
- [Báo cáo hoàn thiện phát hành cuối](docs/phase2/FINAL_RELEASE_REPORT.md)
- [Checklist nghiệm thu phát hành](docs/phase2/FINAL_RELEASE_CHECKLIST.md)
- [Đặc tả kiến trúc Pha 1](docs/architecture-single-restaurant.md)
- [Thiết kế CSDL Pha 1](docs/database-design.md)
- [Đặc tả 18 Use Cases](<docs/Project KTPM.md>)
- [Báo cáo bảo mật OWASP ZAP & BOLA](docs/security-report.md)
