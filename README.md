# ByteMe: Hệ thống đặt món trực tuyến cho một nhà hàng

ByteMe là dịch vụ backend RESTful API phục vụ quy trình đặt món, quản lý giỏ hàng, xử lý đơn hàng và quản trị thực đơn cho một cơ sở nhà hàng duy nhất. Hệ thống hỗ trợ hai hình thức phục vụ gồm ăn tại bàn (`DINE_IN`) và giao hàng tận nơi (`DELIVERY`), phân quyền tách biệt theo ba vai trò `CUSTOMER`, `EMPLOYEE` và `ADMIN` thông qua JWT `RS256`.

Ở giai đoạn 2 (Phase 2), dự án giữ nguyên kiến trúc phân tầng và hợp đồng 18 endpoint từ giai đoạn 1, tập trung giải quyết bài toán toàn vẹn dữ liệu dưới tải đồng thời, chuẩn hóa quản trị lược đồ cơ sở dữ liệu bằng Flyway, loại bỏ truy vấn `N+1` trên danh sách đơn hàng, bổ sung hợp đồng kiểm soát phiên bản `ETag` / `If-Match` cho thực đơn, gia cố an toàn cho luồng xác thực và chuẩn hóa phân loại lỗi cơ sở dữ liệu kèm định danh truy vết `X-Correlation-Id`.

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Tính năng theo vai trò](#2-tính-năng-theo-vai-trò)
3. [Công nghệ sử dụng](#3-công-nghệ-sử-dụng)
4. [Kiến trúc hệ thống](#4-kiến-trúc-hệ-thống)
5. [Luồng nghiệp vụ trọng tâm](#5-luồng-nghiệp-vụ-trọng-tâm)
6. [Những cải tiến kỹ thuật của Phase 2](#6-những-cải-tiến-kỹ-thuật-của-phase-2)
7. [Hướng dẫn cài đặt và chạy thực tế](#7-hướng-dẫn-cài-đặt-và-chạy-thực-tế)
8. [Danh mục REST API](#8-danh-mục-rest-api)
9. [Kiểm thử tự động](#9-kiểm-thử-tự-động)
10. [Thực nghiệm hiệu năng trên Kaggle](#10-thực-nghiệm-hiệu-năng-trên-kaggle)
11. [Hạn chế hiện tại và hướng phát triển](#11-hạn-chế-hiện-tại-và-hướng-phát-triển)
12. [Cấu trúc repository](#12-cấu-trúc-repository)
13. [Tài liệu tham khảo trong repository](#13-tài-liệu-tham-khảo-trong-repository)

---

## 1. Giới thiệu

ByteMe được thiết kế cho mô hình vận hành của một nhà hàng đơn lẻ có thực đơn dùng chung giữa khách ăn tại chỗ và khách đặt giao tận nơi. Trong mô hình này, tồn kho món ăn theo ngày, giỏ hàng cá nhân và trạng thái xử lý đơn tại bếp chia sẻ cùng một cơ sở dữ liệu giao dịch.

Hệ thống giải quyết bốn nhóm nghiệp vụ cốt lõi:

- Cung cấp danh mục món ăn đang mở bán và tìm kiếm theo từ khóa, danh mục.
- Quản lý giỏ hàng cá nhân gắn với từng tài khoản khách hàng.
- Thực hiện đặt đơn nguyên tử từ giỏ hàng hiện tại: máy chủ tự động đọc giỏ hàng, kiểm tra và trừ tồn kho, chụp bất biến tên món cùng đơn giá tại thời điểm mua (`OrderItem` snapshot), lưu đơn ở trạng thái `PENDING` và làm rỗng giỏ hàng trong cùng một giao dịch.
- Điều phối vòng đời đơn hàng giữa khách hàng và nhân viên nhà hàng, bảo đảm hoàn trả tồn kho đúng một lần khi đơn bị hủy hợp lệ.

Trong Phase 1, hệ thống vận hành chính xác khi các yêu cầu diễn ra tuần tự nhưng bộc lộ lỗi toàn vẹn dữ liệu khi có nhiều giao dịch cạnh tranh cùng lúc: bán vượt tồn kho (overselling), mất cập nhật số lượng món trong giỏ, hoàn kho trùng lặp khi hủy đơn song song, ghi đè dữ liệu món ăn từ biểu mẫu quản trị cũ và lỗi khóa chéo MySQL InnoDB. Phase 2 giải quyết trực tiếp các vấn đề này bằng giao thức khóa có thứ tự xác định, cập nhật SQL có điều kiện nguyên tử, khóa lạc quan `@Version`, quản trị nâng cấp lược đồ tự động và tối ưu hóa đường đọc phân trang.

---

## 2. Tính năng theo vai trò

Quyền truy cập trong ByteMe được kiểm tra theo đúng vai trò trên JWT, không áp dụng kế thừa quyền giữa `ADMIN`, `EMPLOYEE` và `CUSTOMER`.

### 2.1. Nghiệp vụ đã triển khai

| Vai trò | Nhóm chức năng | Chi tiết nghiệp vụ thực tế |
| :--- | :--- | :--- |
| **Công khai** | Xác thực và tra cứu thực đơn | Đăng ký tài khoản `CUSTOMER` mới; đăng nhập nhận Bearer JWT `RS256`; xem danh sách món `ACTIVE` theo danh mục; xem chi tiết món `ACTIVE`; tìm kiếm món `ACTIVE` theo từ khóa (có xử lý ký tự đại diện `%`, `_`, `!`). |
| **`CUSTOMER`** | Giỏ hàng và đặt đơn cá nhân | Xem giỏ hàng hiện tại (không tự sinh bản ghi khi chỉ đọc); thêm món `ACTIVE` vào giỏ (tự động cộng dồn số lượng nếu món đã có); đặt lại số lượng hoặc xóa từng dòng giỏ; tạo đơn `DINE_IN` (`CASH`, `BANK_TRANSFER`) hoặc `DELIVERY` (`COD`, `BANK_TRANSFER`); xem lịch sử và chi tiết đơn của chính mình; hủy đơn của mình khi còn ở trạng thái `PENDING`. |
| **`EMPLOYEE`** | Điều phối và xử lý đơn hàng | Xem hàng đợi đơn cần phục vụ (mặc định lọc các trạng thái chưa kết thúc `PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPING`) hoặc lọc theo trạng thái và loại đơn; xem chi tiết mọi đơn hàng; xác nhận đơn `PENDING` (ghi nhận `confirmedBy` và `confirmedAt`); chuyển trạng thái theo quy trình phục vụ hoặc hủy đơn ở `PENDING`, `CONFIRMED`, `PROCESSING` kèm hoàn tồn kho. |
| **`ADMIN`** | Quản trị thực đơn và tồn kho | Tạo món ăn mới; xem chi tiết cả món `ACTIVE` lẫn món đã ngừng bán (`INACTIVE`) kèm phiên bản `ETag`; cập nhật thông tin, giá bán, trạng thái và tồn kho món ăn với điều kiện tiên quyết phiên bản (`If-Match` hoặc `expectedVersion`); ngừng kinh doanh món ăn bằng cơ chế xóa mềm (`INACTIVE`) để bảo toàn lịch sử đơn hàng. |

### 2.2. Chức năng ngoài phạm vi hiện tại

Để phản ánh đúng trạng thái mã nguồn, các hạng mục sau nằm ngoài phạm vi triển khai hiện tại:

- Hệ thống chỉ phục vụ một nhà hàng đơn lẻ, không quản lý đa chi nhánh hoặc điều phối tồn kho theo khu vực.
- Trường `paymentMethod` chỉ ghi nhận phương thức thanh toán trên đơn hàng, chưa tích hợp cổng thanh toán trực tuyến hoặc đối soát giao dịch ngân hàng.
- Tổng tiền đơn hàng được tính bằng tổng `unitPrice * quantity` của các dòng món, chưa bao gồm phí giao hàng, thuế hoặc mã giảm giá.
- Xác thực sử dụng JWT `RS256` có thời hạn (`5400` giây mặc định), chưa triển khai cơ chế refresh token, đăng xuất phía máy chủ hoặc danh sách thu hồi token.
- Header `Idempotency-Key` cho thao tác `POST /api/orders` đang được hoãn triển khai theo tài liệu quyết định kiến trúc `ADR-004`.

---

## 3. Công nghệ sử dụng

Các thành phần công nghệ và phiên bản dưới đây được đối chiếu trực tiếp từ `pom.xml`, `Dockerfile`, `compose.yaml` và cấu hình kiểm thử:

| Thành phần | Phiên bản | Vai trò kỹ thuật trong dự án |
| :--- | :--- | :--- |
| **Java** | `21` LTS | Ngôn ngữ phát triển chính, sử dụng `record` cho toàn bộ lớp DTO và biểu thức `switch` phân loại trạng thái, mã lỗi. |
| **Spring Boot** | `3.5.16` | Khung ứng dụng nền quản lý cấu hình, Web MVC, Bean Validation, giao dịch và đóng gói JAR độc lập. |
| **Spring Security & OAuth2 Resource Server** | `6.5.x` (BOM) | Xác thực phi trạng thái bằng chữ ký số bất đối xứng `RS256` (Nimbus JOSE JWT), băm mật khẩu bằng `BCrypt` (`cost = 10`) và phân quyền ở mức bộ lọc HTTP. |
| **Spring Data JPA & Hibernate** | `6.6.x` (BOM) | Ánh xạ thực thể quan hệ, kiểm soát khóa lạc quan `@Version`, khóa bi quan `PESSIMISTIC_WRITE`, tắt Open Session in View (`open-in-view: false`) và kiểm chứng lược đồ lúc khởi động (`ddl-auto: validate`). |
| **MySQL** | `8.4` (`InnoDB`) | Hệ quản trị cơ sở dữ liệu giao dịch vận hành ở mức cô lập `REPEATABLE READ`, thực thi ràng buộc khóa ngoại, `UNIQUE`, `CHECK` và khóa dòng. Môi trường Kaggle Cloud chạy bản MySQL `8.0.46` sẵn có trên Ubuntu `24.04.5`. |
| **Flyway** | `11.x` (BOM) | Quản lý nâng cấp lược đồ có phiên bản (`V1` baseline, `V2` bổ sung cột `version`, ràng buộc `CHECK` và chỉ mục tổ hợp). |
| **SpringDoc OpenAPI** | `2.8.17` | Phục vụ giao diện Swagger UI đọc trực tiếp tài liệu đặc tả viết tay `/openapi.yaml`. |
| **Docker & Docker Compose** | Compose v2 | Đóng gói ứng dụng đa bước (`eclipse-temurin:21-jdk` sang `21-jre` chạy bằng tài khoản non-root `10001`) và điều phối cùng MySQL `8.4`. |
| **Maven Wrapper** | Maven `3.9.x` | Chuẩn hóa quy trình biên dịch, kiểm thử và đóng gói qua `./mvnw` và `.\mvnw.cmd`. |
| **JUnit 5, Mockito & Testcontainers** | Testcontainers `1.21.x` | Kiểm thử đơn vị, kiểm thử lát cắt WebMvc và kiểm thử tích hợp, kiểm thử đồng thời trực tiếp trên container MySQL `8.4` thật. |
| **ArchUnit** | `1.4.1` | Kiểm chứng tự động chiều phụ thuộc kiến trúc phân tầng ngay trong bộ test Maven. |
| **Grafana k6** | `v0.56.0` | Thực thi 8 kịch bản đo tải và kiểm chứng tranh chấp (`B0` đến `B7`) tại môi trường cục bộ và trên Kaggle CPU. |

---

## 4. Kiến trúc hệ thống

ByteMe tuân thủ kiến trúc phân tầng kỹ thuật (`Package-by-Layer`) trong một khối triển khai đơn nhất (Layered Monolith). Mọi yêu cầu HTTP đi qua chuỗi bộ lọc truy vết và bảo mật trước khi tiến vào tầng điều khiển, tầng nghiệp vụ và tầng truy cập dữ liệu.

```mermaid
flowchart TB
    Client["HTTP Clients (Web/Mobile, Swagger UI, k6, E2E Scripts)"]
    Corr["CorrelationIdFilter (Gắn X-Correlation-Id và SLF4J MDC)"]
    SecAuth["Chuỗi lọc Auth (/api/auth/*): LoginIpFilter (Giới hạn theo IP)"]
    SecApi["Chuỗi lọc API bảo vệ: JWT RS256 Decoder + Phân quyền Role"]

    subgraph WebLayer["Tầng giao tiếp HTTP (controller, dto, common)"]
        Ctrl["AuthController | FoodController | CartController | OrderController"]
        Advice["AuthJsonAdvice (Giới hạn 16 KB) | AuthErrors | GlobalErrors"]
    end

    subgraph ServiceLayer["Tầng nghiệp vụ và giao dịch (service)"]
        Svc["RegisterService | LoginService | FoodService | CartService | OrderService"]
    end

    subgraph DataLayer["Tầng truy cập dữ liệu (repository, entity)"]
        Repo["AccountRepository | UserRepository | CategoryRepository | CartRepository"]
        AtomicRepo["FoodRepository + Impl | OrderRepository + Impl | PersistenceContextSync"]
        Orm["Spring Data JPA / Hibernate 6 (open-in-view = false)"]
    end

    Flyway["Flyway Migration + Phase1BaselineValidator (V1 -> V2)"]
    DB[("MySQL 8.4 InnoDB (REPEATABLE READ): 7 bảng, cột version, 5 CHECK, 3 Index")]

    Client --> Corr
    Corr --> SecAuth
    Corr --> SecApi
    SecAuth --> Ctrl
    SecApi --> Ctrl
    Ctrl -.-> Advice
    Ctrl --> Svc
    Svc --> Repo
    Svc --> AtomicRepo
    Repo --> Orm
    AtomicRepo --> Orm
    Orm --> DB
    Flyway --> DB
```

*Hình 1: Kiến trúc phân tầng của ByteMe cùng ranh giới bảo mật, quản lý giao dịch và lưu trữ dữ liệu.*

### Phân tách trách nhiệm và ranh giới kiến trúc

- **Bộ lọc HTTP và Spring Security (`platform.observability`, `platform.security`, `config`):** `CorrelationIdFilter` chạy ở độ ưu tiên cao nhất để đọc hoặc cấp mới `X-Correlation-Id` cho mọi phản hồi. `SecurityConfiguration` chia làm hai chuỗi lọc độc lập: chuỗi thứ nhất áp dụng `LoginIpFilter` cho `/api/auth/register` và `/api/auth/token`; chuỗi thứ hai xác thực chữ ký JWT `RS256`, kiểm tra `iss`, `aud`, hạn dùng và ánh xạ claim `role` thành quyền `ROLE_CUSTOMER`, `ROLE_EMPLOYEE` hoặc `ROLE_ADMIN`.
- **Tầng `controller` và xử lý lỗi (`controller`, `common`):** Tiếp nhận dữ liệu JSON, kích hoạt kiểm tra `@Valid`, gắn header `ETag` / `Cache-Control: no-store` và chuyển đổi ngoại lệ thành cấu trúc `ApiError` thống nhất thông qua `GlobalErrors` và `AuthErrors`. Tầng này không chứa phép tính nghiệp vụ và không gọi trực tiếp `repository`.
- **Tầng `service` và ranh giới giao dịch (`service`):** Tập trung toàn bộ quy tắc nghiệp vụ và định nghĩa ranh giới `@Transactional` (cho thao tác ghi) hoặc `@Transactional(readOnly = true)` (cho thao tác đọc). Do `spring.jpa.open-in-view` được đặt là `false`, toàn bộ dữ liệu liên kết cần trả về cho client đều được nạp hoàn tất bên trong phạm vi giao dịch của `service` dưới dạng các bản ghi DTO bất biến.
- **Tầng `repository` và JPA/Hibernate (`repository`, `entity`):** Đóng gói các truy vấn JPQL, câu lệnh cập nhật SQL nguyên tử (`FoodRepositoryImpl`, `OrderRepositoryImpl`), khóa bi quan (`UserRepository.lockIdForUpdate`, `FoodRepository.findByIdForUpdate`) và tiện ích `PersistenceContextSync` để đồng bộ bộ nhớ đệm cấp 1 (L1 cache) của Hibernate mà không làm rò rỉ API của ORM lên tầng nghiệp vụ.
- **Kiểm soát chiều phụ thuộc bằng ArchUnit:** Lớp kiểm thử `ArchitectureTest` cưỡng chế tự động năm quy tắc: tầng `service` tuyệt đối không phụ thuộc vào `org.springframework.web`, `jakarta.servlet`, `org.springframework.data`, `jakarta.persistence`, `org.hibernate` hoặc `java.sql`; tầng `service` không được gọi trực tiếp các phương thức đặc thù ORM của `JpaRepository` như `flush` hay `saveAndFlush`; `controller` không được truy cập thẳng `repository`; và không có phụ thuộc ngược từ `repository` hay `service` lên `controller`.

---

## 5. Luồng nghiệp vụ trọng tâm

Một hành trình đặt món đầy đủ diễn ra qua bốn chặng: người dùng đăng nhập tại `POST /api/auth/token` để nhận JWT `RS256`; khách hàng thêm hoặc chỉnh sửa món ăn trong giỏ qua `/api/cart/items` (có khóa tuần tự theo tài khoản nhưng chưa giữ chỗ tồn kho); khách hàng gửi `POST /api/orders` để chốt đơn và trừ kho nguyên tử; sau đó nhân viên xác nhận, cập nhật tiến độ chế biến, giao hàng hoặc hủy đơn hoàn kho.

### 5.1. Luồng checkout và bảo toàn giao dịch (`POST /api/orders`)

Checkout là nghiệp vụ nhạy cảm nhất về tính đúng đắn đồng thời vì giao dịch này đọc giỏ hàng, kiểm tra và trừ tồn kho của nhiều món ăn, tạo bản ghi đơn hàng kèm chi tiết giá chụp tại thời điểm mua và xóa sạch giỏ hàng.

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Khách hàng (CUSTOMER)
    participant Ctrl as OrderController
    participant OrderSvc as OrderService (@Transactional)
    participant CartSvc as CartService
    participant UserRepo as UserRepository
    participant FoodSvc as FoodService / FoodRepositoryImpl
    participant OrderRepo as OrderRepository
    participant DB as MySQL 8.4 (InnoDB)

    Customer->>Ctrl: POST /api/orders (Bearer JWT, CreateOrderRequest)
    Ctrl->>OrderSvc: create(customerId, request)
    OrderSvc->>OrderSvc: Kiểm tra quy tắc DINE_IN / DELIVERY
    OrderSvc->>CartSvc: getItemsForCheckout(customerId)
    CartSvc->>UserRepo: lockIdForUpdate(customerId)
    UserRepo->>DB: SELECT id FROM users WHERE id = ? FOR UPDATE
    CartSvc->>DB: SELECT carts, cart_items theo userId
    alt Giỏ hàng chưa tồn tại hoặc rỗng
        OrderSvc-->>Customer: 400 Bad Request (EMPTY_CART, rollback)
    else Giỏ hàng có món
        loop Duyệt từng món theo thứ tự foodId tăng dần
            OrderSvc->>FoodSvc: reserveStock(foodId, quantity)
            FoodSvc->>DB: UPDATE foods SET stock = stock - qty, version = version + 1 WHERE id = ? AND status = 'ACTIVE' AND stock >= qty
            alt Số dòng cập nhật bằng 0
                FoodSvc->>DB: SELECT * FROM foods WHERE id = ? FOR UPDATE
                FoodSvc-->>Customer: 404 FOOD_NOT_FOUND / 409 FOOD_UNAVAILABLE / 409 INSUFFICIENT_STOCK (rollback toàn bộ)
            else Số dòng cập nhật bằng 1
                FoodSvc->>FoodSvc: Làm mới thực thể Food trong L1 Cache, đọc snapshot tên và giá
            end
        end
        OrderSvc->>OrderRepo: save(Order PENDING + danh sách OrderItem theo thứ tự giỏ)
        OrderRepo->>DB: INSERT INTO orders, INSERT INTO order_items
        OrderSvc->>CartSvc: clearCart(customerId)
        CartSvc->>DB: DELETE FROM cart_items WHERE cart_id = ?
        OrderSvc->>DB: COMMIT
        OrderSvc-->>Ctrl: OrderDto (tổng tiền tính từ snapshot)
        Ctrl-->>Customer: 201 Created + Header Location + OrderDto
    end
```

*Hình 2: Trình tự thực thi giao dịch đặt hàng nguyên tử và cơ chế khóa chống tranh chấp trên MySQL InnoDB.*

Bốn cơ chế bảo vệ phối hợp chặt chẽ bên trong giao dịch `OrderService.create()`:

1. **Kiểm tra hợp lệ đầu vào trước khi chạm cơ sở dữ liệu:** Quy tắc loại đơn (`DINE_IN` bắt buộc có `tableNumber` và không dùng `COD`; `DELIVERY` bắt buộc đủ thông tin người nhận và không dùng `CASH`) được xác minh đầu tiên để từ chối sớm yêu cầu sai định dạng mà không mở khóa dòng.
2. **Thiết lập khóa neo trên bảng `users` làm câu lệnh SQL đầu tiên:** Dưới mức cô lập `REPEATABLE READ` của MySQL InnoDB, ảnh chụp đọc nhất quán (consistent read snapshot) được cố định ở câu lệnh `SELECT` không khóa đầu tiên. Việc gọi `SELECT id FROM users WHERE id = ? FOR UPDATE` trước khi đọc `carts` buộc mọi thao tác thêm giỏ hoặc đặt đơn trùng tài khoản phải xếp hàng tuần tự và đọc đúng trạng thái mới nhất sau khi giao dịch trước đã commit.
3. **Trừ tồn kho nguyên tử theo thứ tự `foodId` tăng dần:** Nếu giỏ hàng chứa món `[5, 1]` còn một giỏ hàng khác chứa `[1, 5]`, cả hai giao dịch đều cập nhật món `1` trước rồi mới đến món `5`, triệt tiêu chu trình chờ khóa vòng tròn AB-BA. Khi lưu `OrderItem`, hệ thống vẫn lặp theo thứ tự chèn ban đầu của giỏ để giữ nguyên thứ tự hiển thị cho người dùng.
4. **Hành vi nguyên tử toàn phần:** Nếu món ăn thứ hai trong giỏ vừa hết hàng hoặc vừa bị ngừng bán, ngoại lệ nghiệp vụ kích hoạt cơ chế rollback của Spring Transaction, hoàn trả toàn bộ số lượng đã trừ của món thứ nhất, không sinh đơn hàng dở dang và giữ nguyên các món trong giỏ của khách.

### 5.2. Vòng đời đơn hàng và quy tắc hoàn kho

Sau khi đơn hàng được tạo ở trạng thái `PENDING`, lộ trình chuyển trạng thái phụ thuộc vào hình thức phục vụ (`DINE_IN` hoặc `DELIVERY`) và vai trò người thực hiện:

```mermaid
stateDiagram-v2
    [*] --> PENDING : CUSTOMER tạo đơn (POST /api/orders)

    PENDING --> CONFIRMED : EMPLOYEE xác nhận (ghi confirmedBy, confirmedAt)
    PENDING --> CANCELLED : CUSTOMER hoặc EMPLOYEE hủy (hoàn kho 1 lần)

    CONFIRMED --> PROCESSING : EMPLOYEE bắt đầu chế biến
    CONFIRMED --> CANCELLED : EMPLOYEE hủy (giữ confirmedBy, hoàn kho 1 lần)

    PROCESSING --> COMPLETED : EMPLOYEE hoàn tất (đơn DINE_IN)
    PROCESSING --> SHIPPING : EMPLOYEE giao hàng (đơn DELIVERY)
    PROCESSING --> CANCELLED : EMPLOYEE hủy (giữ confirmedBy, hoàn kho 1 lần)

    SHIPPING --> COMPLETED : EMPLOYEE hoàn tất giao (đơn DELIVERY)

    COMPLETED --> [*]
    CANCELLED --> [*]
```

*Hình 3: Máy trạng thái đơn hàng phân nhánh theo loại hình phục vụ và các điểm cho phép hủy hoàn kho.*

Khách hàng chỉ được phép hủy đơn của chính mình khi đơn còn ở `PENDING`. Nhân viên được phép hủy đơn ở `PENDING`, `CONFIRMED` hoặc `PROCESSING` (khi đó lịch sử người xác nhận `confirmedBy` và thời điểm `confirmedAt` vẫn được giữ nguyên để phục vụ đối soát). Đơn đã chuyển sang `SHIPPING`, `COMPLETED` hoặc `CANCELLED` không thể bị hủy.

---

## 6. Những cải tiến kỹ thuật của Phase 2

Các quyết định thiết kế dưới đây được ghi nhận chi tiết trong bộ tài liệu kiến trúc từ [`ADR-001`](docs/phase2/adr/ADR-001-concurrency-and-transaction-protocol.md) đến [`ADR-004`](docs/phase2/adr/ADR-004-deferred-scope-and-runtime-policy.md).

### 6.1. Cập nhật tồn kho nguyên tử và đồng bộ bộ nhớ đệm L1

- **Vấn đề ở Phase 1:** `FoodService.reserveStock()` nạp thực thể `Food` vào bộ nhớ JVM, kiểm tra `stockQuantity >= quantity` rồi chờ Hibernate xả câu lệnh cập nhật lúc kết thúc giao dịch. Khi nhiều khách hàng cùng đặt những suất cuối cùng, các luồng cùng đọc thấy số lượng cũ và ghi đè lên nhau gây bán vượt tồn kho (`C01`). Ngoài ra, việc chèn `order_items` trước khi xả cập nhật `foods` tạo khóa chia sẻ khóa ngoại (FK S-Lock) rồi nâng cấp lên khóa độc quyền (X-Lock), dẫn đến MySQL Deadlock `1213` (`C07`).
- **Giải pháp trong Phase 2:** Thực thi câu lệnh SQL cập nhật trực tiếp kiểm tra đồng thời `status = 'ACTIVE'` và `stock_quantity >= :qty`, kết hợp tăng `version = version + 1` ngay tại MySQL. Khi câu lệnh trả về `0` dòng cập nhật, `FoodService` khóa đọc bản ghi qua `findByIdForUpdate` để phân biệt chính xác giữa món không tồn tại (`404 FOOD_NOT_FOUND`), món vừa bị ngừng bán (`409 FOOD_UNAVAILABLE`) và món thiếu tồn kho (`409 INSUFFICIENT_STOCK`). Thay vì gọi `EntityManager.clear()` làm mất trạng thái quản lý của `User`, `Cart` và `Order` trong cùng giao dịch, lớp `PersistenceContextSync.refreshIfManaged` chỉ làm mới duy nhất thực thể `Food` đang có mặt trong bộ nhớ đệm L1. Các món trong giỏ và trong đơn hủy luôn được sắp xếp theo `foodId` tăng dần trước khi cập nhật kho.
- **Mã nguồn liên quan:** [`FoodRepositoryImpl.java`](src/main/java/org/example/repository/FoodRepositoryImpl.java), [`PersistenceContextSync.java`](src/main/java/org/example/repository/PersistenceContextSync.java), [`FoodService.java`](src/main/java/org/example/service/FoodService.java), [`OrderService.java`](src/main/java/org/example/service/OrderService.java).
- **Bằng chứng kiểm thử:** Bài kiểm thử đồng thời `C01`, `C07`, `C08`, `C11` trong [`ConcurrencyCorrectnessTests.java`](src/test/java/org/example/concurrency/ConcurrencyCorrectnessTests.java), kiểm thử bộ nhớ đệm L1 trong [`DatabaseMigrationAndQueryTests.java`](src/test/java/org/example/DatabaseMigrationAndQueryTests.java) và kịch bản đo tải `B6` bảo toàn `275 / 275` đơn vị tồn kho.
- **Hạn chế hoặc đánh đổi:** Các giao dịch cùng mua một món ăn bán chạy phải xếp hàng tuần tự trên khóa dòng của món đó tại MySQL, làm tăng thời gian chờ khóa (`Innodb_row_lock_time`) khi xảy ra tranh chấp điểm nóng để đổi lấy tính toàn vẹn số lượng.

### 6.2. Khóa neo người dùng (`User Row Lock Anchor`) và đồng bộ giỏ hàng

- **Vấn đề ở Phase 1:** Các thao tác thêm, sửa, xóa món trong giỏ và đọc giỏ khi checkout không có cơ chế khóa tuần tự theo người dùng. Khi một khách hàng mở nhiều tab hoặc nhấn liên tiếp, hệ thống bị mất cập nhật cộng dồn số lượng (`C10`), vi phạm ràng buộc duy nhất `uq_carts_user` khi hai luồng cùng tạo giỏ lần đầu, đụng lỗi trùng khóa `uq_cart_items_cart_food` (xuất hiện 3 lần trong `B4` Phase 1 trên Kaggle) hoặc tạo hai đơn hàng trùng lặp trên cùng giỏ (`C02`).
- **Giải pháp trong Phase 2:** Bổ sung thực thể `@Version` trên `CartItem` và đặt `UserRepository.lockIdForUpdate(userId)` (`SELECT u.id FROM users u WHERE u.id = :id FOR UPDATE`) làm câu lệnh SQL đầu tiên trong mọi giao dịch ghi của `CartService` cũng như bước đọc giỏ của `OrderService.create()`. Do bản ghi `users` luôn tồn tại trước giỏ hàng, khóa neo này tuần tự hóa cả trường hợp tạo giỏ đầu tiên, thiết lập đúng ảnh chụp đọc dưới `REPEATABLE READ`, bao hàm luôn khóa ngoại trên `users(id)` và giữ đồ thị khóa toàn cục đi theo một chiều không chu trình: `users -> orders -> foods -> order_items`.
- **Mã nguồn liên quan:** [`UserRepository.java`](src/main/java/org/example/repository/UserRepository.java), [`CartService.java`](src/main/java/org/example/service/CartService.java), [`CartItem.java`](src/main/java/org/example/entity/CartItem.java).
- **Bằng chứng kiểm thử:** Các ca `C02` (10 luồng checkout cùng giỏ chỉ sinh đúng 1 đơn), `C06` (thêm giỏ song song checkout bảo toàn tổng số lượng), `C10` (10 luồng cộng dồn và 8 luồng tạo giỏ lần đầu thành công 100%) và kịch bản `B4` đạt `0` lỗi dữ liệu.
- **Hạn chế hoặc đánh đổi:** Khi rất nhiều yêu cầu ghi dồn vào cùng một tài khoản tại cùng một thời điểm (như kịch bản `B4` dùng 100 người dùng ảo chia sẻ chỉ 3 tài khoản), các giao dịch trên cùng `userId` phải chờ nhau tuần tự, làm giảm thông lượng và tăng độ trễ đuôi của tài khoản đó. Giữa các khách hàng khác nhau, khóa dòng theo `userId` hoàn toàn độc lập.

### 6.3. Chuyển trạng thái đơn có điều kiện và khóa lạc quan trên `Order`

- **Vấn đề ở Phase 1:** `OrderService.cancel()` và `updateStatus()` kiểm tra trạng thái đơn hàng trong bộ nhớ Java rồi mới lưu lại và gọi hoàn kho. Khi hai yêu cầu hủy cùng chạy đua (`C03`) hoặc nhân viên bấm xác nhận cùng lúc khách hàng bấm hủy (`C04`), cả hai giao dịch đều vượt qua bước kiểm tra trong bộ nhớ, dẫn đến trả về phản hồi mâu thuẫn hoặc hoàn kho sai lệch.
- **Giải pháp trong Phase 2:** Thêm cột `@Version` cho `Order` và chuyển toàn bộ thao tác đổi trạng thái sang ba câu lệnh JPQL cập nhật có điều kiện nguyên tử trong `OrderRepositoryImpl` (`cancelOrderAtomic`, `confirmOrderAtomic`, `advanceStatusAtomic`). Mỗi câu lệnh kiểm tra đồng thời `id`, tập trạng thái nguồn hợp lệ và `version = :expectedVersion`. Quyền gọi `releaseOrderStockSorted` chỉ được thực thi khi `updated == 1`; luồng đến sau nhận `updated == 0` sẽ ném `409 INVALID_ORDER_TRANSITION` và không chạm vào tồn kho. Kết quả trả về được dựng nhất quán qua `OrderDto.withTransition(...)` đồng thời giữ nguyên `confirmedBy` / `confirmedAt` khi nhân viên hủy đơn đã xác nhận.
- **Mã nguồn liên quan:** [`Order.java`](src/main/java/org/example/entity/Order.java), [`OrderRepositoryCustom.java`](src/main/java/org/example/repository/OrderRepositoryCustom.java), [`OrderRepositoryImpl.java`](src/main/java/org/example/repository/OrderRepositoryImpl.java), [`OrderService.java`](src/main/java/org/example/service/OrderService.java), [`OrderDto.java`](src/main/java/org/example/dto/OrderDto.java).
- **Bằng chứng kiểm thử:** Ca `C03`, `C04` trong `ConcurrencyCorrectnessTests` và toàn bộ kiểm thử ma trận trạng thái trong [`OrderServiceTest.java`](src/test/java/org/example/OrderServiceTest.java).
- **Hạn chế hoặc đánh đổi:** Hệ thống không tự động thử lại khi hai tác nhân đổi trạng thái cùng lúc mà trả ngay `409 INVALID_ORDER_TRANSITION` để phía giao diện tải lại trạng thái đơn mới nhất.

### 6.4. Hợp đồng `ETag` và `If-Match` cho quản trị thực đơn

- **Vấn đề ở Phase 1:** `PUT /api/foods/{id}` ghi đè trực tiếp giá trị tồn kho, giá bán và trạng thái mà không kiểm tra phiên bản dữ liệu mà quản trị viên đang nhìn thấy trên màn hình. Nếu quản trị viên mở trang chỉnh sửa món, khách hàng đặt mua làm giảm kho rồi quản trị viên mới bấm lưu, số lượng đã bán bị ghi đè mất dấu vết (`C05`). Ngoài ra, `GET /api/foods/{id}` trả `404` cho món `INACTIVE` với mọi người dùng khiến `ADMIN` không thể đọc phiên bản hiện tại để mở bán lại món đã ngừng kinh doanh.
- **Giải pháp trong Phase 2:** Gắn `@Version` lên `Food`, bổ sung `version` vào `FoodDto` và trả header `ETag` trên `GET /api/foods/{id}`, `POST /api/foods`, `PUT /api/foods/{id}` cùng `DELETE /api/foods/{id}`. Trên `GET /api/foods/{id}`, nếu người gọi là `ADMIN` có JWT hợp lệ, hệ thống trả về chi tiết cả món `INACTIVE` kèm `ETag` hiện hành, trong khi người dùng ẩn danh, `CUSTOMER` và `EMPLOYEE` tiếp tục nhận `404 FOOD_NOT_FOUND`. Mọi yêu cầu `PUT /api/foods/{id}` bắt buộc phải gửi header `If-Match` hoặc trường JSON `expectedVersion` (kể cả khi chỉ sửa tên, giá và để trống `stockQuantity`): thiếu điều kiện trả `428 VERSION_PRECONDITION_REQUIRED`, lệch phiên bản trả `409 CONCURRENCY_CONFLICT`. Thao tác `DELETE /api/foods/{id}` cũng hỗ trợ `If-Match` tùy chọn để ngăn ngừng bán dựa trên trạng thái cũ.
- **Mã nguồn liên quan:** [`Food.java`](src/main/java/org/example/entity/Food.java), [`FoodDto.java`](src/main/java/org/example/dto/FoodDto.java), [`FoodRequest.java`](src/main/java/org/example/dto/FoodRequest.java), [`FoodController.java`](src/main/java/org/example/controller/FoodController.java), [`FoodService.java`](src/main/java/org/example/service/FoodService.java).
- **Bằng chứng kiểm thử:** Ca `C05`, `C12`, `C13` trong `ConcurrencyCorrectnessTests`, [`FoodServiceTest.java`](src/test/java/org/example/FoodServiceTest.java), [`FoodCartSecurityTest.java`](src/test/java/org/example/FoodCartSecurityTest.java) và kịch bản `scripts/test-endpoints.py`.
- **Hạn chế hoặc đánh đổi:** Các trình khách quản trị gọi `PUT /api/foods/{id}` bắt buộc đọc trước `version` hoặc `ETag` thay vì gửi yêu cầu ghi đè không điều kiện như Phase 1.

### 6.5. Quản trị lược đồ Flyway, kiểm chứng tiền điều kiện và kịch bản hoàn tác `U2`

- **Vấn đề ở Phase 1:** Cơ sở dữ liệu khởi tạo bằng tệp `schema.sql` (`CREATE TABLE IF NOT EXISTS`) với `ddl-auto: none`, không thể tự động nâng cấp các bảng đã tồn tại lên cấu trúc mới và thiếu các ràng buộc `CHECK` bảo vệ số lượng/đơn giá ở tầng lưu trữ.
- **Giải pháp trong Phase 2:** Tích hợp Flyway (`V1__init_baseline_schema.sql` và `V2__phase2_concurrency_and_constraints.sql`) kết hợp `spring.jpa.hibernate.ddl-auto: validate` và tách riêng tệp dữ liệu mẫu `seed.sql`. Bản nâng cấp `V2` bổ sung 3 cột `version`, 5 ràng buộc `CHECK` (`stock_quantity >= 0`, `price > 0.00`, `cart_items.quantity > 0`, `order_items.quantity > 0`, `unit_price >= 0.00`) và 3 chỉ mục tổ hợp. Để ngăn `baseline-on-migrate: true` đánh dấu nhầm một cơ sở dữ liệu lạ hoặc chứa dữ liệu vi phạm ràng buộc, callback `Phase1BaselineValidator` kiểm tra chặt chẽ tập 7 bảng, các cột bắt buộc và điều kiện dữ liệu sạch tại sự kiện `BEFORE_BASELINE` trước khi cho phép chạy `V2`. Đồng thời, kịch bản hoàn tác thủ công `U2__phase2_rollback_manual.sql` xử lý đặc thù của MySQL 8.4 InnoDB: khôi phục chỉ mục `fk_orders_user` trên `orders(user_id)` trước khi xóa `idx_orders_user_status_created` nhằm tránh lỗi `ERROR 1553` và giữ nguyên khóa ngoại.
- **Mã nguồn liên quan:** [`V1__init_baseline_schema.sql`](src/main/resources/db/migration/V1__init_baseline_schema.sql), [`V2__phase2_concurrency_and_constraints.sql`](src/main/resources/db/migration/V2__phase2_concurrency_and_constraints.sql), [`Phase1BaselineValidator.java`](src/main/java/org/example/platform/config/Phase1BaselineValidator.java), [`U2__phase2_rollback_manual.sql`](docs/phase2/migrations/U2__phase2_rollback_manual.sql).
- **Bằng chứng kiểm thử:** Toàn bộ 7 bài kiểm thử trong [`DatabaseMigrationAndQueryTests.java`](src/test/java/org/example/DatabaseMigrationAndQueryTests.java) kiểm chứng cơ sở dữ liệu mới, nâng cấp từ Phase 1, từ chối lược đồ bẩn/ngoại lai và hoàn tác `U2` rồi nâng cấp lại `V2`.
- **Hạn chế hoặc đánh đổi:** Các câu lệnh DDL trong MySQL thực hiện commit ngầm định sau từng lệnh, không thể gói gọn trong một giao dịch rollback tự động; việc hạ cấp lược đồ trên môi trường thực tế bắt buộc sao lưu `mysqldump` trước khi chạy `U2`.

### 6.6. Truy vấn hai giai đoạn (`Two-stage fetching`) và loại bỏ truy vấn `N+1`

- **Vấn đề ở Phase 1:** Khi gọi `GET /api/orders`, quan hệ `@OneToMany` `Order.items` ở chế độ nạp trễ (`LAZY`) khiến mỗi đơn hàng trong trang kết quả phát sinh thêm một câu lệnh `SELECT` riêng xuống `order_items` (`O(N)` theo kích thước trang). Ngược lại, nếu gộp trực tiếp `JOIN FETCH o.items` với `Pageable`, Hibernate sẽ phát cảnh báo `HHH000104` và tải toàn bộ bảng đơn hàng lên bộ nhớ JVM để cắt trang.
- **Giải pháp trong Phase 2:** `OrderRepository.findPage` thực hiện truy vấn hai giai đoạn: bước một gọi `findPageIds` chỉ lấy danh sách khóa chính `o.id` với `LIMIT / OFFSET` tại MySQL; bước hai gọi `findAllWithItemsByIds` sử dụng `LEFT JOIN FETCH o.items WHERE o.id IN :ids` không kèm `Pageable`, sau đó khôi phục đúng thứ tự trang trong bộ nhớ. Kết hợp cùng hai chỉ mục `idx_orders_user_status_created` và `idx_orders_status_type_created` trong `V2`, số lượng câu lệnh `SELECT` cho một trang đơn hàng bất kỳ được giữ cố định tối đa 3 câu (`findPageIds`, `findAllWithItemsByIds`, `countMatching`), hoặc 2 câu khi trang rỗng.
- **Mã nguồn liên quan:** [`OrderRepository.java`](src/main/java/org/example/repository/OrderRepository.java), [`V2__phase2_concurrency_and_constraints.sql`](src/main/resources/db/migration/V2__phase2_concurrency_and_constraints.sql).
- **Bằng chứng kiểm thử:** Kiểm thử đếm câu lệnh Hibernate Statistics, kiểm tra không xuất hiện `HHH000104` và xác minh kế hoạch `EXPLAIN` trong `DatabaseMigrationAndQueryTests`; kịch bản đo tải `B5` trên Kaggle giảm `Com_select / request` từ `7.0` xuống `3.0`, tăng thông lượng từ `626.73` lên `657.11` RPS.
- **Hạn chế hoặc đánh đổi:** Phát sinh hai lượt gọi mạng nội bộ tới MySQL cho các trang có dữ liệu thay vì một truy vấn đơn, đổi lại dung lượng bộ nhớ JVM luôn được giới hạn theo đúng kích thước trang (`size <= 100`).

### 6.7. Gia cố bảo mật xác thực, ánh xạ ngoại lệ CSDL và truy vết `X-Correlation-Id`

- **Vấn đề ở Phase 1:** Endpoint đăng ký `POST /api/auth/register` chưa có giới hạn tần suất theo IP; luồng đọc JSON xác thực nạp toàn bộ dữ liệu vào bộ nhớ trước khi kiểm tra kích thước; một số ngoại lệ cơ sở dữ liệu như lỗi khóa lạc quan, tràn độ dài cột (`1406`), vượt miền giá trị (`1264`), vi phạm `CHECK` (`3819`) hoặc deadlock phát sinh lúc commit (`TransactionSystemException`) chưa được phân loại tách biệt, dễ rơi xuống `500 INTERNAL_ERROR` và khó đối chiếu nhật ký lỗi.
- **Giải pháp trong Phase 2:**
  - **Giới hạn tần suất và kích thước body xác thực:** `LoginIpFilter` và `LoginRateLimiter` tách ba không gian bộ đếm độc lập (`loginEmail`, `loginIp`, `registerIp`, mặc định `30` yêu cầu đăng ký mỗi IP trong `900` giây, trả `429 REGISTER_RATE_LIMITED` kèm `Retry-After`), tự động dọn mục hết hạn trước khi loại bỏ mục cũ nhất khi đầy bộ nhớ để không làm ảnh hưởng người dùng hợp lệ hoặc khóa chéo luồng đăng nhập. `AuthJsonAdvice` đọc dữ liệu theo từng khối và dừng ngay khi vượt ngưỡng `auth.max-body-bytes` (mặc định `16384` byte), trả `413 PAYLOAD_TOO_LARGE` trước khi giải tuần tự JSON.
  - **Ánh xạ ngoại lệ cơ sở dữ liệu chính xác:** `GlobalErrors` và `MySqlAccountRepository` phân tích chuỗi nguyên nhân gốc `SQLException` và JPA: lỗi độ dài/phạm vi dữ liệu (`1406`, `1264`, `1690`, `1292`, `1366`, SQLState `22xxx`) trả `400 VALIDATION_ERROR`; lỗi vi phạm toàn vẹn (`1062`, `1451`, `1452`, `3819`, SQLState `23xxx`) trả `409 CONFLICT`; lỗi khóa lạc quan trả `409 CONCURRENCY_CONFLICT`; lỗi deadlock/chờ khóa (`1213`, `1205`) trả `409 CONCURRENT_UPDATE`; lỗi hạ tầng khác giữ `500 INTERNAL_ERROR`. Toàn bộ thông điệp trả về trung lập, không lộ câu lệnh SQL, tên ràng buộc nội bộ hay mật khẩu.
  - **Định danh truy vết `X-Correlation-Id`:** `CorrelationIdFilter` kiểm tra hợp lệ header `X-Correlation-Id` đầu vào (hoặc sinh mới UUID), gắn vào SLF4J MDC và trả lại trong header phản hồi để liên kết trực tiếp phản hồi lỗi phía client với dòng nhật ký trên máy chủ.
- **Mã nguồn liên quan:** [`LoginIpFilter.java`](src/main/java/org/example/platform/security/LoginIpFilter.java), [`LoginRateLimiter.java`](src/main/java/org/example/platform/security/LoginRateLimiter.java), [`AuthJsonAdvice.java`](src/main/java/org/example/controller/AuthJsonAdvice.java), [`GlobalErrors.java`](src/main/java/org/example/common/GlobalErrors.java), [`MySqlAccountRepository.java`](src/main/java/org/example/repository/MySqlAccountRepository.java), [`CorrelationIdFilter.java`](src/main/java/org/example/platform/observability/CorrelationIdFilter.java).
- **Bằng chứng kiểm thử:** [`AuthIntegrationTest.java`](src/test/java/org/example/AuthIntegrationTest.java), [`AuthWebAndServiceTest.java`](src/test/java/org/example/AuthWebAndServiceTest.java), [`OrderWebTest.java`](src/test/java/org/example/OrderWebTest.java), [`RateLimiterTest.java`](src/test/java/org/example/RateLimiterTest.java), [`LoginIpFilterTest.java`](src/test/java/org/example/LoginIpFilterTest.java).
- **Hạn chế hoặc đánh đổi:** Bộ đếm giới hạn tốc độ lưu trong bộ nhớ của một tiến trình ứng dụng và lấy trực tiếp `request.getRemoteAddr()` để chống giả mạo header `X-Forwarded-For`; nếu triển khai nhiều bản sao sau cân bằng tải, cần bổ sung kho lưu trữ tập trung và cấu hình proxy tin cậy.

---

## 7. Hướng dẫn cài đặt và chạy thực tế

### 7.1. Yêu cầu môi trường

- **JDK `21`** (cần thiết khi biên dịch, chạy trực tiếp trên máy chủ cục bộ hoặc chạy bộ kiểm thử Maven).
- **Docker** và **Docker Compose** (cần thiết để khởi chạy hệ thống trọn gói hoặc chạy các bài kiểm thử Testcontainers MySQL `8.4`).
- **Maven Wrapper** đã tích hợp sẵn trong kho mã nguồn (`./mvnw` cho Linux/macOS, `.\mvnw.cmd` cho Windows) hoặc cài đặt sẵn Apache Maven `3.9+`.
- **Python `3.10+`** để chạy các kịch bản sinh khóa RSA cục bộ và kiểm thử đầu cuối (`scripts/`).

### 7.2. Tạo cặp khóa RSA cho JWT và chuẩn bị biến môi trường

Ứng dụng ký và xác thực JWT `RS256` bằng cặp khóa bất đối xứng lưu trong thư mục `.local/` (thư mục này đã được loại trừ trong `.gitignore`). Chạy các lệnh sau tại thư mục gốc của dự án để khởi tạo khóa và tệp `.env`:

**Trên Linux / macOS (Bash):**

```bash
python3 -m venv .venv
.venv/bin/pip install cryptography==50.0.2
.venv/bin/python scripts/generate-keys.py
.venv/bin/python scripts/prepare-docker-keys.py
cp -n .env.example .env
```

**Trên Windows (PowerShell):**

```powershell
python -m venv .venv
.\.venv\Scripts\pip install cryptography==50.0.2
.\.venv\Scripts\python scripts/generate-keys.py
.\.venv\Scripts\python scripts/prepare-docker-keys.py
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Nếu cổng mặc định `8080` (backend) hoặc `3306` (MySQL) đang bận trên máy, có thể chỉnh `SERVER_PORT` và `DB_PORT` trong tệp `.env` trước khi khởi chạy.

### 7.3. Khởi chạy hệ thống bằng Docker Compose (khuyến nghị)

Lệnh dưới đây xây dựng ảnh Docker của backend, khởi chạy MySQL `8.4`, tự động xác minh lược đồ nền qua `Phase1BaselineValidator` và nâng cấp Flyway lên `V2`:

```bash
docker compose up --build -d
```

Theo dõi trạng thái sẵn sàng của dịch vụ:

```bash
docker compose ps
```

### 7.4. Nạp dữ liệu mẫu lần đầu và đăng nhập thử nghiệm

Trên cơ sở dữ liệu mới khởi tạo lần đầu, nạp dữ liệu mẫu từ `seed.sql` (gồm 8 người dùng, 6 danh mục, 18 món ăn, 5 giỏ hàng và 8 đơn hàng mẫu):

**Trên Linux / macOS (Bash):**

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" "$MYSQL_DATABASE" < /opt/byteme/seed.sql'
```

**Trên Windows (PowerShell):**

```powershell
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" "$MYSQL_DATABASE" < /opt/byteme/seed.sql'
```

Lưu ý: `seed.sql` chèn các khóa chính cố định nên chỉ chạy một lần trên cơ sở dữ liệu trống. Nếu chạy lại trên cơ sở dữ liệu đã có dữ liệu mẫu, MySQL sẽ từ chối an toàn do trùng khóa và giữ nguyên dữ liệu hiện có.

Các tài khoản hoạt động trong `seed.sql` dùng chung mật khẩu mẫu `ByteMeDemo!2026`:

- **`ADMIN`:** `admin@byteme.example`
- **`EMPLOYEE`:** `huong.employee@byteme.example`, `nam.employee@byteme.example`
- **`CUSTOMER`:** `an.customer@byteme.example`, `binh.customer@byteme.example`, `chi.customer@byteme.example`

Lấy thử access token JWT cho tài khoản khách hàng:

**Trên Linux / macOS (Bash):**

```bash
curl -s http://localhost:8080/api/auth/token \
  -H "Content-Type: application/json" \
  -d '{"email":"an.customer@byteme.example","password":"ByteMeDemo!2026"}'
```

**Trên Windows (PowerShell):**

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:8080/api/auth/token" `
  -ContentType "application/json" `
  -Body '{"email":"an.customer@byteme.example","password":"ByteMeDemo!2026"}'
```

### 7.5. Mở tài liệu OpenAPI và Swagger UI

Sau khi container `backend` khởi động thành công:

- Giao diện Swagger UI: `http://localhost:8080/swagger-ui/index.html` (nhấn nút `Authorize` và dán giá trị `accessToken` vừa nhận để gọi thử các API bảo vệ).
- Tệp đặc tả OpenAPI 3.0.3 gốc: `http://localhost:8080/openapi.yaml`.
- Kiểm tra sức khỏe ứng dụng: `http://localhost:8080/actuator/health`.

### 7.6. Tùy chọn chạy trực tiếp ứng dụng trên máy host

Nếu muốn chạy tiến trình Spring Boot trực tiếp bằng JDK `21` trên máy host và chỉ dùng MySQL trong Docker:

**Trên Linux / macOS (Bash):**

```bash
docker compose up mysql -d
DB_URL="jdbc:mysql://127.0.0.1:3306/starter" \
DB_USERNAME="starter" \
DB_PASSWORD="local-development-only" \
./mvnw spring-boot:run
```

**Trên Windows (PowerShell):**

```powershell
docker compose up mysql -d
$env:MAVEN_BASEDIR = "."
$env:DB_URL = "jdbc:mysql://127.0.0.1:3306/starter"
$env:DB_USERNAME = "starter"
$env:DB_PASSWORD = "local-development-only"
.\mvnw.cmd spring-boot:run
```

Ghi chú cho Windows: biến `$env:MAVEN_BASEDIR = "."` giúp `mvnw.cmd` định vị đúng thư mục `.mvn` ngay cả khi đường dẫn thư mục cha chứa ký tự tiếng Việt có dấu; đảm bảo `JAVA_HOME` đang trỏ tới thư mục cài đặt JDK `21`.

### 7.7. Dừng dịch vụ an toàn

Dừng các container mà vẫn giữ nguyên toàn bộ dữ liệu trong volume `mysql_data`:

```bash
docker compose down
```

Không thêm cờ `-v` vào lệnh `docker compose down` nếu muốn bảo toàn dữ liệu giữa các phiên làm việc.

---

## 8. Danh mục REST API

Hệ thống cung cấp đúng 18 endpoint tương ứng với 18 ca sử dụng (`UC01` đến `UC18`). Quy ước dữ liệu đầu vào, định dạng header `ETag` / `If-Match`, mẫu lỗi `ApiError` và mã trạng thái chi tiết được mô tả đầy đủ trong [`src/main/resources/static/openapi.yaml`](src/main/resources/static/openapi.yaml).

| Mã UC | Phương thức | Đường dẫn | Quyền truy cập | Mô tả tóm tắt |
| :--- | :--- | :--- | :--- | :--- |
| `UC01` | `POST` | `/api/auth/register` | Công khai | Đăng ký tài khoản `CUSTOMER` ở trạng thái `ACTIVE` (giới hạn 16 KB, tối đa 30 yêu cầu/IP/900s). |
| `UC02` | `POST` | `/api/auth/token` | Công khai | Đăng nhập bằng email và mật khẩu, cấp Bearer JWT `RS256`. |
| `UC03` | `GET` | `/api/foods` | Công khai | Liệt kê danh sách món ăn đang `ACTIVE`, hỗ trợ lọc theo `categoryId`. |
| `UC04` | `GET` | `/api/foods/{id}` | Công khai / `ADMIN` | Xem chi tiết món ăn kèm header `ETag`; riêng `ADMIN` có JWT hợp lệ đọc được cả món `INACTIVE`. |
| `UC05` | `GET` | `/api/foods/search` | Công khai | Tìm kiếm món `ACTIVE` theo từ khóa `q` (1 đến 100 ký tự) và `categoryId` tùy chọn. |
| `UC06` | `POST` | `/api/foods` | `ADMIN` | Thêm món ăn mới vào thực đơn, trả `201 Created` kèm `ETag`. |
| `UC07` | `PUT` | `/api/foods/{id}` | `ADMIN` | Cập nhật thông tin, giá, trạng thái hoặc tồn kho món ăn; bắt buộc gửi `If-Match` hoặc `expectedVersion`. |
| `UC08` | `DELETE` | `/api/foods/{id}` | `ADMIN` | Ngừng kinh doanh món ăn (chuyển sang `INACTIVE`), trả `204 No Content` kèm `ETag`, hỗ trợ `If-Match` tùy chọn. |
| `UC09` | `GET` | `/api/cart` | `CUSTOMER` | Đọc giỏ hàng hiện tại của khách hàng từ chủ thể JWT. |
| `UC10` | `POST` | `/api/cart/items` | `CUSTOMER` | Thêm món `ACTIVE` vào giỏ (tự tạo giỏ nếu chưa có, cộng dồn nếu món đã tồn tại). |
| `UC11` | `PUT` | `/api/cart/items/{cartItemId}` | `CUSTOMER` | Đặt lại số lượng cho một dòng món trong giỏ hàng cá nhân. |
| `UC12` | `DELETE` | `/api/cart/items/{cartItemId}` | `CUSTOMER` | Xóa một dòng món khỏi giỏ hàng cá nhân. |
| `UC13` | `POST` | `/api/orders` | `CUSTOMER` | Tạo đơn hàng nguyên tử từ giỏ hàng hiện tại, trừ tồn kho, lưu snapshot giá và dọn giỏ. |
| `UC14` | `GET` | `/api/orders/{orderId}` | `CUSTOMER` / `EMPLOYEE` | Xem chi tiết đơn hàng và danh sách món snapshot (`CUSTOMER` chỉ xem được đơn của mình). |
| `UC15` | `DELETE` | `/api/orders/{orderId}` | `CUSTOMER` | Khách hàng hủy đơn của chính mình khi còn ở trạng thái `PENDING` và hoàn lại tồn kho. |
| `UC16` | `POST` | `/api/orders/{orderId}/confirm` | `EMPLOYEE` | Nhân viên xác nhận đơn `PENDING` sang `CONFIRMED`, lưu `confirmedBy` và `confirmedAt`. |
| `UC17` | `PUT` | `/api/orders/{orderId}/status` | `EMPLOYEE` | Nhân viên chuyển trạng thái đơn (`CONFIRMED`, `PROCESSING`, `SHIPPING`, `COMPLETED`, `CANCELLED`). |
| `UC18` | `GET` | `/api/orders` | `CUSTOMER` / `EMPLOYEE` | Tra cứu danh sách đơn phân trang theo `status`, `orderType`, `page`, `size` bằng truy vấn hai giai đoạn. |

---

## 9. Kiểm thử tự động

Chiến lược xác minh chất lượng của dự án kết hợp kiểm thử đơn vị tốc độ cao, kiểm thử kiến trúc tĩnh, kiểm thử tích hợp trên cơ sở dữ liệu MySQL `8.4` thật qua Testcontainers và kiểm thử hộp đen đầu cuối trên Docker Compose. Báo cáo chi tiết từng lớp được lưu tại [`docs/phase2/PHASE2_TEST_REPORT.md`](docs/phase2/PHASE2_TEST_REPORT.md).

### 9.1. Các cấp độ kiểm thử và kết quả đã kiểm chứng

| Nhóm kiểm thử | Lớp / Kịch bản tiêu biểu | Số lượng đạt | Nội dung bảo vệ chính |
| :--- | :--- | :---: | :--- |
| **Unit tests** | `FoodServiceTest`, `OrderServiceTest`, `AdaptersTest`, `RateLimiterTest`, `LoginIpFilterTest` | `32 / 32` | Quy tắc nghiệp vụ món ăn và đơn hàng, tiền điều kiện phiên bản, JWT `RS256`, `BCrypt`, tách biệt bộ đếm giới hạn tốc độ đăng nhập và đăng ký. |
| **WebMvc slice tests** | `OrderWebTest`, `FoodCartSecurityTest`, `AuthWebAndServiceTest` | `32 / 32` | Phân quyền HTTP theo vai trò, kiểm tra đầu vào `@Valid`, giới hạn kích thước JSON 16 KB (`413`), phân tích `ETag` / `If-Match`, ánh xạ mã lỗi SQL trong `GlobalErrors` và gắn `X-Correlation-Id`. |
| **Architecture tests** | `ArchitectureTest` (ArchUnit `1.4.1`) | `5 / 5` | Cưỡng chế chiều phụ thuộc phân tầng và giữ tầng `service` tách biệt khỏi thư viện Web/ORM/SQL. |
| **Integration & Migration tests** | `DatabaseDesignTests`, `DatabaseMigrationAndQueryTests`, `OrderIntegrationTest`, `AuthIntegrationTest` | `41 / 41` | Ràng buộc lược đồ 7 bảng, nâng cấp Flyway `V1 -> V2`, chặn lược đồ bẩn qua `Phase1BaselineValidator`, hoàn tác thủ công `U2` không lỗi `1553`, đếm câu lệnh `O(1) <= 3` SQL không cảnh báo `HHH000104`, kế hoạch `EXPLAIN`. |
| **Concurrency correctness tests** | `ConcurrencyCorrectnessTests` (`C01` đến `C13`) | `13 / 13` | Xuất phát đồng thời bằng `CountDownLatch` trên MySQL `8.4`: chống bán vượt kho (`C01`), chống double checkout (`C02`), hủy đơn hoàn kho đúng một lần (`C03`), đua xác nhận và hủy (`C04`), đua cập nhật Admin và checkout (`C05`, `C11`), mở bán lại món `INACTIVE` và chặn ghi đè metadata cũ (`C12`, `C13`), không khóa chết khi đảo thứ tự món (`C07`). |
| **Tổng bộ Maven Test Suite** | **14 lớp kiểm thử tự động** | **`123 / 123`** | **`0` thất bại, `0` lỗi, `0` bỏ qua.** |
| **Docker Compose E2E** | `scripts/test-endpoints.py` | **`211 / 211`** | Kiểm thử hộp đen toàn bộ 18 endpoint trên ngăn xếp Docker thực tế kèm dọn dẹp và đối soát lại tổng tồn kho, số dòng 7 bảng (`cleanupVerified = True`). |
| **Database Reset Harness** | `scripts/test_reset_database.py` | **`7 / 7`** | Đảm bảo công cụ `scripts/reset-database.py` mặc định chạy chế độ kiểm tra an toàn (dry-run) và từ chối mọi thao tác xóa trên cơ sở dữ liệu dùng chung (`starter`, `byteme`). |

Ghi chú phân biệt phạm vi: toàn bộ `123` bài test Maven và `211` phép kiểm tra Docker E2E xác minh tính đúng đắn chức năng, kiến trúc và đồng thời ngay tại môi trường cục bộ; trong khi đó bộ kịch bản `k6` (`B0` đến `B7`) đo lường thông lượng và độ trễ dưới tải đối chứng trên máy ảo đám mây Kaggle CPU. Tệp [`Phase1ConcurrencyProbe.java`](src/test/java/org/example/Phase1ConcurrencyProbe.java) được giữ nguyên làm bằng chứng tái hiện lỗi của Phase 1 và không chạy trong chu trình Maven mặc định nhờ hậu tố `*Probe`.

### 9.2. Lệnh chạy kiểm thử

**Chạy nhanh các bài Unit, WebMvc và ArchUnit (không cần bật Docker):**

```bash
# Linux / macOS (Bash):
./mvnw test -Dtest="!*IntegrationTest,!DatabaseDesignTests,!DatabaseMigrationAndQueryTests,!ConcurrencyCorrectnessTests"
```

```powershell
# Windows (PowerShell):
$env:MAVEN_BASEDIR = "."
.\mvnw.cmd test "-Dtest=!*IntegrationTest,!DatabaseDesignTests,!DatabaseMigrationAndQueryTests,!ConcurrencyCorrectnessTests"
```

**Chạy toàn bộ 123 bài kiểm thử Maven (yêu cầu Docker Engine đang hoạt động cho Testcontainers):**

```bash
# Linux / macOS (Bash):
./mvnw -B test
```

```powershell
# Windows (PowerShell):
$env:MAVEN_BASEDIR = "."
.\mvnw.cmd -B test
```

**Chạy bộ kiểm thử đầu cuối 211 kiểm tra (yêu cầu ngăn xếp Docker Compose đang chạy) và kiểm thử an toàn công cụ reset:**

```bash
python -X utf8 scripts/test-endpoints.py
python -X utf8 scripts/test_reset_database.py
```

---

## 10. Thực nghiệm hiệu năng trên Kaggle

Để so sánh khách quan giữa Phase 1 và Phase 2 trên cùng một cấu hình phần cứng cố định theo yêu cầu đề bài, hai bản đóng gói độc lập đã được thực thi tuần tự trong cùng một phiên Kaggle Cloud CPU (`tungbeng/byteme-phase-2-benchmark`, Version 1, hoàn tất lúc `2026-11-21T16:52:33Z`). Toàn bộ tệp dữ liệu gốc được lưu tại [`kaggle/results/phase2-final-kaggle/`](kaggle/results/phase2-final-kaggle/README.md).

### 10.1. Nguồn gốc phiên bản đóng gói (Artifact Provenance)

Cần phân biệt rõ các mốc mã nguồn và bản đóng gói JAR trong kho lưu trữ:

1. **Bản Phase 1 cơ sở dùng trong đối chứng Kaggle:** đóng gói từ thẻ `p1-frozen-for-phase2` (commit `510f6415b6af535ceec77213f0b0c7d5082123f7`), tệp `application-phase1.jar` có mã băm SHA-256 là `14ee56eadd1b0dcfb799ae2468d97618fb5184800c61f60097096093ba7141d3`.
2. **Bản Phase 2 dùng trong đợt đo Kaggle đã lưu:** đóng gói tại commit `155f97146565fff4924b51867ef90eae44804065`, tệp `application-phase2.jar` có mã băm SHA-256 là `2ac410953e9cde7c0236d9a14b28edb6cdd29abed64929582e19c05ba40993c0`. Toàn bộ bảng số liệu và biểu đồ Kaggle dưới đây phản ánh chính xác phiên bản này.
3. **Bản mã nguồn sau đợt hoàn thiện hợp đồng quản trị và bảo mật:** commit `c3f7ec2e57f54ca4a20cd257880e8c38845d635d` (bản đóng gói kiểm thử cục bộ trước đợt biên tập tài liệu hiện tại có SHA-256 `64942E26230A88CA046AB72A88A23048D522C717B3FD9726F2EAEC948F5A4661`), tiếp nối bởi các chỉnh sửa làm sạch mã nguồn và tài liệu hiện hành trên nhánh `TungBeng`. Các thay đổi sau mốc `155f971` không sửa đổi đường thực thi nóng của luồng đọc đơn hay đặt hàng, và dự án chưa chạy lại notebook Kaggle trên bản JAR mới.

### 10.2. Cấu hình môi trường đo và bảng tổng hợp `B0` đến `B7`

Theo [`kaggle_environment_manifest.json`](kaggle/results/phase2-final-kaggle/kaggle_environment_manifest.json), máy ảo Kaggle sử dụng `4 vCPU AMD EPYC 7B12` (2 nhân vật lý, 4 luồng), `31.35 GiB` RAM, Ubuntu `24.04.5 LTS`, OpenJDK `21.0.13.1` (`-Xms2g -Xmx6g`), MySQL `8.0.46` chạy cùng máy với JVM và `k6 v0.56.0`. Trong `application.yml`, ứng dụng giữ mặc định HikariCP `maximum-pool-size = 10`; riêng khi chạy kịch bản tải đối chứng trên Kaggle, biến môi trường `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50` được thiết lập cho cả hai pha cùng Tomcat `threads.max = 200` và `BCrypt cost = 10`.

| Kịch bản | P1 RPS | P2 RPS | P1 P50 (ms) | P2 P50 (ms) | P1 P95 (ms) | P2 P95 (ms) | P1 P99 (ms) | P2 P99 (ms) | P1 Fail % | P2 Fail % | Mã thoát k6 (P1 / P2) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **`B0` Historical Loop** | 138.52 | 138.30 | 578.31 | 653.85 | 6,235.48 | 6,186.77 | 7,672.54 | 7,592.77 | 0.00% | 0.00% | `99 / 99` |
| **`B1` Menu Read** | 1,488.72 | 1,407.51 | 18.28 | 21.44 | 102.24 | 113.55 | 159.91 | 192.71 | 0.00% | 0.00% | `99 / 99` |
| **`B2` Search Read** | 1,448.72 | 1,420.40 | 6.84 | 7.01 | 45.71 | 49.91 | 70.51 | 73.33 | 0.00% | 0.00% | `0 / 0` |
| **`B3` Auth Token** | 29.33 | 29.28 | 147.22 | 146.74 | 421.03 | 421.71 | 460.96 | 474.88 | 0.00% | 0.00% | `0 / 0` |
| **`B4` Cart Ops** | 625.71 | 274.23 | 20.17 | 54.09 | 55.02 | 397.10 | 74.03 | 470.90 | 0.01% | 0.00% | `0 / 99` |
| **`B5` Order List** | 626.73 | 657.11 | 11.19 | 9.92 | 67.65 | 54.58 | 94.66 | 83.23 | 0.00% | 0.00% | `0 / 0` |
| **`B6` Checkout Race** | 154.69 | 118.24 | 10.75 | 25.48 | 28.14 | 70.94 | 34.95 | 89.97 | 47.89% | 47.18% | `0 / 0` |
| **`B7` Mixed Workload** | 514.91 | 504.10 | 55.30 | 57.73 | 347.55 | 424.33 | 1,708.81 | 1,632.43 | 0.00% | 0.00% | `0 / 0` |

*Ghi chú tỷ lệ `Fail %` ở `B6`: công cụ `k6` mặc định tính mọi mã phản hồi HTTP `>= 400` vào `http_req_failed`. Trong kịch bản `B6` (gồm 1 yêu cầu thêm giỏ `200` đi kèm 1 yêu cầu đặt hàng cho mỗi vòng lặp), khi 275 đơn vị tồn kho bán hết sớm, các yêu cầu đặt hàng tiếp theo nhận mã nghiệp vụ hợp lệ `409 INSUFFICIENT_STOCK` nên tỷ lệ phản hồi `4xx` xấp xỉ một nửa tổng số yêu cầu ở cả hai pha.*

### 10.3. Biểu đồ thông lượng (Throughput RPS)

![So sánh thông lượng RPS giữa Phase 1 và Phase 2 trên Kaggle CPU](kaggle/results/phase2-final-kaggle/rps_comparison.png)

*Hình 4: Thông lượng trung bình đạt được tính bằng số yêu cầu mỗi giây (RPS) trên 8 kịch bản từ `B0` đến `B7`. Nguồn dữ liệu: `kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json` và `kaggle_comparison.csv`. Phiên bản đo: `application-phase1.jar` (`14ee56ea...`) đối chiếu với `application-phase2.jar` tại commit `155f971` (`2ac41095...`).*

Nhận xét kỹ thuật từ biểu đồ thông lượng:

- Các kịch bản đọc công khai (`B1`, `B2`), xác thực (`B3`) và tải hỗn hợp (`B7`: 60% xem thực đơn, 15% tìm kiếm, 10% giỏ hàng, 10% xem đơn, 5% đăng nhập) duy trì mức thông lượng ổn định giữa hai pha. Mức chênh lệch nhỏ trên `B1` (`1,488.72` so với `1,407.51` RPS) và `B7` (`514.91` so với `504.10` RPS) nằm trong biên độ dao động của máy ảo dùng chung và chi phí bộ lọc truy vết.
- Kịch bản `B3` đạt trần vật lý `29.33` RPS (Phase 1) và `29.28` RPS (Phase 2) do phép băm mật khẩu `BCrypt cost = 10` chiếm trọn năng lực tính toán của 4 vCPU. Dự án giữ nguyên độ khó mật mã này để không đánh đổi an toàn thông tin lấy điểm số hiệu năng.
- Kịch bản `B5` (`GET /api/orders`) là điểm cải thiện hiệu năng trực tiếp nhờ loại bỏ truy vấn `N+1`: thông lượng tăng từ `626.73` RPS lên `657.11` RPS (`+4.8%`).
- Ngược lại, kịch bản `B4` giảm thông lượng rõ rệt từ `625.71` RPS xuống `274.23` RPS do cơ chế khóa tuần tự tài khoản người dùng (phân tích chi tiết ở mục 10.4).

### 10.4. Biểu đồ độ trễ phân vị P95 và P99

![So sánh độ trễ đuôi P95 và P99 giữa Phase 1 và Phase 2 trên Kaggle CPU](kaggle/results/phase2-final-kaggle/p95_p99_latency_comparison.png)

*Hình 5: Độ trễ phản hồi HTTP ở phân vị thứ 95 và thứ 99 (đơn vị: mili-giây, `ms`) cho nhóm `B1` đến `B7` (bên trái) và phân bố `P50`, `P95`, `P99` của kịch bản lịch sử `B0` ở mức 500 người dùng ảo (bên phải). Nguồn dữ liệu: `kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json`. Phiên bản đo: commit `155f971` (`2ac41095...`).*

Phân tích chi tiết các kịch bản trọng điểm và ngưỡng độ trễ:

- **Đánh đổi khóa tuần tự tại `B4` (`Cart Ops`):** Ở Phase 1, `B4` đạt `625.71` RPS và `P95 = 55.02 ms` vì các luồng sửa giỏ hàng chạy tự do không khóa, nhưng phát sinh `3` lỗi `Duplicate entry` trên khóa duy nhất `cart_items.uq_cart_items_cart_food` (ngoài ra kiểm thử `C10` đã chứng minh mất cập nhật số lượng). Ở Phase 2 (mốc `155f971`), thông lượng giảm còn `274.23` RPS và `P95` tăng lên `397.10 ms` (vượt ngưỡng `p(95) < 300 ms` trong `b4_cart.js`, trả mã thoát k6 `99`), đổi lại toàn bộ `16,535` yêu cầu đạt `0` lỗi trùng khóa và `100%` checks hợp lệ. Nguyên nhân trực tiếp là kịch bản `b4_cart.js` cho tới 100 người dùng ảo xoay vòng trên đúng 3 tài khoản mẫu (`an`, `binh`, `chi`), khiến trung bình hơn 30 luồng đồng thời phải xếp hàng chờ khóa dòng `users` của cùng một tài khoản.
- **Ngưỡng chưa đạt tại `B0` và `B1` trên Kaggle:** Trạng thái `KernelWorkerStatus.COMPLETE` của notebook Kaggle chỉ phản ánh phiên đo đã chạy hết quy trình mà không sập tiến trình, không đồng nghĩa mọi kịch bản đều vượt qua ngưỡng `thresholds` của k6. Cụ thể:
  - Ở `B0` (500 VUs, trong đó 25% lưu lượng gọi `POST /api/auth/token` chạy `BCrypt cost = 10`), hàng đợi CPU khiến `P95` lên tới `6,235.48 ms` (Phase 1) và `6,186.77 ms` (Phase 2), cùng vượt xa ngưỡng `p(95) < 500 ms` và `p(99) < 1,200 ms` (`k6_exit_code = 99`, `0%` lỗi HTTP).
  - Ở `B1` (300 VUs đọc thực đơn liên tục trên cùng máy chủ 4 vCPU vừa chạy MySQL, JVM và k6), cả hai pha đều ghi nhận `0%` lỗi nhưng `P95` đạt `102.24 ms` (Phase 1) và `113.55 ms` (Phase 2), vượt nhẹ qua ngưỡng nghiêm ngặt `p(95) < 100 ms` (`k6_exit_code = 99`).

### 10.5. Biểu đồ loại bỏ truy vấn `N+1` (`B5`) và bảo toàn tồn kho Checkout (`B6`)

![Số câu lệnh SQL trên B5 và phân rã kết quả Checkout trên B6 tại Kaggle CPU](kaggle/results/phase2-final-kaggle/b6_status_and_b5_sql.png)

*Hình 6: Số lượng câu lệnh MySQL trung bình trên mỗi yêu cầu `GET /api/orders` trả về 5 đơn hàng trong `B5` (bên trái, đơn vị: `Statements / Request`) và phân bố mã trạng thái phản hồi HTTP của cuộc đua đặt hàng `B6` trong 40 giây với 20 VUs (bên phải, đơn vị: số lượng phản hồi). Nguồn dữ liệu: `kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json`. Phiên bản đo: commit `155f971` (`2ac41095...`).*

Phân tích thực chứng trên `B5` và `B6`:

- **Hiệu quả của truy vấn hai giai đoạn ở `B5`:** Đo kiểm trên 20 yêu cầu sau khởi động ấm cho thấy số câu lệnh `SELECT` thực tế mỗi request (`Net Com_select`) giảm từ `7.0` xuống cố định `3.0` (`-57.1%`), kéo tổng số câu lệnh giao thức MySQL (`Net Questions`) từ `12.0` xuống `8.0`. Việc cắt bỏ các vòng truy vấn phụ theo từng đơn giúp `P95` của `B5` giảm từ `67.65 ms` xuống `54.58 ms` (`-19.3%`), `P99` giảm từ `94.66 ms` xuống `83.23 ms` (`-12.1%`) và thông lượng tăng từ `626.73` lên `657.11` RPS, trong khi cả 5 phép kiểm toán phân trang và quyền sở hữu dữ liệu đều đạt tuyệt đối.
- **Bảo toàn tồn kho và loại bỏ lỗi máy chủ ở `B6`:** Kịch bản `b6_checkout.js` cho 20 VUs dùng 3 tài khoản khách hàng liên tục thêm giỏ và chốt đơn ngẫu nhiên trên 5 món ăn (`id` từ `14` đến `18`, tổng tồn kho ban đầu `80 + 30 + 45 + 70 + 50 = 275` đơn vị):
  - **Sản lượng đơn hợp lệ:** Cả Phase 1 và Phase 2 đều tạo thành công đúng `133` đơn hàng (`201 Created`, tương đương `~3.28` đơn hợp lệ mỗi giây, nâng tổng số đơn từ `8` đơn mẫu lên `141`).
  - **Sai lệch tồn kho ở Phase 1 so với bảo toàn ở Phase 2:** Kiểm toán trực tiếp cơ sở dữ liệu sau khi chạy cho thấy Phase 1 vi phạm bảo toàn tồn kho (`inventory_conserved = false`): tổng lượng tồn còn lại cộng lượng đã bán trong đơn mới của 5 món lên tới `283` so với `275` đơn vị gốc (bán lố `+8` đơn vị trên các món `15`, `16`, `17`, `18`, trong đó món `15` có tồn đầu `30` nhưng bán `32`). Ngược lại, Phase 2 bảo toàn chính xác `275 / 275` đơn vị trên từng món (`14: 55 + 25 = 80`, `15: 0 + 30 = 30`, `16: 13 + 32 = 45`, `17: 49 + 21 = 70`, `18: 23 + 27 = 50`) và giảm phản hồi `400 EMPTY_CART` do đan xen luồng từ `2` về `0`. Chi phí xếp hàng khóa dòng phản ánh minh bạch qua `Innodb_row_lock_time` tăng từ `5,404 ms` lên `83,442 ms` (`P95` từ `28.14 ms` lên `70.94 ms`).
  - **Phân biệt chính xác lỗi HTTP `5xx`, ngoại lệ khóa lạc quan và MySQL Deadlock:** Trong lần đo Kaggle `B6`, Phase 1 phát sinh `7` phản hồi HTTP `5xx` còn Phase 2 đạt `0` phản hồi `5xx`. Lưu ý quan trọng khi đọc tệp JSON thô: biến đếm tùy chỉnh trong `b6_checkout.js` từng được đặt tên là `checkout_deadlocks` (`checkout_deadlocks_5xx`), nhưng mã kịch bản thực tế cộng tất cả phản hồi có `status >= 500` vào biến đếm này. Đối chiếu nhật ký `server_phase1.log` xác nhận `7` lỗi HTTP `500` trên Kaggle của Phase 1 xuất phát từ ngoại lệ `ObjectOptimisticLockingFailureException` (bọc `StaleObjectStateException` của Hibernate trên thực thể `CartItem` khi nhiều giao dịch cùng gọi `clearCart()` xóa dòng giỏ hàng đã bị luồng khác xóa trước đó mà chưa được `GlobalErrors` ánh xạ), không phải MySQL InnoDB Deadlock mã `1213`. Ba khái niệm này cần được tách bạch rõ:
    1. *MySQL Deadlock (`SQL Error 1213`):* chu trình khóa vòng tròn bị InnoDB phát hiện và hủy giao dịch tại tầng cơ sở dữ liệu (từng xuất hiện ở `C01 Part B`, `C02`, `C07` và 1 lần trong bản đo `B6` cục bộ của Phase 1; sang Phase 2 được ngăn chặn trên luồng ứng dụng nhờ thứ tự khóa `foodId ASC` + khóa neo `users`, đồng thời được ánh xạ về `409 CONCURRENT_UPDATE` nếu phát sinh).
    2. *Optimistic Locking / Stale State Exception:* xung đột trạng thái thực thể trong Hibernate khi số dòng bị tác động không khớp kỳ vọng hoặc lệch `@Version` (nguyên nhân thực sự của 7 lỗi trong `B6` Kaggle Phase 1 trên `CartItem`; sang Phase 2 được triệt tiêu trên giỏ hàng nhờ khóa tuần tự `users` và được ánh xạ về `409 CONCURRENCY_CONFLICT`).
    3. *HTTP `5xx` (`500 INTERNAL_ERROR`):* mã lỗi máy chủ trả về cho trình khách khi ngoại lệ tầng dữ liệu không được bắt và chuyển đổi hợp lệ ở tầng điều khiển.

---

## 11. Hạn chế hiện tại và hướng phát triển

### 11.1. Các giới hạn kỹ thuật đã xác minh

1. **Nghẽn xếp hàng trên cùng một tài khoản ở kịch bản `B4`:** Việc khóa dòng `users` ở đầu giao dịch ghi giỏ hàng bảo đảm không mất cập nhật nhưng làm tăng độ trễ khi hàng chục yêu cầu đồng thời sửa chung một giỏ hàng (`P95 = 397.10 ms` trên Kaggle, vượt ngưỡng `300 ms`).
2. **Ngưỡng độ trễ `B0` và `B1` trên máy ảo 4 vCPU của Kaggle:** Cả hai pha chưa đạt ngưỡng `p(95) < 500 ms` ở `B0` (do bão hòa CPU bởi `BCrypt cost = 10` ở mức 500 VUs) và vượt nhẹ ngưỡng `p(95) < 100 ms` ở `B1` (`113.55 ms` ở 300 VUs khi ứng dụng, MySQL và công cụ tạo tải chia sẻ chung 4 vCPU).
3. **Chưa triển khai `Idempotency-Key` cho `POST /api/orders`:** Theo `ADR-004`, nếu trình khách gặp đứt kết nối mạng sau khi máy chủ đã commit đơn hàng, lần gửi lại khi giỏ đang trống sẽ nhận `400 EMPTY_CART` thay vì nhận lại bản sao `201 Created` của đơn vừa tạo; nếu người dùng kịp thêm món mới trước khi gửi lại thì một đơn mới sẽ được tạo. Trình khách hiện phải đối soát qua `GET /api/orders`.
4. **Độ trễ cập nhật số liệu Kaggle sau các bản vá cuối:** Bộ kết quả Kaggle lưu trong kho thuộc bản JAR tại commit `155f971`, chưa thực hiện đo lại trên bản đóng gói sau commit `c3f7ec2` và đợt tinh chỉnh mã nguồn hiện tại.
5. **Giới hạn triển khai đơn tiến trình và tìm kiếm chuỗi con:** `LoginRateLimiter` lưu trữ trạng thái trong bộ nhớ RAM của một JVM và dựa trên `remoteAddr` trực tiếp; truy vấn `GET /api/foods/search` sử dụng `LOWER(...) LIKE '%keyword%'` nên chỉ mục B-tree chỉ giúp lọc theo `status` và `category_id` trước khi quét biểu thức chuỗi con; trang HTML của Swagger UI chưa cấu hình chính sách `Content-Security-Policy` riêng (theo [`docs/security-report.md`](docs/security-report.md)).

### 11.2. Hướng phát triển tiếp theo

- Thiết kế bảng `idempotency_records` gắn khóa duy nhất `(user_id, idempotency_key)` kèm mã băm nội dung yêu cầu và thời gian hết hạn để hỗ trợ hoàn trả idempotent cho `POST /api/orders`.
- Giảm thời gian giữ khóa giỏ hàng bằng các câu lệnh `INSERT ... ON DUPLICATE KEY UPDATE` nguyên tử trên `cart_items` cho luồng cộng dồn số lượng đơn giản, chỉ giữ khóa neo `users` tại bước khởi tạo giỏ lần đầu và bước checkout.
- Bổ sung chỉ mục toàn văn (`FULLTEXT` với bộ tách từ `ngram`) hoặc bộ nhớ đệm danh mục có cơ chế vô hiệu hóa theo phiên bản `Food.version` nếu quy mô thực đơn mở rộng lớn.
- Tách bộ giới hạn tần suất sang kho lưu trữ dùng chung và tắt hoặc giới hạn quyền truy cập Swagger UI kèm header `Content-Security-Policy` khi triển khai ra môi trường mạng công cộng.

---

## 12. Cấu trúc repository

```text
.
├── compose.yaml                     # Cấu hình Docker Compose (MySQL 8.4 và Backend)
├── Dockerfile                       # Quy trình đóng gói đa giai đoạn JDK 21 sang JRE 21 non-root
├── pom.xml                          # Khai báo phụ thuộc Maven và cấu hình biên dịch
├── docs/
│   ├── 2026.md                      # Đề bài gốc của học phần (Pha 1 và Pha 2)
│   ├── Project KTPM.md              # Đặc tả 18 ca sử dụng nghiệp vụ
│   ├── architecture-single-restaurant.md
│   ├── database-design.md
│   ├── security-report.md           # Báo cáo đánh giá bảo mật OWASP ZAP và BOLA
│   └── phase2/                      # Hồ sơ thiết kế, ADR, báo cáo triển khai, kiểm thử và đối chứng
│       ├── adr/                     # Bộ quyết định kiến trúc ADR-001 đến ADR-004
│       ├── benchmarks-local/        # Kết quả đo tải đối chứng tại môi trường cục bộ
│       └── migrations/              # Kịch bản kiểm tra và hoàn tác thủ công U2 cho MySQL 8.4
├── kaggle/
│   ├── dataset/                     # Bản sao schema/seed lịch sử (artifact JAR tạo động bị gitignore)
│   ├── results/
│   │   ├── phase1-baseline/         # Kết quả đo tải lịch sử của Phase 1
│   │   └── phase2-final-kaggle/     # Dữ liệu JSON/CSV, log k6 và 3 biểu đồ đối chứng Phase 1 vs Phase 2
│   └── script/                      # Notebook tự động hóa Kaggle và 8 kịch bản k6 (B0 đến B7)
├── scripts/                         # Tiện ích sinh khóa RSA, kiểm thử E2E, đo N+1 và reset CSDL test
├── src/
│   ├── main/
│   │   ├── java/org/example/
│   │   │   ├── common/              # ApiError, BusinessException, CurrentUser, GlobalErrors
│   │   │   ├── config/              # SecurityConfiguration (chuỗi lọc Spring Security)
│   │   │   ├── controller/          # AuthController, FoodController, CartController, OrderController
│   │   │   ├── dto/                 # Các Java record biểu diễn dữ liệu yêu cầu và phản hồi
│   │   │   ├── entity/              # Các thực thể JPA (Food, Order, CartItem có @Version) và enum
│   │   │   ├── platform/            # Xác thực RSA/BCrypt, rate limit, Flyway guard, CorrelationIdFilter
│   │   │   ├── repository/          # Spring Data JPA, cập nhật nguyên tử Custom/Impl và đồng bộ L1
│   │   │   ├── service/             # Nghiệp vụ cốt lõi và quản lý ranh giới @Transactional
│   │   │   └── shared/api/          # AuthenticatedUser và Role dùng chung
│   │   └── resources/
│   │       ├── application.yml      # Cấu hình runtime, Flyway, Jackson và giới hạn xác thực
│   │       ├── db/                  # schema.sql, seed.sql và thư mục migration (V1, V2)
│   │       └── static/openapi.yaml  # Đặc tả hợp đồng OpenAPI 3.0.3 đầy đủ cho 18 endpoint
│   └── test/java/org/example/       # 14 lớp kiểm thử tự động (Unit, WebMvc, ArchUnit, Testcontainers)
└── zap/                             # Dữ liệu kết quả quét bảo mật tự động OWASP ZAP và BOLA
```

---

## 13. Tài liệu tham khảo trong repository

- **Hợp đồng API và đặc tả nền tảng:**
  - [Đặc tả OpenAPI 3.0.3 (`openapi.yaml`)](src/main/resources/static/openapi.yaml)
  - [Kiến trúc hệ thống một nhà hàng (Phase 1)](docs/architecture-single-restaurant.md)
  - [Thiết kế cơ sở dữ liệu (Phase 1)](docs/database-design.md)
  - [Đặc tả 18 ca sử dụng nghiệp vụ (`Project KTPM.md`)](<docs/Project KTPM.md>)
  - [Báo cáo đánh giá bảo mật OWASP ZAP và BOLA](docs/security-report.md)
- **Quyết định kiến trúc Phase 2 (ADR):**
  - [ADR-001: Giao thức đồng thời, khóa dữ liệu và ranh giới giao dịch](docs/phase2/adr/ADR-001-concurrency-and-transaction-protocol.md)
  - [ADR-002: Hợp đồng cập nhật món ăn và kiểm soát tồn kho của Admin (`ETag` / `If-Match`)](docs/phase2/adr/ADR-002-admin-food-inventory-contract.md)
  - [ADR-003: Chiến lược Flyway migration, ràng buộc dữ liệu và tối ưu đường đọc](docs/phase2/adr/ADR-003-flyway-migration-and-read-optimization.md)
  - [ADR-004: Phạm vi trì hoãn (`Idempotency-Key`) và chính sách cấu hình runtime](docs/phase2/adr/ADR-004-deferred-scope-and-runtime-policy.md)
- **Báo cáo triển khai, kiểm thử, thực nghiệm và nghiệm thu Phase 2:**
  - [Danh mục tổng hợp tài liệu kỹ thuật Phase 2](docs/phase2/README.md)
  - [Báo cáo triển khai kỹ thuật Phase 2](docs/phase2/PHASE2_IMPLEMENTATION_REPORT.md)
  - [Báo cáo kiểm thử và xác minh chất lượng Phase 2](docs/phase2/PHASE2_TEST_REPORT.md)
  - [Báo cáo đối chiếu thực nghiệm Phase 1 và Phase 2 (Local và Kaggle)](docs/phase2/PHASE1_VS_PHASE2_COMPARISON.md)
  - [Kết quả và phân tích chi tiết benchmark trên Kaggle CPU](kaggle/results/phase2-final-kaggle/README.md)
  - [Hướng dẫn tái lập gói dataset và notebook Kaggle](kaggle/script/README.md)
  - [Kịch bản kiểm tra tiền điều kiện và hoàn tác thủ công `U2`](docs/phase2/migrations/U2__phase2_rollback_manual.sql)
  - [Báo cáo tổng hợp học thuật Phase 1 và Phase 2](docs/phase2/ByteMe_Phase1_Phase2_Final_Report.md)
  - [Báo cáo hoàn thiện phát hành cuối (`FINAL_RELEASE_REPORT.md`)](docs/phase2/FINAL_RELEASE_REPORT.md)
  - [Danh mục kiểm tra phát hành (`FINAL_RELEASE_CHECKLIST.md`)](docs/phase2/FINAL_RELEASE_CHECKLIST.md)
