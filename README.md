# ByteMe – Restaurant Ordering System

**Bản nộp Phase 2 · V4 · nhánh `newVi`**

ByteMe cung cấp 18 API đặt món cho một nhà hàng. Phase 2 tập trung vào việc ghi đúng giỏ hàng và tồn kho khi có nhiều người dùng đồng thời, giảm truy vấn lặp và rút ngắn thời gian đọc thực đơn.

[Bảng cải tiến và kết quả](#5-vấn-đề-ở-phase-1--giải-pháp-ở-phase-2--kết-quả) · [Báo cáo đồ án](docs/phase2/ByteMe_Phase1_Phase2_Final_Report.md) · [Kết quả Kaggle V1–V4](kaggle/results/v1-v2-v3-v4-2026-12-14/README.md) · [Đặc tả API](src/main/resources/static/openapi.yaml) · [Hướng dẫn chạy](#9-khởi-chạy-và-kiểm-thử) · [Slide bảo vệ Phase 2](docs/presentation/ByteMe_Phase2_Improvements.pdf)

## 1. Tổng quan

Trong mô hình một nhà hàng đơn lẻ, khách ăn tại chỗ và khách đặt giao hàng cùng sử dụng chung một thực đơn và tồn kho món ăn theo ngày. Khi nhiều người dùng thao tác đồng thời, hệ thống cần ngăn bán vượt tồn kho, mất cập nhật giỏ hàng, hoàn kho trùng lặp và ghi đè dữ liệu quản trị.

Phạm vi hiện tại là dịch vụ backend API độc lập cho một cơ sở nhà hàng, không bao gồm giao diện người dùng. Hệ thống phân quyền chặt theo vai trò trên JWT `RS256` và không áp dụng kế thừa quyền:

- Khách chưa đăng nhập: tra cứu, tìm kiếm thực đơn đang mở bán và đăng ký tài khoản mới.
- `CUSTOMER`: quản lý giỏ hàng cá nhân, đặt đơn, xem và hủy đơn của mình khi còn ở trạng thái `PENDING`.
- `EMPLOYEE`: xem hàng đợi đơn toàn nhà hàng, xác nhận và cập nhật trạng thái xử lý đơn.
- `ADMIN`: tạo, sửa thông tin, điều chỉnh tồn kho và ngừng bán món trên thực đơn.

Hệ thống hỗ trợ hai hình thức đặt món: `DINE_IN` ăn tại bàn kèm số bàn với thanh toán `CASH` hoặc `BANK_TRANSFER`, và `DELIVERY` giao tận nơi kèm thông tin người nhận với thanh toán `COD` hoặc `BANK_TRANSFER`.

## 2. Chức năng và API

Đối chiếu giữa [Project KTPM.md](docs/Project%20KTPM.md), bốn controller và [openapi.yaml](src/main/resources/static/openapi.yaml) xác nhận hệ thống triển khai đúng 18 use case tương ứng 18 endpoint:

| Nhóm chức năng | Actor | Trách nhiệm chính | Số endpoint |
| :--- | :--- | :--- | :---: |
| Authentication | Công khai | Đăng ký tài khoản `CUSTOMER` và đăng nhập cấp Bearer JWT `RS256`. | 2 |
| Food | Công khai, `ADMIN` | Tra cứu, tìm kiếm món `ACTIVE`; `ADMIN` tạo, cập nhật có kiểm soát phiên bản, xem món `INACTIVE` và xóa mềm. | 6 |
| Cart | `CUSTOMER` | Đọc giỏ hàng cá nhân, thêm, cộng dồn, sửa số lượng và xóa dòng món; giỏ không giữ chỗ tồn kho. | 4 |
| Order | `CUSTOMER`, `EMPLOYEE` | Đặt đơn nguyên tử từ giỏ hàng bằng giá server, xem danh sách phân trang, xác nhận, cập nhật trạng thái và hủy hoàn kho. | 6 |

## 3. Công nghệ

| Công nghệ | Phiên bản xác minh | Vai trò trong ByteMe |
| :--- | :--- | :--- |
| Java và Spring Boot | Java 21, Spring Boot 3.5.16 | Nền tảng ứng dụng web, validation, transaction và đóng gói JAR. |
| Spring Security và OAuth2 Resource Server | Theo BOM Spring Boot 3.5.16 | Xác thực stateless bằng JWT `RS256`, băm mật khẩu `BCrypt` và phân quyền theo vai trò. |
| Spring Data JPA và Hibernate | Theo BOM Spring Boot 3.5.16 | Ánh xạ 7 thực thể, khóa `@Version`, khóa bi quan và tắt `open-in-view`. |
| MySQL và Flyway | MySQL 8.4, Flyway theo BOM | Lưu trữ giao dịch InnoDB `REPEATABLE READ` và quản trị migration `V1`, `V2`. |
| Caffeine | Theo BOM Spring Boot | Lưu danh sách DTO thực đơn và kết quả tìm kiếm trong từng JVM. |
| SpringDoc OpenAPI | 2.8.17 | Phục vụ Swagger UI đọc trực tiếp đặc tả viết tay `/openapi.yaml`. |
| Docker, Compose và Maven Wrapper | Compose v2, Maven 3.9.11 | Đóng gói ảnh non-root JRE 21 và khởi chạy kèm MySQL 8.4. |
| Kiểm thử và đo tải | JUnit 5, Testcontainers, ArchUnit 1.4.1, k6 v0.56.0 | Kiểm thử đơn vị, kiến trúc, tích hợp trên MySQL thật và đo tải B0–B7, B4-D, B7-W. |

## 4. Kiến trúc hệ thống

ByteMe áp dụng kiến trúc phân tầng nguyên khối theo mô hình package-by-layer. Chiều phụ thuộc `controller` -> `service` -> `repository` và quy tắc tách tầng `service` khỏi Spring Web, JPA, Hibernate được kiểm tra tự động trong [ArchitectureTest.java](src/test/java/org/example/ArchitectureTest.java).

```mermaid
flowchart LR
    Client["Client / Swagger UI"] --> Corr["CorrelationIdFilter"]
    Corr --> Sec["Spring Security"]
    Sec --> Ctrl["Controller"]
    Ctrl --> Svc["Service"]
    Svc -->|Đọc thực đơn và tìm kiếm| Cache["MenuCache · Caffeine"]
    Cache -->|Khi thiếu dữ liệu| Repo["Repository"]
    Svc -->|Giao dịch và các API khác| Repo
    Svc -.->|Sau khi ghi món hoặc kho thành công| Cache
    Repo --> DB[("MySQL 8.4")]
```

- Bảo mật và truy vết: `CorrelationIdFilter` gắn `X-Correlation-Id`; `SecurityConfiguration` tách hai chuỗi lọc cho `LoginIpFilter` tại `/api/auth/*` và xác thực JWT `RS256` kèm phân quyền cho các API còn lại.
- `controller`: tiếp nhận HTTP/JSON, kiểm tra `@Valid`, xử lý `ETag` cùng `If-Match` và ánh xạ lỗi thống nhất qua `AuthErrors`, `GlobalErrors`.
- `service`: chứa quy tắc nghiệp vụ, ranh giới `@Transactional` và chuyển sang DTO bất biến trước khi đóng giao dịch vì `open-in-view` đã tắt.
- `repository`: đóng gói truy vấn JPQL, cập nhật SQL nguyên tử, khóa dòng bi quan và đồng bộ L1 cache qua `PersistenceContextSync`.

[FoodService](src/main/java/org/example/service/FoodService.java) dùng [MenuCache](src/main/java/org/example/service/MenuCache.java) cho hai API công khai. [CaffeineMenuCache](src/main/java/org/example/platform/cache/CaffeineMenuCache.java) giữ kết quả thực đơn tối đa 30 giây và tìm kiếm tối đa 15 giây. Sau khi giao dịch thay đổi món hoặc tồn kho commit, các lần đọc mới dùng khóa cache mới. Checkout luôn kiểm tra tồn và giá trong MySQL.

Cơ sở dữ liệu gồm 7 bảng nghiệp vụ trong [schema.sql](src/main/resources/db/schema.sql): `users`, `categories`, `foods`, `carts`, `cart_items`, `orders` và `order_items`. Quan hệ `users` và `carts` là 1-1 qua `uq_carts_user`; `order_items` chụp cứng tên và giá món lúc checkout nên tổng đơn luôn tính từ snapshot thay vì lưu cột dư trên `orders`. Bản [V2](src/main/resources/db/migration/V2__phase2_concurrency_and_constraints.sql) bổ sung cột `version`, 5 ràng buộc `CHECK` và 3 chỉ mục tổ hợp. Xem ERD nền tảng Phase 1 tại [database-design.md](docs/database-design.md).

Vòng đời đơn hàng được kiểm soát tại `OrderService.canMove`:

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> CONFIRMED : EMPLOYEE
    PENDING --> CANCELLED : CUSTOMER / EMPLOYEE
    CONFIRMED --> PROCESSING : EMPLOYEE
    CONFIRMED --> CANCELLED : EMPLOYEE
    PROCESSING --> COMPLETED : DINE_IN
    PROCESSING --> SHIPPING : DELIVERY
    PROCESSING --> CANCELLED : EMPLOYEE
    SHIPPING --> COMPLETED : DELIVERY
    COMPLETED --> [*]
    CANCELLED --> [*]
```

## 5. Các vấn đề tồn đọng trong phase 1 và giải pháp của phase 2

Các số liệu B0–B7, B4-D và B7-W dưới đây so sánh **V1 → V4** trong [cùng phiên Kaggle](kaggle/results/v1-v2-v3-v4-2026-12-14/README.md). Các ca C01–C13 và kiểm thử API được kiểm tra riêng ở [môi trường local](docs/phase2/PHASE2_TEST_REPORT.md).

| Vấn đề ở Phase 1 | Giải pháp được giữ ở Phase 2 | Kết quả đạt được và chi phí |
|---|---|---|
| **B4 · Mất cập nhật giỏ.** Có 13.132 lần thêm trả 200 nhưng tổng số lượng chỉ tăng 10.182. | [Khóa dòng người dùng](src/main/java/org/example/repository/UserRepository.java) trước khi ghi giỏ hoặc checkout. Mỗi tài khoản lần lượt xử lý các lần ghi. | Số lượng thiếu giảm **2.950 → 0**. V4 ghi đủ 4.802/4.802. Khi 100 VU chia sẻ ba tài khoản, P95 tăng từ 124,24 lên 740,41 ms. |
| **B6 · Lệch tồn kho.** Tổng tồn cuối và lượng đã bán là 288 suất so với 275 suất ban đầu. | [Trừ kho nguyên tử](src/main/java/org/example/repository/FoodRepositoryImpl.java) khi món còn bán và đủ số lượng. [OrderService](src/main/java/org/example/service/OrderService.java) xử lý món theo ID tăng dần trong cùng giao dịch. | Khớp **275/275 suất** trên cả năm món. Phản hồi 5xx khi đặt đơn giảm **15 → 0**. Số đơn tạo được giảm từ 161 xuống 141. |
| **C07 · Deadlock khi đặt nhiều món.** Hai giỏ có cùng món theo thứ tự ngược nhau từng gặp lỗi 1213 trong 5/5 vòng thử local. | [Khóa món theo ID tăng dần](src/main/java/org/example/service/OrderService.java) khi trừ hoặc hoàn kho. Giữ thứ tự hiển thị trong giỏ. | [C07 trên MySQL 8.4](docs/phase2/PHASE2_TEST_REPORT.md) đạt 5/5 vòng với 0 phản hồi 5xx. Ca này cũng đạt khi kiểm tra V4 trên MySQL 9.4. |
| **B7-W · Hủy đơn và hoàn kho.** V1 còn 78 đơn chưa hủy và 5 món lệch kho sau tải. | [Cập nhật trạng thái có điều kiện](src/main/java/org/example/repository/OrderRepositoryImpl.java) theo phiên bản và trạng thái nguồn. Chỉ giao dịch đổi trạng thái thành công mới hoàn kho. | V4 hoàn tất **3.156** lượt đặt và hủy, còn **0** đơn chưa hủy và **0** món lệch kho. Kiểm thử C03–C04 kiểm tra riêng các thao tác đồng thời. |
| **B5 · Truy vấn N+1.** Đọc một trang 5 đơn cần 7 SELECT. | [Phân trang ID rồi lấy chi tiết theo lô](src/main/java/org/example/repository/OrderRepository.java) bằng JOIN FETCH. | **7 → 3 SELECT/request**. Phân trang đúng. RPS trong bài tải gần như giữ nguyên, từ 470,88 xuống 468,92. |
| **B1 · Đọc lặp thực đơn.** Mỗi lần tải danh sách đều truy vấn MySQL. | [Cache Caffeine](docs/phase2/adr/ADR-005-menu-cache.md) theo danh mục, gộp các lần tải đồng thời cùng khóa. | **1.021,16 → 1.681,27 RPS**. P95 giảm **182,76 → 90,77 ms**. |
| **B2 · Tìm kiếm lặp.** Cùng từ khóa vẫn chạy truy vấn LIKE. | Lưu kết quả theo danh mục và từ khóa đã bỏ khoảng trắng hai đầu. Vô hiệu hóa sau commit. | **1.100,88 → 1.743,75 RPS**. P95 giảm **100,50 → 11,38 ms**. |
| **Quản trị món.** Biểu mẫu cũ có thể ghi đè dữ liệu mới. | [Kiểm tra phiên bản](docs/phase2/adr/ADR-002-admin-food-inventory-contract.md) qua `ETag`, `If-Match` hoặc `expectedVersion` khi PUT. | Thiếu điều kiện trả 428, phiên bản cũ trả 409. Các ca C05, C12 và C13 đạt trên V4. |
| **Nâng cấp CSDL.** Schema ban đầu thiếu ràng buộc số học và quy trình nâng cấp có kiểm tra. | [Flyway](docs/phase2/adr/ADR-003-flyway-migration-and-read-optimization.md) kiểm tra schema, bổ sung 5 CHECK và 3 chỉ mục tổ hợp. | 7/7 kiểm thử migration và truy vấn đạt, gồm nâng cấp và rollback thủ công. |
| **Bảo vệ API.** Đăng ký thiếu hạn mức riêng, yêu cầu xác thực có thể quá lớn và khó truy vết lỗi. | [Giới hạn đăng ký theo IP](src/main/java/org/example/platform/security/LoginRateLimiter.java), giới hạn body Auth 16.384 byte và gắn `X-Correlation-Id`. | Kiểm thử ghi nhận phản hồi 429 khi vượt hạn mức và 413 khi body quá lớn. [Kiểm thử xác thực](src/test/java/org/example/AuthIntegrationTest.java). |

## 6. Cách đánh giá trên Kaggle

| Phiên bản | Vai trò trong phép so sánh |
|---|---|
| V1 | Mốc Phase 1 để đánh giá toàn bộ cải tiến. |
| V2 | Phase 2 sau khi cải tiến                 |
| V3 | Thử nghiệm bổ sung: Cache kết hợp thay đổi cách ghi và đọc giỏ hàng. |
| **V4** | **Bản nộp** giữ Cache và khôi phục `CartService`, `CartRepository` của V2. |

[Phương pháp đo](docs/phase2/benchmark-methodology.md) · [Manifest và SHA-256](kaggle/results/v1-v2-v3-v4-2026-12-14/kaggle_environment_manifest.json) · [Hướng dẫn Kaggle](kaggle/script/README.md)

## 7. Kết quả và quyết định chọn V4

**V2 → V4.** Thông lượng thực đơn tăng 86,9%, tìm kiếm tăng 62,9%. Số SELECT trên toàn bài B1 giảm từ 71.998 xuống 4 và B2 từ 64.247 xuống 33. Tỷ lệ cache hit trên toàn phiên V4 lần lượt là 97,50% và 94,07%.

**V3 → V4.** Khi mỗi người dùng ảo có tài khoản riêng (B4-D), số lượt chờ khóa dòng giảm từ 29.717 xuống 0 và P95 từ 468,97 xuống 146,80 ms. B7-W ghi nhận hai dòng log báo deadlock ở V3 và không có dòng nào ở V4. Nhóm [rút thay đổi giỏ hàng của V3](docs/phase2/adr/ADR-006-cart-transaction.md).

![Thông lượng và P95 theo từng kịch bản trên bốn phiên bản](kaggle/results/v1-v2-v3-v4-2026-12-14/kaggle_rps_p95_comparison.png)

[Đối chiếu 10 bài đo](docs/phase2/PHASE1_VS_PHASE2_COMPARISON.md) · [CSV 40 dòng](kaggle/results/v1-v2-v3-v4-2026-12-14/kaggle_comparison.csv) · [Đối soát đơn và kho](kaggle/results/v1-v2-v3-v4-2026-12-14/kaggle_benchmark_summary.json)

## 8. Đánh đổi và giới hạn

V4 đạt **6/9 bài có ngưỡng**. B6 đánh giá riêng bằng số đơn, mã HTTP và bảo toàn kho.

| Bài chưa đạt | Kết quả V4 | Cách đọc |
|---|---|---|
| B0 · Tải lịch sử | P95 11.156,70 ms, ngưỡng 500 ms | Tối đa 500 VU, mỗi vòng có một lần đăng nhập. Cả bốn bản vượt ngưỡng. |
| B4 · Giỏ dùng chung | P95 740,41 ms, ngưỡng 300 ms | Ghi đúng số lượng, đổi lại các thao tác cùng tài khoản phải chờ nhau. |
| B7 · Tải hỗn hợp | P99 2.603,80 ms, ngưỡng 2.500 ms | So với V2, RPS tăng 8,8% và P50 giảm một nửa nhưng P99 tăng 13,7%. |

<details>
<summary>Số liệu lịch sử · kiểm thử Docker trước V4 và đối chứng V1–V2 ngày 09/12/2026</summary>

Chiến lược kiểm thử kết hợp kiểm thử đơn vị, lát cắt `@WebMvcTest`, ArchUnit, kiểm thử tích hợp và đồng thời trên MySQL 8.4 qua Testcontainers cùng kiểm thử đầu cuối trên Docker Compose. Theo [PHASE2_TEST_REPORT.md](docs/phase2/PHASE2_TEST_REPORT.md), bản mã nguồn sau đợt hoàn thiện ghi nhận 123/123 Maven tests đạt trên 14 lớp kiểm thử, gồm 13 ca đồng thời `C01` đến `C13` trong [ConcurrencyCorrectnessTests.java](src/test/java/org/example/concurrency/ConcurrencyCorrectnessTests.java), 5 quy tắc ArchUnit và 211/211 kiểm tra đầu cuối qua `scripts/test-endpoints.py`.

Ngày 09/12/2026, hai pha chạy tuần tự trên cùng máy Kaggle. Cả hai dùng HikariCP tối đa 50 kết nối khi đo tải. [Manifest](kaggle/results/phase2-final-kaggle/kaggle_environment_manifest.json) ghi SHA-256 của từng JAR.

| Kịch bản | Phase 1 | Phase 2 | Nhận xét |
|---|---|---|---|
| B4 · Giỏ hàng | 479.64 RPS, P95 102.84 ms, 1 request lỗi | 188.47 RPS, P95 623.75 ms, 0 lỗi | Tối đa 100 VU dùng chung 3 tài khoản. P95 vượt ngưỡng 300 ms. |
| B5 · Danh sách đơn | 7 SELECT/request, 487.34 RPS, P95 118.22 ms | 3 SELECT/request, 515.56 RPS, P95 101.16 ms | RPS tăng 5.8%, P95 giảm 14.4%. |
| B6 · Đặt đơn đồng thời | 186 đơn, 22 phản hồi 5xx, tồn cuối cộng đã bán là 286/275 | 156 đơn, 0 phản hồi 5xx, đối soát đúng 275/275 | Tổng thời gian chờ khóa dòng tăng từ 7,961 lên 103,378 ms. |
| B7 · Tải hỗn hợp | 382.03 RPS, P95 486.48 ms | 369.60 RPS, P95 715.81 ms | P99 giảm từ 2,607.03 xuống 2,312.39 ms, đạt ngưỡng 2,500 ms. |

Phase 2 đạt ngưỡng k6 ở B2, B3, B5 và B7. B0, B1 và B4 vượt ngưỡng độ trễ. B6 không đặt ngưỡng k6. Trong B6, Phase 2 trả 1,841 phản hồi 409 và 15 phản hồi 400 khi đặt đơn. Script chỉ đếm theo HTTP status.

![Đối soát B5 và B6 trên Kaggle](kaggle/results/phase2-final-kaggle/kaggle_b5_b6_correctness.png)

Xem đầy đủ 8 kịch bản `B0` đến `B7` cùng biểu đồ còn lại tại [báo cáo Kaggle](kaggle/results/phase2-final-kaggle/README.md) và [PHASE1_VS_PHASE2_COMPARISON.md](docs/phase2/PHASE1_VS_PHASE2_COMPARISON.md).

</details>

## 9. Khởi chạy và kiểm thử

Yêu cầu môi trường: Docker cùng Docker Compose v2, Python 3.10 trở lên để sinh khóa RSA cục bộ, và JDK 21 nếu chạy bộ test Maven trực tiếp trên máy.

Chuẩn bị cặp khóa RSA trong `.local/` và tệp `.env` từ `.env.example`, có thể đổi `SERVER_PORT` mặc định `8080` và `DB_PORT` mặc định `3306` nếu cổng bận:

```bash
# Linux / macOS (Bash)
python3 -m venv .venv
.venv/bin/pip install cryptography==50.0.2
.venv/bin/python scripts/generate-keys.py
.venv/bin/python scripts/prepare-docker-keys.py
cp -n .env.example .env
```

```powershell
# Windows (PowerShell)
python -m venv .venv
.\.venv\Scripts\pip install cryptography==50.0.2
.\.venv\Scripts\python scripts/generate-keys.py
.\.venv\Scripts\python scripts/prepare-docker-keys.py
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Khởi chạy bằng `docker compose up --build -d`. Chờ `http://localhost:8080/actuator/health` trả về `UP` để Flyway hoàn tất, rồi nạp dữ liệu mẫu **một lần** nếu CSDL chưa có dữ liệu.

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" "$MYSQL_DATABASE" < /opt/byteme/seed.sql'
```

Truy cập khi backend đã sẵn sàng:

- Kiểm tra sức khỏe: `http://localhost:8080/actuator/health`
- Swagger UI: `http://localhost:8080/swagger-ui/index.html`
- Đặc tả OpenAPI 3.0.3: `http://localhost:8080/openapi.yaml`

Để thử API bảo vệ trên Swagger UI, đăng nhập bằng `POST /api/auth/token` với tài khoản mẫu trong [seed.sql](src/main/resources/db/seed.sql) như `an.customer@byteme.example`, `huong.employee@byteme.example` hoặc `admin@byteme.example`, lấy `accessToken` rồi nhấn Authorize.

Chạy kiểm thử tự động:

```bash
# Maven tests (cần Docker cho Testcontainers; PowerShell đặt $env:MAVEN_BASEDIR = "." và dùng .\mvnw.cmd)
./mvnw -B test

# Kiểm thử đầu cuối 211 checks khi Docker Compose đang chạy trên dữ liệu seed
python -X utf8 scripts/test-endpoints.py
```

Dùng `docker compose down` sau khi kiểm thử để dừng hệ thống và giữ lại volume.

## 10. Tài liệu và phạm vi hệ thống

- V4 có cache thực đơn, 18 endpoint cho một nhà hàng, kiểm soát đồng thời trên MySQL 8.4, hợp đồng `ETag` cùng `If-Match` cho thực đơn, Flyway `V1` đến `V2` kèm rollback `U2`, truy vấn hai giai đoạn và ánh xạ lỗi kèm `X-Correlation-Id`.
- Chưa triển khai: `Idempotency-Key` cho `POST /api/orders` đang hoãn theo [ADR-004](docs/phase2/adr/ADR-004-deferred-scope-and-runtime-policy.md), đa chi nhánh, cổng thanh toán trực tuyến, phí giao hàng, thuế, mã giảm giá, refresh token hoặc thu hồi JWT.
- Hạn chế kỹ thuật hiện tại: khóa neo `users` gây giảm thông lượng dưới tải hotspot `B4`; `LoginRateLimiter` lưu trên RAM một tiến trình và bỏ qua `X-Forwarded-For`; trang HTML của Swagger UI chưa có `Content-Security-Policy` theo [security-report.md](docs/security-report.md) quét ở commit `e163fbbf`.
- Hướng phát triển tiếp theo gồm idempotency cho checkout, đồng bộ cache và giới hạn truy cập khi có nhiều bản sao, và bảo vệ Swagger UI trên môi trường công khai.

Tài liệu chuyên sâu trong repository:

- Kiến trúc và cơ sở dữ liệu nền tảng Phase 1: [architecture-single-restaurant.md](docs/architecture-single-restaurant.md), [database-design.md](docs/database-design.md), [Project KTPM.md](docs/Project%20KTPM.md).
- [Báo cáo tổng hợp Phase 1 và Phase 2](docs/phase2/ByteMe_Phase1_Phase2_Final_Report.md) · [Báo cáo phát hành V4](docs/phase2/FINAL_RELEASE_REPORT.md).
- Hợp đồng API: [openapi.yaml](src/main/resources/static/openapi.yaml).
- Tài liệu kỹ thuật Phase 2 và các ADR: [docs/phase2/README.md](docs/phase2/README.md), [ADR-001](docs/phase2/adr/ADR-001-concurrency-and-transaction-protocol.md), [ADR-002](docs/phase2/adr/ADR-002-admin-food-inventory-contract.md), [ADR-003](docs/phase2/adr/ADR-003-flyway-migration-and-read-optimization.md), [ADR-004](docs/phase2/adr/ADR-004-deferred-scope-and-runtime-policy.md), [ADR-005](docs/phase2/adr/ADR-005-menu-cache.md), [ADR-006](docs/phase2/adr/ADR-006-cart-transaction.md).
- Kiểm thử, bảo mật và benchmark: [PHASE2_TEST_REPORT.md](docs/phase2/PHASE2_TEST_REPORT.md), [security-report.md](docs/security-report.md), [PHASE1_VS_PHASE2_COMPARISON.md](docs/phase2/PHASE1_VS_PHASE2_COMPARISON.md), [báo cáo Kaggle V1–V4](kaggle/results/v1-v2-v3-v4-2026-12-14/README.md).
