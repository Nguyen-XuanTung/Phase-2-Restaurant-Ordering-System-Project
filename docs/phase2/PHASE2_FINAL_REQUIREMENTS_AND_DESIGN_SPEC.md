# ByteMe Phase 2 — Final Requirements & System Design Specification

> **Tài liệu Kỹ thuật:** Đặc Tả Yêu Cầu và Thiết Kế Kiến Trúc Pha 2  
> **Dự án:** ByteMe — Restaurant Ordering System Backend  
> **Repository:** `Nguyen-XuanTung/Phase-2-Restaurant-Ordering-System-Project`  
> **Nhánh Phát Triển:** `TungBeng`  
> **Baseline Commit SHA:** `510f6415b6af535ceec77213f0b0c7d5082123f7` (`p1-frozen-for-phase2`)  
> **Mục Đích:** Phân tích toàn diện hiện trạng Pha 1 và thiết lập bản đặc tả chi tiết, rõ ràng, có căn cứ thực nghiệm để đội ngũ kỹ sư phần mềm đọc, hiểu, lập kế hoạch và triển khai ở giai đoạn tiếp theo mà không bị mơ hồ.  
> **Nguyên Tắc Cốt Lõi:** Phân tích và Thiết kế Kiến trúc (Design & Specification Only) — **Tuyệt đối KHÔNG triển khai code** trong phiên làm việc này.

---

## MỤC LỤC TÀI LIỆU

1. [Executive Summary](#1-executive-summary)
2. [Phạm Vi & Mục Tiêu Dự Án Pha 2](#2-phạm-vi--mục-tiêu-dự-án-pha-2)
3. [Kiểm Toán Hiện Trạng Chức Năng Pha 1 (Functional Inventory)](#3-kiểm-toán-hiện-trạng-chức-năng-pha-1-functional-inventory)
4. [Đánh Giá Kiến Trúc Pha 1 (Architecture Assessment)](#4-đánh-giá-kiến-trúc-pha-1-architecture-assessment)
5. [Phân Tích Vấn Đề Trọng Yếu & Bằng Chứng (Verified Problems & Limitations)](#5-phân-tích-vấn-đề-trọng-yếu--bằng-chứng-verified-problems--limitations)
6. [Khoảng Trống Yêu Cầu (Requirements Gap Analysis)](#6-khoảng-trống-yêu-cầu-requirements-gap-analysis)
7. [Đặc Tả Yêu Cầu Chức Năng Pha 2 (Functional Specifications)](#7-đặc-tả-yêu-cầu-chức-năng-pha-2-functional-specifications)
8. [Đặc Tả Yêu Cầu Phi Chức Năng (Non-Functional Specifications)](#8-đặc-tả-yêu-cầu-phi-chức-năng-non-functional-specifications)
9. [Các Phương Án Kiến Trúc Khả Thi & Trade-offs (Architecture Alternatives)](#9-các-phương-án-kiến-trúc-khả-thi--trade-offs-architecture-alternatives)
10. [Kiến Trúc Mục Tiêu Đề Xuất (Recommended Target Architecture)](#10-kiến-trúc-mục-tiêu-đề-xuất-recommended-target-architecture)
11. [Đặc Tả Thay Đổi Database Schema & API Contract](#11-đặc-tả-thay-đổi-database-schema--api-contract)
12. [Đặc Tả Giao Dịch & Kiểm Soát Đồng Thời (Concurrency & Transaction Spec)](#12-đặc-tả-giao-dịch--kiểm-soát-đồng-thời-concurrency--transaction-spec)
13. [Đặc Tả Bảo Mật & Khả Năng Quan Sát (Security & Observability Spec)](#13-đặc-tả-bảo-mật--khả-năng-quan-sát-security--observability-spec)
14. [Chiến Lược Kiểm Thử (Testing Strategy)](#14-chiến-lược-kiểm-thử-testing-strategy)
15. [Kế Hoạch Triển Khai Chi Tiết (Implementation Backlog)](#15-kế-hoạch-triển-khai-chi-tiết-implementation-backlog)
16. [Sơ Đồ Phụ Thuộc (Dependency Graph)](#16-sơ-đồ-phụ-thuộc-dependency-graph)
17. [Tiêu Chí Nghiệm Thu & Định Nghĩa Hoàn Thành (Acceptance Criteria & DoD)](#17-tiêu-chí-nghiệm-thu--định-nghĩa-hoàn-thành-acceptance-criteria--dod)
18. [Quản Trị Rủi Ro & Biện Pháp Giảm Thiểu (Risk Register & Mitigation)](#18-quản-trị-rủi-ro--biện-pháp-giảm-thiểu-risk-register--mitigation)
19. [Hạng Mục Hoãn Lại & Ngoài Phạm Vi (Deferred & Out-of-Scope Items)](#19-hạng-mục-hoãn-lại--ngoài-phạm-vi-deferred--out-of-scope-items)
20. [Checklist Bàn Giao Cho Kỹ Sư Phát Triển (Developer Handoff Checklist)](#20-checklist-bàn-giao-cho-kỹ-sư-phát-triển-developer-handoff-checklist)
21. [Kế Hoạch Benchmark Kaggle Sau Triển Khai (Post-Implementation Benchmark Plan)](#21-kế-hoạch-benchmark-kaggle-sau-triển-khai-post-implementation-benchmark-plan)
22. [Ma Trận Truy Vết Toàn Diện (Traceability Matrix)](#22-ma-trận-truy-vết-toàn-diện-traceability-matrix)

---

## 1. EXECUTIVE SUMMARY

ByteMe là hệ thống phần mềm quản lý đặt món ăn cho nhà hàng (Restaurant Ordering System Backend), được phát triển trên nền tảng Java 21, Spring Boot 3.5.16 và cơ sở dữ liệu quan hệ MySQL 8.4 LTS.

Giai đoạn Pha 1 đã xây dựng thành công bộ khung chức năng cốt lõi (18 REST APIs) bao gồm xác thực phân quyền JWT, quản lý danh mục món ăn, giỏ hàng người dùng và quy trình đặt hàng/hủy đơn. Hệ thống đạt độ bao phủ kiểm thử cơ sở vững chắc với 90/90 bài kiểm thử Surefire tự động (Unit test, WebMvc test và MySQL Testcontainers integration test) vượt qua thành công trên môi trường đóng băng `p1-frozen-for-phase2`.

Tuy nhiên, các đợt kiểm toán mã nguồn tĩnh và nghiên cứu thực nghiệm độc lập tại các nhiệm vụ P2-00 đến P2-03 đã xác định rõ hai nhóm khiếm khuyết mang tính sống còn của Pha 1:
1. **Khiếm khuyết Tính Đúng Đắn Dưới Tải Đồng Thời (Concurrency Correctness)**: Cơ chế kiểm tra tồn kho bằng mã Java trong bộ nhớ (Check-then-Act) không có khóa bảo vệ hoặc phiên bản dòng (`@Version`), dẫn đến hiện tượng bán vượt tồn kho (Overselling), mất mát cập nhật giỏ hàng (Lost Update), tranh chấp chuyển đổi trạng thái đơn hàng (State Machine Race) và Deadlock chu trình do nâng cấp khóa ngoại (InnoDB Foreign Key S-Lock to X-Lock upgrade).
2. **Điểm Nghẽn Hiệu Năng & Tài Nguyên (Performance & Resource Bottlenecks)**: Phép tính băm mật khẩu BCrypt cost 10 thực thi đồng bộ trên luồng xử lý web làm cạn kiệt CPU; vấn nạn N+1 Query trên danh sách đơn hàng khuếch đại 1 HTTP request thành 16–22 câu lệnh SQL; truy vấn tìm kiếm `LIKE '%...%'` gây Full Table Scan; và cấu hình lệch pha giữa Tomcat (200 threads) và HikariCP (50 connections) tiềm ẩn nguy cơ timeout kết nối.

Mục tiêu của Pha 2 là nâng cấp hệ thống trở thành **"Performance- and Concurrency-Improved Layered Monolith"**. Dự án giữ vững kiến trúc đơn khối phân tầng (Monolith), không phân rã Microservices, không bổ sung công nghệ phân tán phức tạp khi chưa có bằng chứng thực nghiệm rõ ràng. Mọi cải tiến tập trung giải quyết triệt để tính đúng đắn giao dịch, tối ưu hóa truy vấn dữ liệu và thiết lập tiêu chuẩn đo lường định lượng minh bạch.

---

## 2. PHẠM VI & MỤC TIÊU DỰ ÁN PHA 2

### 2.1. Mục Tiêu Dự Án
1. **Bảo toàn Bất biến Nghiệp vụ (Business Invariants)**: Đảm bảo tồn kho không bao giờ bị âm, không bán vượt số lượng thực tế, hoàn kho đúng một lần duy nhất khi hủy đơn, và không mất mát dữ liệu giỏ hàng dưới mọi mức độ đồng thời.
2. **Triệt tiêu Deadlock & Lỗi 500 Unhandled**: Chuẩn hóa thứ tự khóa tài nguyên và xử lý xung đột khóa có kiểm soát, chuyển đổi lỗi cơ sở dữ liệu thành phản hồi nghiệp vụ chuẩn xác (HTTP 409 Conflict).
3. **Tối ưu Hóa Đường Đọc Dữ Liệu (Read Path Optimization)**: Khắc phục triệt để vấn nạn N+1 Query trên danh sách đơn hàng, giảm số lượng truy vấn SQL từ $1 + N$ về đúng 1 câu lệnh duy nhất.
4. **Giữ Vững Tương Thích Ngược (Backward Compatibility)**: Duy trì nguyên vẹn 18 hợp đồng REST API, cấu trúc DTO và quy tắc phân quyền hiện hữu, đảm bảo 90/90 kiểm thử hồi quy của Pha 1 tiếp tục pass 100%.

### 2.2. Phân Định Phạm Vi (Scope Boundaries)

```mermaid
graph TD
    subgraph MUST_HAVE["BẮT BUỘC (MUST HAVE - P0)"]
        M1["Bảo toàn tồn kho & Chống Overselling"]
        M2["Atomicity trong Hủy đơn & Hoàn kho"]
        M3["Chống Lost Update Giỏ hàng"]
        M4["Chuẩn hóa Lock Ordering & Triệt tiêu Deadlock 1213"]
        M5["Xử lý lỗi Concurrency chuẩn (HTTP 409)"]
        M6["Bộ kiểm thử Concurrency tự động (C01-C10)"]
    end

    subgraph SHOULD_HAVE["NÊN CÓ (SHOULD HAVE - P1)"]
        S1["Triệt tiêu N+1 Query trên GET /api/orders"]
        S2["Tối ưu Index & EXPLAIN truy vấn Search"]
        S3["Ràng buộc toàn vẹn CSDL (CHECK constraints)"]
        S4["Cân đối Runtime Pool (Tomcat vs HikariCP)"]
    end

    subgraph COULD_HAVE["CÓ THỂ XEM XÉT (COULD HAVE - P2)"]
        C1["Xử lý Idempotency-Key cho Checkout"]
        C2["Selective Caching (Caffeine) nếu có lợi"]
        C3["Phân tách Thread Pool cho tác vụ nặng"]
    end

    subgraph OUT_OF_SCOPE["NGOÀI PHẠM VI (OUT OF SCOPE)"]
        O1["Microservices Architecture"]
        O2["Message Broker (Kafka, RabbitMQ)"]
        O3["Redis Distributed Cache / Session"]
        O4["Full CQRS / Event Sourcing"]
        O5["Tích hợp Cổng Thanh Toán Thực tế"]
        O6["Xây dựng Giao diện Web/Mobile Frontend"]
    end

    MUST_HAVE --> SHOULD_HAVE
    SHOULD_HAVE -.-> COULD_HAVE
```

---

## 3. KIỂM TOÁN HIỆN TRẠNG CHỨC NĂNG PHA 1 (FUNCTIONAL INVENTORY)

Pha 1 đã hiện thực hóa 18 use cases thông qua 4 Controller chính. Bảng kiểm toán dưới đây xác nhận chi tiết từng endpoint:

| Mã UC | HTTP Method & URI | Phân Quyền | Chức Năng Nghiệp Vụ | Tình Trạng Mã Nguồn Pha 1 | Đánh Giá Hạn Chế |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **UC01** | `POST /api/auth/register` | Public | Đăng ký tài khoản khách hàng | `UserController.register()` | Thiếu xác thực độ mạnh mật khẩu phức tạp; không có xác thực email/SĐT. |
| **UC02** | `POST /api/auth/token` | Public | Xác thực đăng nhập & cấp JWT | `UserController.token()` | BCrypt chạy đồng bộ gây nghẽn CPU; Rate limiter dùng `synchronized` Map in-memory. |
| **UC03** | `GET /api/foods` | Public | Xem danh sách món ăn, lọc category | `FoodController.list()` | Đạt hiệu năng đọc tốt (>2,100 RPS local); trả về mảng 17 món active. |
| **UC04** | `GET /api/foods/{id}` | Public | Xem thông tin chi tiết một món ăn | `FoodController.get()` | Ổn định; trả về 404 NOT_FOUND nếu id không tồn tại. |
| **UC05** | `GET /api/foods/search` | Public | Tìm kiếm món ăn theo từ khóa/category | `FoodController.search()` | Truy vấn `LIKE '%keyword%'` gây Full Table Scan trên tập dữ liệu lớn. |
| **UC06** | `POST /api/foods` | `ADMIN` | Tạo món ăn mới vào thực đơn | `FoodController.create()` | Kiểm tra trùng tên món; yêu cầu categoryId hợp lệ. |
| **UC07** | `PUT /api/foods/{id}` | `ADMIN` | Cập nhật thông tin món ăn/tồn kho | `FoodController.update()` | **Thiếu concurrency guard**: Admin gán đè `stockQuantity` tuyệt đối làm mất tồn kho khách vừa mua. |
| **UC08** | `DELETE /api/foods/{id}` | `ADMIN` | Ngừng bán món ăn (Soft-delete) | `FoodController.delete()` | Chuyển `status = INACTIVE`; không xóa vật lý khỏi database. |
| **UC09** | `GET /api/cart` | `CUSTOMER` | Xem giỏ hàng của khách hiện tại | `CartController.getCart()` | Tự động tạo giỏ hàng rỗng nếu chưa tồn tại. |
| **UC10** | `POST /api/cart/items` | `CUSTOMER` | Thêm món ăn vào giỏ hàng | `CartController.addToCart()` | **Race Condition**: 2 luồng cùng thêm món lần đầu có thể đụng UNIQUE key; không có khóa dòng. |
| **UC11** | `PUT /api/cart/items/{id}`| `CUSTOMER` | Cập nhật số lượng món trong giỏ | `CartController.updateItem()` | **Lost Update**: Read-modify-write in-memory không có `@Version`, mất cập nhật khi bấm nhanh. |
| **UC12** | `DELETE /api/cart/items/{id}`| `CUSTOMER`| Xóa món ăn khỏi giỏ hàng | `CartController.removeItem()` | Xóa dòng khỏi `cart_items`; không kiểm tra khóa ngoại chéo. |
| **UC13** | `POST /api/orders` | `CUSTOMER` | Đặt hàng từ giỏ hàng hiện tại | `OrderController.create()` | **Lỗ hổng trọng yếu**: Bán vượt tồn kho; Deadlock 1213 do FK S-lock upgrade; xóa giỏ không atomic. |
| **UC14** | `GET /api/orders/{id}` | `CUSTOMER`/`EMPLOYEE` | Xem chi tiết đơn hàng | `OrderController.get()` | Kiểm tra quyền sở hữu đơn hàng (Customer chỉ xem đơn của mình). |
| **UC15** | `DELETE /api/orders/{id}` | `CUSTOMER` | Khách hàng yêu cầu hủy đơn PENDING | `OrderController.cancel()` | **Race Condition**: 2 luồng cancel đồng thời cùng qua mặt kiểm tra trạng thái và hoàn kho 2 lần. |
| **UC16** | `POST /api/orders/{id}/confirm` | `EMPLOYEE` | Nhân viên xác nhận đơn hàng | `OrderController.confirm()` | **Race Condition**: Chạy đồng thời với Cancel gây xung đột trạng thái (DB lưu CANCELLED, nhân viên thấy CONFIRMED). |
| **UC17** | `PUT /api/orders/{id}/status` | `EMPLOYEE` | Chuyển trạng thái đơn hàng | `OrderController.updateStatus()` | Thiếu khóa phiên; không có bảng lịch sử ghi nhận ai đổi trạng thái lúc nào. |
| **UC18** | `GET /api/orders` | `CUSTOMER`/`EMPLOYEE` | Xem danh sách đơn hàng có phân trang | `OrderController.list()` | **Vấn nạn N+1 Query**: 1 request duyệt LAZY collection phát sinh 16–22 câu lệnh SQL phụ. |

---

## 4. ĐÁNH GIÁ KIẾN TRÚC PHA 1 (ARCHITECTURE ASSESSMENT)

Pha 1 tuân thủ mô hình kiến trúc **Phân Tầng Đơn Khối (Layered Monolith)** truyền thống:

```
[Presentation Layer: Controllers & Security Filters]
                       │
                       ▼
[Business Logic Layer: Services & Domain Invariants]
                       │
                       ▼
[Persistence Layer: Spring Data JPA Repositories & Entities]
                       │
                       ▼
[Database Layer: MySQL 8.4 InnoDB]
```

### 4.1. Điểm Mạnh Đã Được Xác Minh
- **Ranh giới phân tầng rõ ràng**: Luồng dữ liệu đi một chiều từ Controller qua Service xuống Repository. Không có hiện tượng Repository gọi ngược Controller.
- **Kiến trúc phân quyền chặt chẽ**: Sử dụng Nimbus JWT với chữ ký số bất đối xứng RS256 2048-bit; RBAC phân tách rõ 3 vai trò: `CUSTOMER`, `EMPLOYEE`, `ADMIN`.
- **Đóng gói DTO an toàn**: 100% API sử dụng Java Records làm DTO; không để lộ trực tiếp JPA Entities ra tầng Web; snapshot giá và tên món ăn được lưu vết lịch sử tại thời điểm đặt hàng.
- **Tuân thủ Chuẩn RESTful & Validation**: 100% payload đầu vào được tiền kiểm định dạng bằng Jakarta Validation; xử lý lỗi tập trung qua `@RestControllerAdvice` trả về cấu trúc `ApiError` thống nhất.

### 4.2. Điểm Yếu Kiến Trúc Cốt Lõi
- **Mô hình Concurrency Ngây Thơ (Naïve In-Memory Concurrency)**: Logic kiểm tra điều kiện nghiệp vụ đặt hoàn toàn trên Java Heap (`if (food.getStockQuantity() < qty)`), sau đó mới gọi `save()`. Trong môi trường đa luồng của Tomcat, mọi kiểm tra trên bộ nhớ đều vô nghĩa khi nhiều transaction cùng đọc dữ liệu cũ trước khi transaction khác commit.
- **Thiếu Cơ Chế Đồng Bộ Transaction**: Thiếu Optimistic Locking (`@Version`) trên tất cả thực thể biến động (`Food`, `Order`, `CartItem`); thiếu cơ chế khóa có thứ tự (Lock Ordering).
- **Phóng Đại Truy Vấn Dữ Liệu (Query Amplification)**: Lạm dụng ánh xạ quan hệ đối tượng ORM (Hibernate `@OneToMany` FetchType.LAZY) mà không khai báo fetch strategy chuyên biệt cho tác vụ đọc danh sách, gây lãng phí kết nối CSDL và tài nguyên mạng.

---

## 5. PHÂN TÍCH VẤN ĐỀ TRỌNG YẾU & BẰNG CHỨNG (VERIFIED PROBLEMS & LIMITATIONS)

Toàn bộ các phát hiện kỹ thuật dưới đây được phân loại nghiêm ngặt theo 5 cấp độ chuẩn xác:

```
[VERIFIED_DEFECT]       : Đã được tái hiện và chứng minh thực nghiệm bằng mã kiểm thử hoặc log thực tế.
[VERIFIED_LIMITATION]   : Giới hạn thiết kế đã được xác nhận từ mã nguồn hoặc tài liệu chính thức.
[POTENTIAL_RISK]        : Rủi ro có cơ sở lý thuyết nhưng cần điều kiện kích hoạt đặc thù.
[MISSING_REQUIREMENT]   : Yêu cầu nghiệp vụ hoặc phi chức năng bị thiếu sót so với tiêu chuẩn đồ án.
[OPTIONAL_IMPROVEMENT]  : Cải tiến kỹ thuật tùy chọn, chỉ thực hiện khi có dữ liệu đo đạc chứng minh.
```

### Bảng Kiểm Toán Trọng Yếu Đầy Đủ

| ID | Danh Mục Vấn Đề | Phân Loại | Bằng Chứng Thực Nghiệm / Nguồn Gốc | Mức Độ | Ảnh Hưởng Nghiệp Vụ | Cần Sửa Pha 2? | Lý Do Kỹ Thuật |
| :---: | :--- | :---: | :--- | :---: | :--- | :---: | :--- |
| **ISSUE-01** | **Bán Vượt Tồn Kho (Overselling)** khi checkout đồng thời | `VERIFIED_DEFECT` | Probe C01 tại P2-02: Tồn 10, 2 luồng đặt 12 commit thành công, tồn thực tế còn 4. | **CRITICAL (P0)** | Khách đặt món nhưng nhà hàng không có hàng giao; vỡ hợp đồng bán hàng. | **BẮT BUỘC** | Check-then-act trong Java memory; thiếu Atomic Update hoặc khóa dòng trong DB. |
| **ISSUE-02** | **InnoDB Deadlock 1213** khi đặt hàng đồng thời | `VERIFIED_DEFECT` | Probe C01, C02, C07; Kịch bản tải B6: 1 Deadlock 500 unhandled, 47.55% lỗi. | **CRITICAL (P0)** | Giao dịch bị MySQL tự hủy; trả về lỗi HTTP 500 làm khách hàng hoang mang. | **BẮT BUỘC** | Nâng cấp khóa ngoại từ S-lock lên X-lock trên bảng `foods`; thiếu lock ordering. |
| **ISSUE-03** | **State Machine Race & Lost Update khi Hủy Đơn** | `VERIFIED_DEFECT` | Probe C03, C04 tại P2-02: 2 luồng cancel cùng trả HTTP 200, tồn kho bị ghi đè. | **HIGH (P0)** | Trạng thái đơn hàng bị mâu thuẫn; nhân viên chế biến đơn đã bị hủy. | **BẮT BUỘC** | Kiểm tra trạng thái `PENDING` không nguyên tử với thao tác ghi DB; thiếu `@Version`. |
| **ISSUE-04** | **Admin PUT Ghi Đè Mất Tồn Kho (Blind Overwrite)** | `VERIFIED_DEFECT` | Probe C05 tại P2-02: Admin sửa tồn tuyệt đối ghi đè làm mất 5 lượt mua của khách. | **HIGH (P0)** | Sai lệch số liệu kiểm kê thực tế; thất thoát doanh thu nhà hàng. | **BẮT BUỘC** | Hợp đồng cập nhật tồn kho tuyệt đối không kiểm tra phiên bản dữ liệu trước đó. |
| **ISSUE-05** | **Lost Update Cập Nhật Giỏ Hàng** | `VERIFIED_DEFECT` | Probe C10 tại P2-02; Benchmark B4: 2.75% lỗi khi 100 VUs cùng thao tác giỏ. | **HIGH (P0)** | Khách bấm tăng số lượng nhưng món không tăng; mất lòng tin khách hàng. | **BẮT BUỘC** | Read-modify-write trên `CartItem` không có cơ chế khóa dòng hoặc so sánh phiên bản. |
| **ISSUE-06** | **N+1 Query Phóng Đại trên Danh Sách Đơn Hàng** | `VERIFIED_DEFECT` | Benchmark B5: 1 HTTP request sinh 16 queries SQL; 712K queries trong 60s. | **HIGH (P1)** | Tiêu tốn I/O CSDL, làm nghẽn HikariCP connection pool khi nhiều nhân viên tra cứu. | **BẮT BUỘC** | `OrderDto.fromEntity` duyệt collection `@OneToMany(fetch = LAZY)` trong vòng lặp. |
| **ISSUE-07** | **Bão Hòa CPU Do Phép Tính Băm BCrypt** | `VERIFIED_LIMITATION` | Benchmark B3: Bão hòa ở 63.5 RPS; Kịch bản B0 lịch sử đẩy P95 lên 8.55s. | **MEDIUM (P1)** | Hệ thống bị tê liệt toàn bộ luồng Web khi có đợt tấn công hoặc login tăng đột biến. | **CẢI TIẾN CÓ ĐIỀU KIỆN** | BCrypt cost 10 chạy đồng bộ trên worker threads của Tomcat; cần rate limit/decoupling. |
| **ISSUE-08** | **Full Table Scan Khi Tìm Kiếm Món Ăn** | `VERIFIED_LIMITATION` | Mã nguồn `FoodRepository.searchActive()`: `LOWER(name) LIKE '%q%'`. | **MEDIUM (P1)** | Thời gian tìm kiếm suy giảm nghiêm trọng khi danh mục mở rộng lên hàng nghìn món. | **CẢI TIẾN** | B-Tree index vô hiệu trước ký tự đại diện `%` ở đầu và hàm bọc `LOWER()`. |
| **ISSUE-09** | **Lệch Pha Tomcat (200) vs HikariCP (50)** | `POTENTIAL_RISK` | Cấu hình `application.yml`: 200 servlet threads tranh chấp 50 DB connections. | **MEDIUM (P1)** | Nguy cơ `ConnectionTimeoutException` (chờ 30s) khi tải giao dịch ghi tăng cao. | **CẢI TIẾN** | Thiếu cân bằng kích thước pool theo định lý Little's Law và hàng đợi kết nối. |
| **ISSUE-10** | **Thiếu Ràng Buộc CHECK Toàn Vẹn CSDL** | `VERIFIED_LIMITATION` | `schema.sql`: Cột `stock_quantity INT NOT NULL`, không có `CHECK (stock_quantity >= 0)`. | **MEDIUM (P1)** | Nếu tầng ứng dụng có lỗi logic, CSDL sẽ chấp nhận lưu số âm mà không ngăn chặn. | **BẮT BUỘC** | Phụ thuộc hoàn toàn vào tầng Java; thiếu lớp phòng thủ cuối cùng (Defense-in-depth). |
| **ISSUE-11** | **Thiếu Cơ Chế Quản Lý Schema Migration** | `VERIFIED_LIMITATION` | Không có Flyway hay Liquibase; schema quản lý thủ công qua file SQL tĩnh. | **MEDIUM (P1)** | Khó triển khai nâng cấp CSDL tự động trên CI/CD mà không gây mất mát dữ liệu. | **CẢI TIẾN** | CSDL phát triển dựa vào `ddl-auto: none` và nạp thủ công `schema.sql`. |
| **ISSUE-12** | **Xử Lý Lỗi Tranh Chấp Chưa Thống Nhất** | `MISSING_REQUIREMENT` | `GlobalErrors.java`: Chưa có handler cho `OptimisticLockingFailureException`. | **HIGH (P0)** | Khi thêm `@Version`, xung đột sẽ bị ném ra ngoài thành HTTP 500 thay vì HTTP 409. | **BẮT BUỘC** | Cần bắt đúng biệt lệ Spring Data và trả về mã lỗi nghiệp vụ `CONFLICT` rõ ràng. |
| **ISSUE-13** | **Thiếu Hỗ Trợ Idempotency-Key Khi Checkout** | `MISSING_REQUIREMENT` | Không có bảng lưu khóa idempotency; retry mạng có thể gây đặt trùng đơn. | **LOW (P2)** | Khách bị trừ tiền/tạo 2 đơn giống hệt nhau khi mạng chập chờn và bấm đặt lại. | **XEM XÉT P2** | Client retry mù quáng mà không có cơ chế nhận diện request cũ. |
| **ISSUE-14** | **Thiếu Module Quản Lý Category Độc Lập** | `MISSING_REQUIREMENT` | Bảng `categories` có tồn tại nhưng không có Controller/Service quản trị. | **LOW (P2)** | Không thể thêm/sửa danh mục món ăn qua API chuẩn REST. | **HOÃN LẠI** | Pha 1 để category gắn cứng qua dữ liệu seed mẫu; không ảnh hưởng kiến trúc chính. |

---

## 6. KHOẢNG TRỐNG YÊU CẦU (REQUIREMENTS GAP ANALYSIS)

Đối chiếu giữa yêu cầu chuẩn của một hệ thống đặt món nhà hàng chịu tải cao và hiện trạng Pha 1:

```
[Tiêu Chuẩn Đồ Án Pha 2] ◄──────────────── Khoảng Trống (GAP) ────────────────► [Hiện Trạng Pha 1]
 1. Tính nhất quán tồn kho tuyệt đối       GAP-01: Overselling & Lost Update       Kiểm tra tồn kho Java in-memory
 2. Zero Deadlock / Bounded Retry          GAP-02: Unhandled Deadlock 1213 (500)   Tranh chấp S-lock/X-lock tự do
 3. State Machine chuyển trạng thái đơn    GAP-03: Race Confirm vs Cancel          Chuyển trạng thái không atomic
 4. Truy vấn dữ liệu hiệu quả              GAP-04: N+1 Query (16 SQL/request)      Lazy loading trong DTO mapping
 5. Chỉ mục & tìm kiếm tối ưu              GAP-05: Table Scan LIKE '%q%'           Không có index hỗ trợ tìm kiếm
 6. Phòng thủ CSDL tầng sâu                GAP-06: Thiếu CHECK constraints         Cho phép stock âm nếu Java lỗi
 7. Xử lý lỗi xung đột chuẩn REST          GAP-07: Thiếu HTTP 409 Conflict         Ném lỗi 500 Unhandled Exception
```

---

## 7. ĐẶC TẢ YÊU CẦU CHỨC NĂNG PHA 2 (FUNCTIONAL SPECIFICATIONS)

Mỗi yêu cầu chức năng dưới đây là một hợp đồng kỹ thuật chi tiết dành cho kỹ sư phát triển.

### REQ-P0-01: Bảo Toàn Tồn Kho & Chống Bán Vượt (Atomic Inventory Reservation)
- **Requirement ID**: `REQ-P0-01`
- **Tên Yêu Cầu**: Bảo toàn tồn kho và trừ kho nguyên tử dưới tải đồng thời.
- **Hiện Trạng Pha 1**: `FoodService.reserveStock()` đọc thực thể `Food` lên bộ nhớ, kiểm tra `stockQuantity < quantity`, sau đó trừ và gọi `saveAndFlush()`. Khi 2 giao dịch cùng đọc trước khi ghi, cả hai cùng thấy đủ hàng và cùng trừ $\to$ Gây Overselling.
- **Vấn Đề Cần Giải Quyết**: Loại bỏ hoàn toàn khả năng bán âm kho, đảm bảo tính nguyên tử của phép trừ kho.
- **Bằng Chứng Thực Nghiệm**: Probe C01 tại P2-02 chứng minh bán vượt 12/10 suất món.
- **Mục Tiêu Pha 2**: Tồn kho thực tế trong CSDL sau hàng trăm lượt checkout đồng thời phải thỏa mãn tuyệt đối bất biến:
  $$\text{Stock}_{\text{final}} = \text{Stock}_{\text{initial}} - \sum \text{Quantity}_{\text{committed}}$$
  và không bao giờ được nhỏ hơn 0.
- **Functional Requirements**:
  1. Khi một khách hàng checkout, hệ thống phải kiểm tra và trừ tồn kho trong một thao tác nguyên tử duy nhất tại tầng CSDL.
  2. Nếu số lượng tồn kho khả dụng nhỏ hơn số lượng yêu cầu, giao dịch phải bị từ chối ngay lập tức và ném ra `BusinessException("OUT_OF_STOCK", "Món ăn không đủ số lượng tồn kho.")` trả về HTTP 400.
  3. Cập nhật tồn kho của Admin (`PUT /api/foods/{id}`) phải tuân thủ cơ chế kiểm soát phiên bản (Optimistic Locking via `@Version`), từ chối ghi đè nếu dữ liệu đã bị thay đổi bởi giao dịch checkout khác.
- **Non-Functional Requirements**:
  - Thời gian giữ khóa dòng tại CSDL phải dưới 5ms.
  - Không gây nghẽn hàng đợi kết nối của HikariCP.
- **Business Rules & Invariants**:
  - `INV-01`: Với mọi món ăn, `stock_quantity >= 0` tại mọi thời điểm.
  - `INV-02`: Tổng số lượng trừ kho thành công phải bằng chính xác tổng số lượng món của các đơn hàng có trạng thái `PENDING`, `CONFIRMED`, `COMPLETED`.
- **Thành Phần Liên Quan**: `FoodService.java`, `FoodRepository.java`, `Food.java`, `OrderService.java`.
- **Phương Án Khả Thi**:
  - *Phương án A (Pessimistic Locking)*: `SELECT f FROM Food f WHERE f.id = :id FOR UPDATE`.
  - *Phương án B (Atomic Conditional SQL Update)*: `UPDATE foods SET stock_quantity = stock_quantity - :qty WHERE id = :id AND stock_quantity >= :qty AND status = 'ACTIVE'`.
  - *Phương án C (Optimistic Locking)*: Thêm `@Version Long version` vào thực thể `Food`.
- **Phương Án Khuyến Nghị & Lý Do**: **Kết hợp Phương án B (Atomic SQL) và Phương án C (Optimistic Version)**:
  - Phép trừ kho khi checkout sử dụng **Atomic Conditional Update (Phương án B)** vì đây là giải pháp tối ưu nhất cho throughput, không cần giữ khóa `FOR UPDATE` trong suốt transaction, giảm thiểu tối đa tranh chấp khóa.
  - Thao tác cập nhật tổng thể món của Admin sử dụng **Optimistic Version (Phương án C)** để ngăn chặn việc ghi đè mù quáng (blind overwrite).
  - *Lưu ý kỹ thuật đặc biệt*: Do Atomic SQL thực thi trực tiếp trên database, kỹ sư phải gọi `entityManager.refresh(food)` hoặc thiết kế truy vấn cập nhật trong repository để đảm bảo Persistence Context của JPA không lưu giữ thực thể cũ.
- **Thay Đổi API Contract**: Không thay đổi URL hay JSON Request/Response.
- **Thay Đổi Database Schema**: Thêm cột `version INT NOT NULL DEFAULT 0` vào bảng `foods`. Thêm ràng buộc `CHECK (stock_quantity >= 0)`.
- **Edge Cases**:
  - Đặt hàng món ăn có `status = INACTIVE`: Bị từ chối ngay lập tức.
  - Đặt hàng số lượng lớn vượt quá tồn kho hiện có: Bị từ chối, không trừ kho dở dang.
- **Test Cases Bắt Buộc**:
  - `TC-STOCK-01`: 50 luồng đồng thời đặt 1 suất của món có tồn kho 10 $\to$ Đúng 10 luồng thành công, 40 luồng nhận 400 OUT_OF_STOCK, tồn kho cuối cùng bằng đúng 0.
  - `TC-STOCK-02`: Admin update thông tin món ăn đồng thời với checkout $\to$ Một bên thành công, bên xung đột nhận HTTP 409 Conflict thay vì ghi đè mất dữ liệu.
- **Acceptance Criteria**: Probe C01 và C05 chuyển từ `VERIFIED_VIOLATION` sang `PASS_AND_INVARIANTS_HELD`.
- **Priority**: **MUST HAVE (P0)**.
- **Definition of Done**: Mã nguồn được tích hợp, unit/integration test pass 100%, không xảy ra bất kỳ trường hợp bán âm kho nào trong kiểm thử tải.

---

### REQ-P0-02: Atomicity Trong Hủy Đơn & Hoàn Tồn Kho (Order Cancellation Atomicity)
- **Requirement ID**: `REQ-P0-02`
- **Tên Yêu Cầu**: Tính nguyên tử trong thao tác hủy đơn và hoàn trả tồn kho.
- **Hiện Trạng Pha 1**: `OrderService.cancel()` kiểm tra `order.getStatus() != OrderStatus.PENDING`, sau đó set `CANCELLED`, hoàn kho qua vòng lặp, và `save()`. Hai luồng gọi cancel cùng lúc đều thấy trạng thái `PENDING` và cùng thực hiện hoàn kho.
- **Vấn Đề Cần Giải Quyết**: Ngăn chặn hoàn kho nhiều lần khi có nhiều yêu cầu hủy đơn đồng thời; đảm bảo việc chuyển trạng thái và hoàn kho diễn ra trong một giao dịch không thể chia cắt.
- **Bằng Chứng Thực Nghiệm**: Probe C03 và C04 tại P2-02 chứng minh 2 yêu cầu cancel đồng thời đều trả về HTTP 200 và gây xung đột trạng thái.
- **Mục Tiêu Pha 2**: Một đơn hàng chỉ được phép chuyển sang trạng thái `CANCELLED` đúng một lần duy nhất. Chỉ lần chuyển trạng thái hợp lệ đầu tiên mới được phép kích hoạt hoàn tồn kho.
- **Functional Requirements**:
  1. Khi nhận yêu cầu hủy đơn từ khách hàng (`DELETE /api/orders/{id}`) hoặc nhân viên (`PUT /api/orders/{id}/status` với status `CANCELLED`), hệ thống phải thực hiện chuyển trạng thái có điều kiện: chỉ cho phép từ `PENDING` sang `CANCELLED`.
  2. Nếu đơn hàng đã bị hủy trước đó bởi luồng khác, yêu cầu đến sau phải bị từ chối với mã lỗi `INVALID_STATE_TRANSITION` (HTTP 400 hoặc 409 theo hợp đồng).
  3. Hoàn tồn kho cho các món trong đơn hàng phải thực thi bằng câu lệnh Atomic Increment: `UPDATE foods SET stock_quantity = stock_quantity + :qty WHERE id = :id`.
- **Business Rules & Invariants**:
  - `INV-03`: Mỗi đơn hàng chỉ được hoàn kho tối đa 1 lần trong toàn bộ vòng đời.
  - `INV-04`: Trạng thái `CANCELLED` và `COMPLETED` là các trạng thái kết thúc (Terminal States), không thể chuyển sang bất kỳ trạng thái nào khác.
- **Thành Phần Liên Quan**: `OrderService.java`, `OrderRepository.java`, `Order.java`, `FoodService.java`.
- **Phương Án Khuyến Nghị**: Bổ sung `@Version` trên thực thể `Order` kết hợp câu truy vấn cập nhật trạng thái có điều kiện nguyên tử:
  ```sql
  UPDATE orders 
  SET status = 'CANCELLED', cancelled_at = :now, updated_at = :now, version = version + 1 
  WHERE id = :orderId AND status = 'PENDING' AND version = :expectedVersion;
  ```
  Nếu số dòng cập nhật (`affectedRows`) bằng 0, ném ngay `BusinessException("INVALID_ORDER_STATUS", "Đơn hàng không còn ở trạng thái PENDING.")`. Chỉ khi cập nhật thành công mới tiến hành hoàn kho.
- **Priority**: **MUST HAVE (P0)**.
- **Definition of Done**: Probe C03, C04 pass 100%, không có trường hợp hoàn kho lặp lại hoặc trạng thái lai tạp.

---

### REQ-P0-03: Chống Mất Cập Nhật Giỏ Hàng (Cart Serialization & Concurrency)
- **Requirement ID**: `REQ-P0-03`
- **Tên Yêu Cầu**: Tuần tự hóa thao tác giỏ hàng và bảo toàn số lượng món.
- **Hiện Trạng Pha 1**: `CartService` thao tác trực tiếp trên danh sách `cart.getItems()` trong bộ nhớ Java. Khi nhiều luồng cùng gọi `addToCart` hoặc `updateQuantity`, các thay đổi bị ghi đè lẫn nhau do không có cơ chế khóa.
- **Bằng Chứng Thực Nghiệm**: Probe C10 chứng minh 5 thao tác thêm món chỉ làm tăng số lượng từ 1 lên 2 (mất 4 lần cập nhật); Kịch bản tải B4 ghi nhận 2.75% lỗi xung đột.
- **Mục Tiêu Pha 2**: Đảm bảo mọi thao tác thêm, sửa, xóa món trong giỏ hàng đều được bảo toàn trọn vẹn số lượng, hoặc trả về lỗi xung đột hợp lệ (HTTP 409) có hướng dẫn thử lại.
- **Functional Requirements**:
  1. Thêm món vào giỏ hàng (`POST /api/cart/items`): Nếu món đã có trong giỏ, tăng số lượng nguyên tử. Nếu món chưa có, chèn dòng mới với cơ chế bắt lỗi trùng khóa `(cart_id, food_id)` để cập nhật số lượng nếu xảy ra chèn song song.
  2. Khi đang thực hiện checkout (`POST /api/orders`), giỏ hàng phải được khóa hoặc đánh dấu trạng thái để ngăn chặn các thao tác sửa đổi giỏ diễn ra đồng thời làm sai lệch đơn hàng.
- **Phương Án Khuyến Nghị**: Bổ sung `@Version` trên thực thể `CartItem` và `Cart`. Đối với thao tác tăng số lượng, sử dụng cập nhật nguyên tử:
  ```sql
  INSERT INTO cart_items (cart_id, food_id, quantity, created_at, updated_at)
  VALUES (:cartId, :foodId, :qty, :now, :now)
  ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity), updated_at = VALUES(updated_at);
  ```
- **Priority**: **MUST HAVE (P0)**.
- **Definition of Done**: Probe C10 pass 100%, 5 luồng cùng thêm 1 món làm tăng chính xác số lượng từ 1 lên 6.

---

### REQ-P0-04: Triệt Tiêu Deadlock & Chuẩn Hóa Thứ Tự Khóa (Resource Lock Ordering)
- **Requirement ID**: `REQ-P0-04`
- **Tên Yêu Cầu**: Chuẩn hóa thứ tự khóa tài nguyên và triệt tiêu Deadlock 1213 trong quy trình Checkout.
- **Hiện Trạng Pha 1**:
  1. Thao tác chèn `order_items` giữ Shared Lock (S-lock) trên các dòng tương ứng của bảng `foods` để kiểm tra toàn vẹn khóa ngoại (FK Constraint).
  2. Thao tác `reserveStock` sau đó yêu cầu Exclusive Lock (X-lock) để cập nhật tồn kho.
  3. Khi 2 giao dịch checkout đồng thời có chứa các món ăn theo thứ tự ngẫu nhiên hoặc đảo chiều, chu trình khóa vòng tròn hình thành giữa S-lock và X-lock $\to$ Dẫn đến **MySQL Deadlock Error 1213** và trả về HTTP 500 unhandled.
- **Bằng Chứng Thực Nghiệm**: Kịch bản B6 ghi nhận lỗi Deadlock 500; Probe C07 tái hiện deadlock khi 2 giỏ hàng chứa món theo thứ tự đảo nghịch.
- **Mục Tiêu Pha 2**: Triệt tiêu hoàn toàn khả năng xảy ra Deadlock do thứ tự tài nguyên; đảm bảo 100% giao dịch checkout đồng thời được thực thi tuần tự hoặc thất bại có kiểm soát mà không crash HTTP 500.
- **Functional & Technical Requirements**:
  1. Trong quy trình checkout tại `OrderService.create()`, danh sách các món ăn trong giỏ hàng phải được sắp xếp theo thứ tự định danh tăng dần (`food_id ASC`) trước khi thực hiện bất kỳ thao tác khóa hoặc trừ kho nào.
  2. Thực hiện trừ kho toàn bộ các món theo đúng thứ tự `food_id ASC` đã sắp xếp trước khi thực hiện chèn dữ liệu vào bảng `orders` và `order_items`.
  3. Cấu hình xử lý ngoại lệ bắt lỗi `CannotAcquireLockException` hoặc `PessimisticLockingFailureException` tại tầng Controller Advice, tự động chuyển đổi thành HTTP 409 Conflict kèm mã lỗi `CONCURRENCY_CONFLICT`.
- **Business Rules & Invariants**:
  - `INV-05`: Mọi giao dịch tương tác với nhiều bản ghi của bảng `foods` phải luôn tuân thủ nguyên tắc khóa theo thứ tự `food_id ASC`.
- **Priority**: **MUST HAVE (P0)**.
- **Definition of Done**: Chạy lại kịch bản Probe C07 và Benchmark B6 không còn phát sinh lỗi HTTP 500 unhandled do Deadlock.

---

### REQ-P0-05: Chuẩn Hóa Xử Lý Lỗi Xung Đột Đồng Thời (Conflict Error Handling)
- **Requirement ID**: `REQ-P0-05`
- **Tên Yêu Cầu**: Chuẩn hóa phản hồi lỗi xung đột đồng thời theo chuẩn RESTful HTTP 409 Conflict.
- **Hiện Trạng Pha 1**: `GlobalErrors.java` bắt `PessimisticLockingFailureException` trả về 409, nhưng **chưa bắt** `OptimisticLockingFailureException` và các lỗi deadlock/lock timeout từ JDBC (`CannotAcquireLockException`). Khi xảy ra xung đột phiên bản, Spring Boot sẽ để lọt ra ngoài thành HTTP 500 Internal Server Error.
- **Mục Tiêu Pha 2**: 100% xung đột đồng thời trong hệ thống phải được chuyển đổi thành cấu trúc phản hồi `ApiError` chuẩn mực với HTTP status 409 Conflict:
  ```json
  {
    "status": 409,
    "code": "CONCURRENCY_CONFLICT",
    "message": "Dữ liệu đã bị thay đổi bởi một giao dịch khác. Vui lòng tải lại trang và thử lại.",
    "path": "/api/orders"
  }
  ```
- **Thành Phần Liên Quan**: `GlobalErrors.java`.
- **Priority**: **MUST HAVE (P0)**.
- **Definition of Done**: Kiểm thử ném `OptimisticLockingFailureException` trả về đúng HTTP 409 với cấu trúc JSON chuẩn.

---

### REQ-P1-01: Triệt Tiêu Vấn Nạn N+1 Query Trên Danh Sách Đơn Hàng (N+1 Query Elimination)
- **Requirement ID**: `REQ-P1-01`
- **Tên Yêu Cầu**: Loại bỏ triệt để vấn nạn N+1 query trên API liệt kê đơn hàng `GET /api/orders`.
- **Hiện Trạng Pha 1**: `OrderRepository.search()` thực hiện truy vấn phân trang lấy danh sách `Order`, sau đó `OrderDto.fromEntity(order)` duyệt qua collection `order.getItems()` (FetchType.LAZY). Hibernate phát sinh thêm $N$ câu truy vấn `SELECT` vào bảng `order_items` tương ứng với $N$ đơn hàng trên trang.
- **Bằng Chứng Thực Nghiệm**: Công cụ `scripts/measure_n_plus_one.py` đo đạc thực tế trên MySQL 8.4 ghi nhận **16 truy vấn SQL cho đúng 1 HTTP request** lấy 5 đơn hàng. Trong kịch bản B5, hệ thống phát sinh **712,352 câu truy vấn SQL trong 60 giây**.
- **Mục Tiêu Pha 2**: Giảm thiểu số lượng câu truy vấn SQL cần thiết để lấy một trang đơn hàng (kèm đầy đủ danh sách items) từ $1 + N$ xuống **đúng 1 (hoặc tối đa 2) câu truy vấn SQL duy nhất**, bất kể kích thước trang (page size).
- **Phương Án Khả Thi**:
  - *Phương án A (JOIN FETCH trong JPQL phân trang)*: `SELECT o FROM Order o JOIN FETCH o.items ...`  
    *Cảnh Báo Kỹ Thuật*: Không được sử dụng phương án này vì Hibernate sẽ đưa ra cảnh báo `HHH000104: firstResult/maxResults specified with collection fetch; applying in-memory!`, dẫn đến việc Hibernate kéo toàn bộ bảng `orders` về bộ nhớ JVM để phân trang, gây nổ bộ nhớ Heap (OOM).
  - *Phương án B (Two-Stage Query Fetching)*:
    1. Truy vấn 1: Lấy danh sách `List<Long> orderIds` có phân trang (`Pageable`).
    2. Truy vấn 2: Lấy toàn bộ chi tiết đơn và items bằng `SELECT o FROM Order o JOIN FETCH o.items WHERE o.id IN :orderIds ORDER BY o.createdAt DESC`.
  - *Phương án C (Hibernate Batch Fetching)*: Đặt cấu hình `spring.jpa.properties.hibernate.default_batch_fetch_size: 50` hoặc thêm `@BatchSize(size = 50)` trên quan hệ `Order.items`.
- **Phương Án Khuyến Nghị**: **Phương án B (Two-Stage Query Fetching) kết hợp Phương án C (@BatchSize làm lưới an toàn)**:
  - Phương án B đảm bảo việc phân trang được thực hiện 100% tại MySQL với chỉ mục tối ưu, và kéo dữ liệu items của đúng trang đó trong câu truy vấn thứ hai với điều kiện `IN (:orderIds)`.
  - Tổng số truy vấn SQL cho mỗi request `GET /api/orders` cố định ở mức **2 câu lệnh SQL** (1 câu đếm tổng/lấy ID và 1 câu nạp chi tiết), giảm 90% số lượng truy vấn so với Pha 1.
- **Priority**: **SHOULD HAVE (P1)**.
- **Definition of Done**: Kiểm thử đếm số lượng câu lệnh SQL xác nhận chỉ phát sinh $\le 2$ câu truy vấn cho 1 trang 20 đơn hàng; thông lượng kịch bản B5 tăng rõ rệt.

---

### REQ-P1-02: Tối Ưu Hóa Chỉ Mục & Truy Vấn Tìm Kiếm Món Ăn (Search & Index Optimization)
- **Requirement ID**: `REQ-P1-02`
- **Tên Yêu Cầu**: Thiết kế chiến lược chỉ mục (Indexing Strategy) và tối ưu hóa câu truy vấn tìm kiếm món ăn.
- **Hiện Trạng Pha 1**:
  ```sql
  SELECT f FROM Food f 
  WHERE f.status = 'ACTIVE' AND (:categoryId IS NULL OR f.categoryId = :categoryId)
    AND (LOWER(f.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR LOWER(f.description) LIKE ...)
  ORDER BY f.id
  ```
  Truy vấn có ký tự đại diện ở đầu `%` và hàm bọc `LOWER()` buộc MySQL phải quét toàn bộ bảng (`type: ALL`).
- **Mục Tiêu Pha 2**: Xây dựng chỉ mục hỗn hợp (Composite Index) phục vụ lọc danh mục và phân trang; đánh giá hiệu quả của chỉ mục Full-Text Search.
- **Đặc Tả Chỉ Mục Đề Xuất**:
  1. Thêm Composite Index trên bảng `foods`:
     ```sql
     CREATE INDEX idx_foods_status_category_id ON foods (status, category_id, id);
     ```
     Giúp tối ưu hóa tức thì cho API `GET /api/foods` (vừa lọc `status`, vừa lọc `category_id`, vừa sắp xếp theo `id`).
  2. Thêm Composite Index trên bảng `orders`:
     ```sql
     CREATE INDEX idx_orders_user_status_created ON orders (user_id, status, created_at, id);
     ```
     Giúp tối ưu hóa đường truy vấn lọc đơn hàng theo người dùng và trạng thái.
  3. *Vấn đề Full-Text Search trên Foods*: Đánh giá chỉ mục `FULLTEXT(name, description)`. Do MySQL 8.4 hỗ trợ Full-Text trên InnoDB với ngram parser cho tiếng Việt, đây là phương án nâng cấp khi danh mục món ăn mở rộng.
- **Priority**: **SHOULD HAVE (P1)**.
- **Definition of Done**: Kết quả `EXPLAIN FORMAT=JSON` chỉ ra truy vấn sử dụng đúng index (loại bỏ `type: ALL` trên các tác vụ lọc danh mục).

---

### REQ-P1-03: Bổ Sung Ràng Buộc Toàn Vẹn CSDL & Cơ Chế Migration (Integrity & Schema Migration)
- **Requirement ID**: `REQ-P1-03`
- **Tên Yêu Cầu**: Thiết lập lớp bảo vệ toàn vẹn dữ liệu tầng sâu (Defense-in-Depth) bằng ràng buộc CHECK và chuẩn hóa quy trình Migration.
- **Hiện Trạng Pha 1**: CSDL thiếu ràng buộc kiểm tra giá trị âm; không có công cụ quản lý phiên bản schema migration.
- **Mục Tiêu Pha 2**:
  1. Bổ sung các ràng buộc toàn vẹn vào DDL:
     ```sql
     ALTER TABLE foods ADD CONSTRAINT chk_foods_stock_non_negative CHECK (stock_quantity >= 0);
     ALTER TABLE foods ADD CONSTRAINT chk_foods_price_positive CHECK (price > 0);
     ALTER TABLE cart_items ADD CONSTRAINT chk_cart_items_quantity_positive CHECK (quantity > 0);
     ALTER TABLE order_items ADD CONSTRAINT chk_order_items_quantity_positive CHECK (quantity > 0);
     ```
  2. Xây dựng tài liệu script migration có đánh số thứ tự phiên bản rõ ràng (ví dụ: `V2__phase2_concurrency_and_constraints.sql`) để phục vụ nâng cấp CSDL mượt mà từ bản Pha 1.
- **Priority**: **SHOULD HAVE (P1)**.
- **Definition of Done**: Lệnh chèn dữ liệu trực tiếp với `stock_quantity = -1` bị MySQL từ chối thẳng thừng với mã lỗi `CHECK constraint violation`.

---

### REQ-P1-04: Cân Đối Thông Số Runtime Pool (Runtime Pool Sizing)
- **Requirement ID**: `REQ-P1-04`
- **Tên Yêu Cầu**: Cân đối thông số kết nối HikariCP và số luồng xử lý Tomcat dựa trên định lý Little's Law.
- **Hiện Trạng Pha 1**: Cấu hình `SERVER_TOMCAT_THREADS_MAX=200` và `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50`. Khoảng chênh lệch 150 luồng có thể dẫn đến hiện tượng nghẽn hàng đợi kết nối (Pool Wait Saturation) khi xảy ra tải ghi dồn dập.
- **Mục Tiêu Pha 2**: Khảo sát và tinh chỉnh thông số runtime có kiểm soát:
  - Trên môi trường tài nguyên giới hạn (ví dụ Kaggle 4 vCPU): Khuyến nghị cấu hình Tomcat Worker Threads ở mức 50–100 luồng và HikariCP ở mức 30–50 connections.
  - Tỷ lệ cân bằng: Giảm số luồng Tomcat không cần thiết để giảm chi phí chuyển đổi ngữ cảnh CPU (Context Switching Overhead) khi CPU đã đạt ngưỡng bão hòa.
- **Priority**: **SHOULD HAVE (P1)**.
- **Definition of Done**: Hệ thống không ghi nhận bất kỳ lỗi `ConnectionTimeoutException` nào trong suốt quá trình chạy kiểm thử tải kết hợp.

---

### REQ-P2-01: Hỗ Trợ Idempotency-Key Khi Đặt Hàng (Client Idempotency Key)
- **Requirement ID**: `REQ-P2-01`
- **Tên Yêu Cầu**: Cơ chế xử lý khóa Idempotency Key cho API đặt hàng `POST /api/orders`.
- **Hiện Trạng Pha 1**: Khách hàng gửi request checkout; nếu kết nối mạng bị rớt sau khi CSDL đã commit nhưng trước khi response trả về máy khách, việc khách bấm nút "Đặt hàng lại" sẽ tạo ra đơn hàng mới nếu giỏ hàng được nạp lại, hoặc gây lỗi 400 EMPTY_CART.
- **Mục Tiêu Pha 2 (Xem xét điều kiện)**: Cho phép client truyền header `Idempotency-Key: <UUID>`. Hệ thống lưu vết kết quả xử lý của key này trong bảng `idempotency_records` cùng transaction với đơn hàng. Nếu request cùng key gửi lại, hệ thống trả về đúng kết quả cũ (HTTP 201) mà không trừ kho lần hai.
- **Priority**: **COULD HAVE (P2)** — Phụ thuộc vào quyết định của Hội đồng Kiến trúc; không bắt buộc cho tiêu chí hoàn thành cốt lõi của Pha 2.

---

## 8. ĐẶC TẢ YÊU CẦU PHI CHỨC NĂNG (NON-FUNCTIONAL SPECIFICATIONS)

### 8.1. Tính Nhất Quán Dữ Liệu & Độ Đúng Đắn (Data Consistency - P0)
- **Strict Invariant Maintenance**: 100% các bất biến nghiệp vụ (`INV-01` đến `INV-05`) phải được bảo vệ bất khả xâm phạm dưới tải đồng thời tối thiểu 50–100 VUs.
- **Zero Silent Data Loss**: Tuyệt đối không chấp nhận hiện tượng mất mát dữ liệu ngầm (Lost Update). Mọi xung đột không thể giải quyết tự động phải trả về lỗi nghiệp vụ rõ ràng cho client.

### 8.2. Hiệu Năng & Độ Trễ (Performance & Latency - P1)
- **Throughput Đọc Thực Đơn**: Duy trì thông lượng đọc danh mục (`GET /api/foods`) $\ge 1,500$ RPS trên máy chủ cục bộ và $\ge 300$ RPS trên môi trường Kaggle CPU.
- **Độ Trễ P95**: Đảm bảo P95 của các API đọc danh mục và tìm kiếm dưới **50ms** dưới tải định mức; API đặt hàng có độ trễ P95 dưới **200ms**.
- **Tối Thiểu Hóa SQL Queries**: Giảm số lượng truy vấn SQL trung bình trên một request đọc danh sách đơn hàng xuống $\le 2$ câu lệnh.

### 8.3. Khả Năng Mở Rộng & Sử Dụng Tài Nguyên (Scalability & Resource Efficiency - P1)
- **CPU Bound Isolation**: Luồng tính toán băm mật khẩu BCrypt phải được kiểm soát bằng Rate Limiting nghiêm ngặt để không chiếm dụng quá 60% năng lực CPU của máy chủ, dành tài nguyên cho các luồng I/O nghiệp vụ.
- **Bộ Nhớ (Memory Footprint)**: Ứng dụng Spring Boot phải vận hành ổn định trong giới hạn cấp phát Heap `-Xms1g -Xmx2g`, không xảy ra hiện tượng tràn bộ nhớ (OutOfMemoryError) hoặc GC Pause kéo dài trên 100ms.

### 8.4. Tính Tương Thích & Mở Rộng (Compatibility & Maintainability - P0)
- **100% Backward Compatibility**: Giữ nguyên toàn bộ cấu trúc URL, tham số truy vấn, mã trạng thái HTTP thành công và cấu trúc JSON trả về của 18 API Pha 1.
- **Self-Documenting Code**: Toàn bộ các thay đổi phải được tài liệu hóa bằng Architecture Decision Records (ADRs) và cập nhật đồng bộ trong `static/openapi.yaml`.

---

## 9. CÁC PHƯƠNG ÁN KIẾN TRÚC KHẢ THI & TRADE-OFFS (ARCHITECTURE ALTERNATIVES)

### Bảng Đánh Giá Quyết Định Kiến Trúc Trọng Yếu

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ QUYẾT ĐỊNH 1: CHIẾN LƯỢC KIỂM SOÁT ĐỒNG THỜI CHO TỒN KHO & CHECKOUT                            │
├───────────────────┬──────────────────────────────────┬──────────────────────────────────────────┤
│ Phương Án         │ Ưu Điểm                          │ Nhược Điểm & Trade-offs                  │
├───────────────────┼──────────────────────────────────┼──────────────────────────────────────────┤
│ 1A. Pessimistic   │ - Đơn giản, trực quan.           │ - Giữ khóa dòng lâu trong transaction.   │
│ Locking           │ - Đảm bảo tính tuần tự tuyệt đối.│ - Giảm thông lượng checkout.             │
│ (SELECT FOR       │ - Dễ kiểm thử.                   │ - Nguy cơ Deadlock cao nếu không sắp xếp │
│  UPDATE)          │                                  │   thứ tự khóa chặt chẽ.                  │
├───────────────────┼──────────────────────────────────┼──────────────────────────────────────────┤
│ 1B. Atomic        │ - Hiệu năng cực cao (không giữ   │ - Cần đồng bộ lại JPA Persistence Context│
│ Conditional       │   khóa đọc trước).               │   (entityManager.refresh).               │
│ SQL Update        │ - Tận dụng tối đa tốc độ InnoDB. │ - Logic phức tạp hơn nếu đơn hàng có     │
│ (Khuyến nghị P0)  │ - Triệt tiêu hoàn toàn race condition│ nhiều món và cần rollback kho dở dang.│
├───────────────────┼──────────────────────────────────┼──────────────────────────────────────────┤
│ 1C. Optimistic    │ - Không khóa dòng CSDL.          │ - Tỷ lệ lỗi 409 tăng đột biến khi tải cao│
│ Locking           │ - Rất tốt cho hệ thống ít xung đột│  (nhiều khách cùng tranh 1 món hot).     │
│ (@Version)        │ - Chuẩn mực JPA/Hibernate.       │ - Client phải tự triển khai retry phức tạp│
└───────────────────┴──────────────────────────────────┴──────────────────────────────────────────┘
```

> [!IMPORTANT]
> **KẾT LUẬN CHO QUYẾT ĐỊNH 1**: Chọn **Phương án 1B (Atomic Conditional SQL Update)** làm chiến lược cốt lõi cho việc trừ kho khi checkout. Kết hợp bổ sung **Phương án 1C (`@Version`)** trên thực thể `Food` để bảo vệ các thao tác cập nhật toàn diện của Admin.

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ QUYẾT ĐỊNH 2: GIẢI PHÁP TRIỆT TIÊU VẤN NẠN N+1 QUERY TRÊN GET /api/orders                       │
├───────────────────┬──────────────────────────────────┬──────────────────────────────────────────┤
│ Phương Án         │ Ưu Điểm                          │ Nhược Điểm & Trade-offs                  │
├───────────────────┼──────────────────────────────────┼──────────────────────────────────────────┤
│ 2A. JOIN FETCH    │ - Chỉ sinh 1 câu SQL duy nhất.   │ - CỰC KỲ NGUY HIỂM: Hibernate phân trang │
│ trong JPQL Page   │ - Code ngắn gọn.                 │   trong bộ nhớ JVM (Warning HHH000104).  │
│                   │                                  │ - Kéo toàn bộ bảng orders về RAM $\to$ OOM│
├───────────────────┼──────────────────────────────────┼──────────────────────────────────────────┤
│ 2B. Two-Stage     │ - 100% an toàn phân trang tại DB.│ - Phát sinh 2 câu SQL thay vì 1 câu.     │
│ Query Fetching    │ - Kéo đúng các items của trang.  │ - Cần viết thêm 1 phương thức truy vấn   │
│ (Khuyến nghị P1)  │ - Không tốn RAM máy chủ.         │   trong Repository.                      │
├───────────────────┼──────────────────────────────────┼──────────────────────────────────────────┤
│ 2C. Hibernate     │ - Không cần sửa code Service.    │ - Vẫn phát sinh nhiều hơn 1 câu truy vấn │
│ Batch Size        │ - Cải thiện tự động cho toàn bộ  │   (gom nhóm theo batch).                 │
│ (@BatchSize = 50) │   các quan hệ Lazy khác.         │ - Không tối ưu tuyệt đối bằng Two-Stage. │
└───────────────────┴──────────────────────────────────┴──────────────────────────────────────────┘
```

> [!IMPORTANT]
> **KẾT LUẬN CHO QUYẾT ĐỊNH 2**: Chọn **Phương án 2B (Two-Stage Query Fetching)**. Đây là kỹ thuật chuẩn công nghiệp cho các bài toán phân trang quan hệ 1-N trong Spring Data JPA. Bổ sung cấu hình **Phương án 2C (`default_batch_fetch_size: 50`)** làm lớp lưới an toàn toàn cục.

---

## 10. KIẾN TRÚC MỤC TIÊU ĐỀ XUẤT (RECOMMENDED TARGET ARCHITECTURE)

Hệ thống Pha 2 giữ vững cấu trúc **Layered Monolith**, bổ sung các cơ chế bảo vệ giao dịch và tối ưu hóa truy cập dữ liệu:

```mermaid
flowchart TB
    Client["Client / k6 Workload Generator"]

    subgraph Security_Layer["Tầng Bảo Mật & Tiền Xử Lý (Spring Security)"]
        RateLimit["LoginRateLimiter Filter<br/>(Rate Limit nghiêm ngặt IP/Email)"]
        JWTFilter["Nimbus JWT Bearer Filter<br/>(RS256 Stateless Verification)"]
    end

    subgraph Web_Layer["Tầng Điều Khiển (Web MVC Controllers)"]
        UserController["UserController"]
        FoodController["FoodController"]
        CartController["CartController"]
        OrderController["OrderController"]
        GlobalErrors["GlobalErrors (@RestControllerAdvice)<br/>(Bắt lỗi 409 Conflict, 400 Validation)"]
    end

    subgraph Service_Layer["Tầng Nghiệp Vụ & Ranh Giới Giao Dịch (@Service)"]
        UserService["UserService"]
        FoodService["FoodService<br/>[Atomic Stock Logic]"]
        CartService["CartService<br/>[Cart Serialization]"]
        OrderService["OrderService<br/>[Lock Ordering food_id ASC]<br/>[Conditional State Machine]"]
    end

    subgraph Persistence_Layer["Tầng Truy Xuất Dữ Liệu (Spring Data JPA)"]
        FoodRepo["FoodRepository<br/>[Composite Indexidx_foods_status_cat]"]
        OrderRepo["OrderRepository<br/>[Two-Stage Fetching Queries]"]
        CartRepo["CartRepository"]
    end

    subgraph Database_Layer["Tầng Cơ Sở Dữ Liệu (MySQL 8.4 LTS InnoDB)"]
        DB[(MySQL 8.4 Database<br/>InnoDB Storage Engine<br/>CHECK Constraints: stock >= 0)]
    end

    Client --> RateLimit --> JWTFilter
    JWTFilter --> UserController & FoodController & CartController & OrderController
    UserController --> UserService
    FoodController --> FoodService
    CartController --> CartService
    OrderController --> OrderService
    
    FoodService --> FoodRepo
    CartService --> CartRepo
    OrderService --> OrderRepo & FoodRepo & CartRepo
    
    FoodRepo & OrderRepo & CartRepo --> DB
    GlobalErrors -.-> |Format Phản Hồi Chuẩn| Client
```

---

## 11. ĐẶC TẢ THAY ĐỔI DATABASE SCHEMA & API CONTRACT

### 11.1. Thay Đổi Database Schema (DDL Migration)
Tất cả các thay đổi schema phải được đóng gói vào tập tin migration `V2__phase2_concurrency_and_constraints.sql`:

```sql
-- ====================================================================
-- ByteMe Phase 2: Schema Migration Script (V2)
-- Description: Bổ sung version column cho Optimistic Locking,
--              ràng buộc CHECK và chỉ mục Composite Index.
-- ====================================================================

-- 1. Bổ sung cột VERSION phục vụ Optimistic Locking
ALTER TABLE `foods` ADD COLUMN `version` INT NOT NULL DEFAULT 0 AFTER `status`;
ALTER TABLE `orders` ADD COLUMN `version` INT NOT NULL DEFAULT 0 AFTER `status`;
ALTER TABLE `cart_items` ADD COLUMN `version` INT NOT NULL DEFAULT 0 AFTER `quantity`;

-- 2. Bổ sung Ràng Buộc Toàn Vẹn CHECK Constraints (Defense-in-Depth)
ALTER TABLE `foods` ADD CONSTRAINT `chk_foods_stock_quantity` CHECK (`stock_quantity` >= 0);
ALTER TABLE `foods` ADD CONSTRAINT `chk_foods_price` CHECK (`price` > 0.00);
ALTER TABLE `cart_items` ADD CONSTRAINT `chk_cart_items_quantity` CHECK (`quantity` > 0);
ALTER TABLE `order_items` ADD CONSTRAINT `chk_order_items_quantity` CHECK (`quantity` > 0);
ALTER TABLE `order_items` ADD CONSTRAINT `chk_order_items_unit_price` CHECK (`unit_price` >= 0.00);

-- 3. Bổ sung Composite Indexes phục vụ tối ưu hóa đường đọc
CREATE INDEX `idx_foods_status_cat_id` ON `foods` (`status`, `category_id`, `id`);
CREATE INDEX `idx_orders_user_status_created` ON `orders` (`user_id`, `status`, `created_at` DESC, `id` DESC);
CREATE INDEX `idx_order_items_order_id` ON `order_items` (`order_id`);
```

### 11.2. Hợp Đồng API (API Contract Compatibility)
- **100% Endpoint URLs, HTTP Methods và Request Body giữ nguyên vẹn**.
- **Mở rộng mã lỗi (Error Codes) có kiểm soát trong `ApiError`**:
  - `409 CONCURRENCY_CONFLICT`: Trả về khi phát hiện xung đột phiên bản dữ liệu hoặc tranh chấp khóa không thể giải quyết tức thì.
  - `400 OUT_OF_STOCK`: Giữ nguyên mã lỗi hiện hành khi số lượng hàng không đủ đáp ứng.
  - `400 INVALID_ORDER_STATUS`: Giữ nguyên mã lỗi khi yêu cầu chuyển đổi trạng thái không hợp lệ.

---

## 12. ĐẶC TẢ GIAO DỊCH & KIỂM SOÁT ĐỒNG THỜI (CONCURRENCY & TRANSACTION SPEC)

### 12.1. Quy Trình Checkout Chuẩn Hóa (Order Creation Flow)

```mermaid
sequenceDiagram
    autonumber
    actor C as Khách Hàng (Customer)
    participant Ctrl as OrderController
    participant Svc as OrderService
    participant FoodSvc as FoodService
    participant DB as MySQL InnoDB

    C->>Ctrl: POST /api/orders (DINE_IN/DELIVERY)
    Ctrl->>Svc: create(customerId, request)
    Note over Svc: 1. Khóa giỏ hàng & Lấy danh sách món
    Svc->>DB: SELECT * FROM cart_items WHERE cart_id = :cartId
    Note over Svc: 2. SẮP XẾP MÓN THEO food_id ASC (CHỐNG DEADLOCK)
    Note over Svc: 3. Trừ kho nguyên tử từng món
    loop Mỗi món theo thứ tự ID tăng dần
        Svc->>FoodSvc: reserveStockAtomic(foodId, quantity)
        FoodSvc->>DB: UPDATE foods SET stock_quantity = stock_quantity - :qty WHERE id = :id AND stock_quantity >= :qty
        alt Số dòng cập nhật == 0
            DB-->>FoodSvc: affectedRows = 0 (Hết hàng)
            FoodSvc-->>Svc: Ném OUT_OF_STOCK Exception
            Note over Svc: Transaction Rollback (Toàn bộ kho được hoàn trả)
            Svc-->>Ctrl: 400 Bad Request (OUT_OF_STOCK)
            Ctrl-->>C: Phản hồi lỗi hết hàng
        else Số dòng cập nhật == 1
            DB-->>FoodSvc: affectedRows = 1 (Thành công)
        end
    end
    Note over Svc: 4. Tạo Order & OrderItems Snapshot
    Svc->>DB: INSERT INTO orders ...
    Svc->>DB: INSERT INTO order_items ...
    Note over Svc: 5. Xóa sạch giỏ hàng
    Svc->>DB: DELETE FROM cart_items WHERE cart_id = :cartId
    Note over Svc: 6. Commit Transaction
    Svc-->>Ctrl: OrderDto
    Ctrl-->>C: 201 Created (/api/orders/{id})
```

### 12.2. Quy Trình Hủy Đơn Chuẩn Hóa (Order Cancellation Flow)
1. Giao dịch mở với mức cô lập `READ COMMITTED` hoặc `REPEATABLE READ`.
2. Thực thi câu lệnh chuyển đổi trạng thái có điều kiện:
   ```sql
   UPDATE orders 
   SET status = 'CANCELLED', cancelled_at = NOW(), version = version + 1 
   WHERE id = :orderId AND status = 'PENDING';
   ```
3. Kiểm tra số dòng bị ảnh hưởng:
   - Nếu `affectedRows == 0`: Ném `BusinessException("INVALID_ORDER_STATUS")` $\to$ Rollback, trả về HTTP 400.
   - Nếu `affectedRows == 1`: Tiếp tục bước hoàn trả tồn kho.
4. Lấy danh sách items của đơn hàng, sắp xếp theo `food_id ASC`.
5. Thực hiện hoàn kho nguyên tử cho từng món:
   ```sql
   UPDATE foods SET stock_quantity = stock_quantity + :qty WHERE id = :id;
   ```
6. Commit giao dịch.

---

## 13. ĐẶC TẢ BẢO MẬT & KHẢ NĂNG QUAN SÁT (SECURITY & OBSERVABILITY SPEC)

### 13.1. Bảo Mật Luồng Xác Thực (Auth Security)
- Giữ nguyên cấu hình mã hóa RSA 2048-bit cho Nimbus JWT.
- Giữ nguyên cấu hình thuật toán BCrypt cost factor = 10 để bảo vệ an toàn mật khẩu người dùng trước các cuộc tấn công Offline Brute-force.
- **Biện pháp cô lập**: Tinh chỉnh bộ lọc `LoginRateLimiter` để giới hạn tần suất đăng nhập ở mức tối đa 10 lần/phút trên mỗi địa chỉ IP, bảo vệ máy chủ không bị cạn kiệt CPU do các công cụ quét tự động.

### 13.2. Khả Năng Quan Sát (Observability & Logging)
- **Cấu hình Logging Giao Dịch**: Ghi log chi tiết khi phát hiện xung đột phiên bản (Optimistic Locking) hoặc Deadlock với định dạng chuẩn:
  `WARN [OrderService] Concurrency conflict detected on Order ID {}: expected version {}, rolling back.`
- **Giám Sát Bộ Kết Nối HikariCP**: Kích hoạt JMX metrics hoặc Spring Boot Actuator `/actuator/metrics/hikaricp.connections.active` và `hikaricp.connections.pending` để theo dõi tình trạng tranh chấp kết nối trong thời gian thực.

---

## 14. CHIẾN LƯỢC KIỂM THỬ (TESTING STRATEGY)

Hệ thống Pha 2 tuân thủ mô hình **Kim Tự Tháp Kiểm Thử (Testing Pyramid)** nghiêm ngặt:

```
          / \
         /   \       Benchmark Tải (k6 Scenarios B0–B7)
        /     \      [Đo lường sau khi hoàn tất triển khai]
       /───────\
      /         \     Kiểm Thử Tranh Chấp Đồng Thời (C01–C10)
     /           \    [MySQL Testcontainers, CountDownLatch, Multithreaded]
    /─────────────\
   /               \   Kiểm Thử Tích Hợp API & CSDL (Integration Tests)
  /                 \  [WebMvcTest, RestTemplate, Surefire 90 Baseline Tests]
 /───────────────────\
/                     \ Kiểm Thử Đơn Vị (Unit Tests)
─────────────────────── [Business Rules, Validations, State Transitions]
```

### Tiêu Chuẩn Bộ Kiểm Thử Concurrency Pha 2 (C01 đến C10)
Bộ kiểm thử `Phase1ConcurrencyProbe.java` hiện có sẽ được chuyển hóa thành bộ kiểm thử hồi quy chính thức `ConcurrencyCorrectnessTests.java`:
- **C01 (Stock Conservation)**: 100 luồng checkout đồng thời tranh chấp 10 món tồn kho $\to$ Khẳng định đúng 10 đơn được commit, 90 đơn bị từ chối, tồn kho cuối cùng = 0.
- **C02 (Single Cart Concurrency)**: 20 luồng cùng checkout từ 1 giỏ hàng $\to$ Khẳng định đúng 1 đơn thành công, các luồng còn lại nhận lỗi hợp lệ, không phát sinh lỗi HTTP 500.
- **C03 (Double Cancel)**: 2 luồng cùng hủy 1 đơn hàng $\to$ Khẳng định chỉ 1 luồng hủy thành công và hoàn kho đúng 1 lần duy nhất.
- **C04 (Confirm vs Cancel)**: Luồng Confirm và Cancel chạy song song $\to$ Khẳng định không xảy ra xung đột trạng thái lai tạp, kết quả cuối cùng phản ánh đúng trạng thái của giao dịch commit thành công.
- **C05 (Admin Update vs Checkout)**: Admin cập nhật thông tin đồng thời với khách đặt hàng $\to$ Khẳng định không bị mất mát số lượng tồn kho do ghi đè mù quáng.
- **C07 (Reverse Item Order Deadlock)**: 2 giỏ hàng chứa món theo thứ tự ngược nhau checkout cùng lúc $\to$ Khẳng định không phát sinh Deadlock 1213 nhờ cơ chế sắp xếp khóa `food_id ASC`.
- **C10 (Cart Concurrent Updates)**: 5 luồng cùng thêm món vào giỏ $\to$ Khẳng định số lượng cuối cùng bằng đúng 6 (không mất cập nhật).

---

## 15. KẾ HOẠCH TRIỂN KHAI CHI TIẾT (IMPLEMENTATION BACKLOG)

Dưới đây là danh mục toàn bộ các công việc kỹ thuật cần thực hiện ở giai đoạn tiếp theo, sắp xếp theo đúng thứ tự logic phụ thuộc:

| Task ID | Tiêu Đề Công Việc | Mục Tiêu Kỹ Thuật | Phạm Vi Mã Nguồn | Độ Phức Tạp | Ưu Tiên | Phụ Thuộc |
| :---: | :--- | :--- | :--- | :---: | :---: | :---: |
| **TSK-01** | Tạo DDL Migration V2 | Bổ sung cột `version`, ràng buộc `CHECK`, và các Composite Index | `resources/db/migration/V2__*.sql` | **S** | **P0** | Baseline |
| **TSK-02** | Bổ Sung Optimistic Locking vào Entities | Thêm annotation `@Version` vào `Food`, `Order`, `CartItem` | `entity/Food.java`, `Order.java`, `CartItem.java` | **S** | **P0** | TSK-01 |
| **TSK-03** | Chuẩn Hóa Handler Xung Đột 409 | Bắt `OptimisticLockingFailureException` và `CannotAcquireLockException` | `common/GlobalErrors.java` | **S** | **P0** | TSK-02 |
| **TSK-04** | Cài Đặt Atomic Conditional Stock Update | Xây dựng câu lệnh update tồn kho nguyên tử tại Repository | `repository/FoodRepository.java`, `service/FoodService.java` | **M** | **P0** | TSK-01 |
| **TSK-05** | Chuẩn Hóa Lock Ordering trong Checkout | Sắp xếp món theo `food_id ASC` trước khi trừ kho & tạo đơn | `service/OrderService.java` | **M** | **P0** | TSK-04 |
| **TSK-06** | Cài Đặt State Machine Chuyển Trạng Thái Nguyên Tử | Cập nhật trạng thái đơn và hoàn kho có kiểm tra phiên bản | `service/OrderService.java`, `repository/OrderRepository.java` | **M** | **P0** | TSK-02 |
| **TSK-07** | Bảo Vệ Đồng Thời Trên Giỏ Hàng | Chống Lost Update khi thêm/sửa giỏ hàng bằng atomic update / version | `service/CartService.java`, `repository/CartRepository.java` | **M** | **P0** | TSK-02 |
| **TSK-08** | Triệt Tiêu N+1 Query trên Order Listing | Cài đặt Two-Stage Query Fetching trong `OrderRepository` | `repository/OrderRepository.java`, `service/OrderService.java` | **M** | **P1** | TSK-01 |
| **TSK-09** | Tối Ưu Hóa Truy Vấn Tìm Kiếm | Tinh chỉnh câu query search tận dụng chỉ mục composite | `repository/FoodRepository.java` | **S** | **P1** | TSK-01 |
| **TSK-10** | Cân Bằng Cấu Hình Runtime | Thiết lập thông số Tomcat và HikariCP theo tỷ lệ tối ưu | `resources/application.yml` | **S** | **P1** | TSK-08 |
| **TSK-11** | Chuyển Hóa Bộ Test Concurrency C01–C10 | Chạy kiểm thử tự động xác minh toàn bộ 10 probes PASS | `src/test/java/org/example/concurrency/` | **L** | **P0** | TSK-05, TSK-06, TSK-07 |
| **TSK-12** | Kiểm Thử Hồi Quy Toàn Hệ Thống | Chạy toàn bộ 90 baseline tests đảm bảo zero regression | Toàn bộ `src/test/` | **M** | **P0** | TSK-11 |
| **TSK-13** | Cập Nhật OpenAPI & Tài Liệu Hoàn Công | Cập nhật mã lỗi 409 trong `openapi.yaml` và hoàn thiện ADRs | `static/openapi.yaml`, `docs/phase2/` | **S** | **P0** | TSK-12 |

---

## 16. SƠ ĐỒ PHỤ THUỘC (DEPENDENCY GRAPH)

```mermaid
graph TD
    TSK01["TSK-01: DDL Migration V2 (Schema, Version, Constraints)"]
    TSK02["TSK-02: Entities @Version Annotations"]
    TSK03["TSK-03: GlobalErrors HTTP 409 Conflict Handler"]
    TSK04["TSK-04: Atomic Stock Reservation Update"]
    TSK05["TSK-05: Lock Ordering (food_id ASC) Checkout Flow"]
    TSK06["TSK-06: Atomic Order State Transitions & Cancellation"]
    TSK07["TSK-07: Cart Serialization & Lost Update Defense"]
    TSK08["TSK-08: Two-Stage Fetching for N+1 Query Elimination"]
    TSK09["TSK-09: Search Query Optimization"]
    TSK10["TSK-10: Runtime Configuration Balancing"]
    TSK11["TSK-11: Formal Concurrency Suite (C01-C10 PASS)"]
    TSK12["TSK-12: Full Baseline Regression (90/90 Tests PASS)"]
    TSK13["TSK-13: Final Documentation, OpenAPI & ADRs"]

    TSK01 --> TSK02 & TSK04 & TSK08 & TSK09
    TSK02 --> TSK03 & TSK06 & TSK07
    TSK04 --> TSK05
    TSK05 & TSK06 & TSK07 --> TSK11
    TSK08 --> TSK10
    TSK10 & TSK11 --> TSK12
    TSK12 --> TSK13
```

---

## 17. TIÊU CHÍ NGHIỆM THU & ĐỊNH NGHĨA HOÀN THÀNH (ACCEPTANCE CRITERIA & DOD)

### 17.1. Tiêu Chí Nghiệm Thu Cho Từng Nhiệm Vụ (Task Acceptance Criteria)
- **AC-01 (Database Schema)**: Toàn bộ bảng CSDL được nâng cấp qua file migration V2; các cột `version`, chỉ mục và ràng buộc `CHECK` tồn tại đầy đủ và hoạt động chính xác trên MySQL 8.4.
- **AC-02 (Zero Overselling)**: Kiểm thử C01 với 100 luồng chạy đồng thời trên kho 10 sản phẩm không bao giờ để lọt quá 10 sản phẩm bán ra; tồn kho không âm.
- **AC-03 (Zero Deadlock 500)**: Kiểm thử C02, C07 không còn phát sinh lỗi `Deadlock (Error 1213)` gây sập HTTP 500; các trường hợp xung đột được bắt và trả về HTTP 409.
- **AC-04 (Cancellation Atomicity)**: Kiểm thử C03, C04 xác nhận mỗi đơn hàng chỉ hủy thành công 1 lần, hoàn kho chính xác 1 lần.
- **AC-05 (Cart Update Preservation)**: Kiểm thử C10 xác nhận 5 luồng cùng cập nhật giỏ hàng tăng đủ 5 đơn vị số lượng mà không bị mất mát cập nhật.
- **AC-06 (N+1 Query Elimination)**: Đo đạc thực tế xác nhận API `GET /api/orders` chỉ phát sinh $\le 2$ câu lệnh SQL cho một trang danh sách đơn hàng.
- **AC-07 (Baseline Regression)**: Toàn bộ 90 bài kiểm thử gốc của Pha 1 tiếp tục pass 100%.

### 17.2. Định Nghĩa Hoàn Thành Tổng Thể (Definition of Done - DoD)
Một tính năng hoặc nhiệm vụ chỉ được coi là **DONE** khi và chỉ khi:
1. Mã nguồn tuân thủ tiêu chuẩn thiết kế kiến trúc Layered Monolith, không can thiệp cấu trúc ngoài phạm vi được duyệt.
2. Không làm gãy bất kỳ API contract nào trong số 18 use cases hiện hữu.
3. Có đầy đủ Unit test và Testcontainers Integration test chứng minh tính đúng đắn trước và sau.
4. Kiểm thử hồi quy 90 baseline tests đạt tỷ lệ vượt qua **100% (90/90 PASS)**.
5. Kiểm thử Concurrency C01–C10 đạt tỷ lệ vượt qua **100% (10/10 PASS)**.
6. Tập tin tài liệu liên quan (`openapi.yaml`, ADR) được cập nhật đồng bộ.
7. Git working tree sạch sẽ, không chứa file rác hoặc thông tin nhạy cảm.

---

## 18. QUẢN TRỊ RỦI RO & BIỆN PHÁP GIẢM THIỂU (RISK REGISTER & MITIGATION)

| Mã Rủi Ro | Mô Tả Rủi Ro Kỹ Thuật | Mức Độ | Biện Pháp Giảm Thiểu Cụ Thể (Mitigation Strategy) |
| :---: | :--- | :---: | :--- |
| **RSK-01** | **JPA Stale Entity sau Atomic SQL Update** | **HIGH** | Khi chạy câu lệnh `UPDATE foods SET ...` trực tiếp, đối tượng `Food` trong EntityManager có thể lưu giá trị cũ. **Biện pháp**: Gọi `entityManager.refresh(food)` hoặc thiết kế phương thức cập nhật trả về số dư mới. |
| **RSK-02** | **Phá Vỡ Hợp Đồng API (API Regression)** | **HIGH** | Thêm trường hoặc đổi mã lỗi làm gãy client hiện tại. **Biện pháp**: Duy trì nghiêm ngặt định dạng `ApiError(status, code, message, path)`; chạy kiểm thử WebMvc sau mỗi commit. |
| **RSK-03** | **Tỷ Lệ Lỗi 409 Tăng Quá Cao Dưới Tải Lớn** | **MEDIUM** | Khi dùng Optimistic Locking, nhiều transaction bị từ chối cùng lúc. **Biện pháp**: Sử dụng Atomic SQL cho trừ kho (không fail nếu còn hàng); chỉ dùng `@Version` cho thao tác sửa thông tin tổng thể. |
| **RSK-04** | **Lỗi Khóa Ngoại Ngầm Định Tạo S-Lock** | **MEDIUM** | InnoDB tự động tạo S-lock trên bảng cha khi chèn vào bảng con. **Biện pháp**: Sắp xếp thao tác trừ kho trước khi chèn `order_items` và luôn tuân thủ thứ tự `food_id ASC`. |
| **RSK-05** | **Rò Rỉ File AI Cục Bộ (.agents, .ai-local)** | **CRITICAL** | File cấu hình AI bị commit nhầm lên GitHub. **Biện pháp**: Cấu hình bảo vệ vĩnh viễn trong `.git/info/exclude` và kích hoạt git hook chặn commit. |

---

## 19. HẠNG MỤC HOÃN LẠI & NGOÀI PHẠM VI (DEFERRED & OUT-OF-SCOPE ITEMS)

Hội đồng Kỹ thuật chính thức xác nhận các hạng mục sau **KHÔNG THỰC HIỆN** trong Pha 2:
1. **Phân rã Microservices**: Giữ nguyên kiến trúc Monolith để đảm bảo tính toàn vẹn giao dịch ACID trên một CSDL duy nhất. Việc chia tách microservices chỉ làm tăng độ phức tạp vận hành mà không mang lại lợi ích cho một nhà hàng đơn lẻ.
2. **Message Broker (Apache Kafka / RabbitMQ)**: Không đưa hệ thống hàng đợi phân tán vào luồng đặt hàng vì các thao tác trừ kho đòi hỏi tính nhất quán tức thì (Strong Consistency), không chấp nhận Eventual Consistency gây bán vượt tồn kho.
3. **Redis Caching Phân Tán**: CSDL MySQL 8.4 với InnoDB Buffer Pool đã đáp ứng thông lượng đọc thực đơn trên 2,100 RPS. Việc tích hợp Redis là over-engineering và phát sinh bài toán đồng bộ xóa cache phức tạp.
4. **Cổng Thanh Toán Trực Tuyến Thực Tế**: Tiếp tục duy trì mô hình thanh toán mô phỏng (`CASH`, `COD`, `BANK_TRANSFER`) như đặc tả Pha 1.
5. **Giao Diện Frontend**: Dự án tập trung 100% vào năng lực kỹ thuật và kiến trúc của hệ thống Backend.

---

## 20. CHECKLIST BÀN GIAO CHO KỸ SƯ PHÁT TRIỂN (DEVELOPER HANDOFF CHECKLIST)

Trước khi bắt tay vào viết bất kỳ dòng mã nào, kỹ sư phần mềm phải thực hiện đầy đủ checklist kiểm tra sau:

- [ ] **Môi Trường Sẵn Sàng**:
  - Đã cài đặt JDK 21 LTS (`java -version` trả về đúng 21.0.x).
  - Đã khởi động Docker Desktop Engine (Server version 29.x).
  - Đã kiểm tra cổng 3306 và 8080 không bị chiếm dụng bởi ứng dụng khác.
- [ ] **Khôi Phục Đúng Mốc Mã Nguồn**:
  - Đang làm việc trên nhánh `TungBeng`.
  - HEAD trỏ chính xác vào tag `p1-frozen-for-phase2` (`510f6415b6af535ceec77213f0b0c7d5082123f7`).
  - `git status` xác nhận working tree hoàn toàn sạch sẽ (0 modified tracked files).
- [ ] **Xác Nhận Baseline Regression Suite**:
  - Chạy lệnh: `.\mvnw.cmd test` (Windows) hoặc `./mvnw test` (Linux).
  - Kết quả kiểm thử gốc phải đạt chính xác: **Tests run: 90, Failures: 0, Errors: 0, Skipped: 0**.
- [ ] **Hiểu Rõ Quy Tắc Bất Khả Xâm Phạm**:
  - Không xóa bỏ hoặc làm giảm số lượng kiểm thử hiện có.
  - Không sửa đổi giá trị BCrypt cost factor = 10.
  - Không bỏ qua việc kiểm tra tính hợp lệ dữ liệu để chạy benchmark nhanh hơn.
  - Không commit trực tiếp lên nhánh `master` và không thực hiện `git push` khi chưa có phê duyệt.

---

## 21. KẾ HOẠCH BENCHMARK KAGGLE SAU TRIỂN KHAI (POST-IMPLEMENTATION BENCHMARK PLAN)

> [!NOTE]
> Hoạt động đo đạc tải trên môi trường đám mây Kaggle CPU được định vị là **Giai đoạn Đánh giá Hiệu quả Sau Triển Khai (Post-Implementation Evaluation)**. Tuyệt đối không thực hiện benchmark trong giai đoạn phân tích và thiết kế.

### Quy Trình Đo Đạc Định Lượng Sau Khi Hoàn Thành Code
Sau khi toàn bộ các task từ `TSK-01` đến `TSK-12` được nghiệm thu hoàn tất trên môi trường cục bộ, quy trình đánh giá trên Kaggle sẽ được kích hoạt theo 8 bước chuẩn mực:

```
[1. Đóng gói Artifact Pha 2] ──────────► [2. Tạo Kaggle Dataset Mới]
                                                  │
                                                  ▼
[4. Khởi chạy Spring Boot Pha 2] ◄───── [3. Cấu hình Kaggle CPU 4 vCPU]
              │
              ▼
[5. Thực thi Kịch bản Đối chiếu B0] ───► [6. Thực thi Bộ Kịch bản Mở rộng B1-B7]
                                                  │
                                                  ▼
[8. Lập Báo cáo So sánh P1 vs P2] ◄──── [7. Thu thập Trực quan Hóa & Raw CSV]
```

1. **Bước 1**: Biên dịch gói `target/application.jar` của Pha 2 và tạo bản sao `schema.sql`, `seed.sql`.
2. **Bước 2**: Upload các file trên lên Kaggle Datasets dưới dạng phiên bản mới (`v2-release`).
3. **Bước 3**: Mở file [`kaggle/script/byteme_kaggle_benchmark.ipynb`](../../kaggle/script/byteme_kaggle_benchmark.ipynb), cấu hình Accelerator: **None (CPU)** và Internet: **ON**.
4. **Bước 4**: Khởi chạy ứng dụng và kiểm tra Actuator Healthcheck cho đến khi trạng thái trả về `UP`.
5. **Bước 5**: Chạy kịch bản **B0 (Historical Baseline)** để đối chứng trực tiếp với mốc 99.48 RPS lịch sử của Pha 1 trên cùng môi trường phần cứng.
6. **Bước 6**: Chạy kịch bản **B1 (Menu Read)** và **B7 (Mixed Workload)** để ghi nhận sự cải thiện về thông lượng và độ trễ khi các thắt cổ chai được tháo gỡ.
7. **Bước 7**: Xuất file kết quả thô `k6_results.csv` và tạo biểu đồ so sánh tự động qua thư viện Pandas/Matplotlib.
8. **Bước 8**: Tổng hợp báo cáo nghiên cứu bóc tách tác động (Ablation Study) phân tích rõ ràng:
   - Tác động của việc triệt tiêu N+1 Query đến số lượng kết nối CSDL.
   - Tác động của Atomic Stock Reservation đến tỷ lệ thành công của các giao dịch checkout đồng thời.
   - Các hạn chế và bài học kinh nghiệm thu được từ quá trình tối ưu hóa.

---

## 22. MA TRẬN TRUY VẾT TOÀN DIỆN (TRACEABILITY MATRIX)

Ma trận dưới đây liên kết chặt chẽ từ phát hiện kiểm toán $\to$ yêu cầu đặc tả $\to$ nhiệm vụ triển khai $\to$ bài kiểm thử kiểm chứng $\to$ tiêu chí nghiệm thu:

| Vấn Đề Pha 1 (Finding) | Yêu Cầu Pha 2 (Requirement) | Mã Task Triển Khai | Kiểm Thử Kiểm Chứng (Test Case) | Tiêu Chí Nghiệm Thu (Acceptance Criterion) |
| :--- | :--- | :---: | :--- | :--- |
| **GAP-01: Bán vượt tồn kho (Overselling)** | `REQ-P0-01: Atomic Inventory Reservation` | `TSK-04`, `TSK-05` | `Phase1ConcurrencyProbe.probeC01_oversellingStockConservation` | 100 luồng đặt kho 10 $\to$ commit $\le 10$, tồn kho không âm, bảo toàn số lượng. |
| **GAP-02: Hoàn kho lặp lại khi hủy đơn** | `REQ-P0-02: Order Cancellation Atomicity` | `TSK-06` | `Phase1ConcurrencyProbe.probeC03_doubleCancelStockConservation` | 2 luồng cancel đồng thời $\to$ chỉ 1 luồng thành công, hoàn kho đúng 1 lần duy nhất. |
| **GAP-03: Xung đột trạng thái đơn hàng** | `REQ-P0-02: Order Cancellation Atomicity` | `TSK-06` | `Phase1ConcurrencyProbe.probeC04_cancelVersusConfirmStateRace` | Confirm và Cancel song song $\to$ trạng thái không lai tạp, timestamp nhất quán. |
| **GAP-04: Admin ghi đè mất tồn kho** | `REQ-P0-01: Atomic Inventory Reservation` | `TSK-02`, `TSK-04` | `Phase1ConcurrencyProbe.probeC05_adminUpdateFoodVersusCheckout` | Admin update tuyệt đối gặp checkout $\to$ trả 409 Conflict, không ghi đè mất tồn. |
| **GAP-05: Lost Update giỏ hàng** | `REQ-P0-03: Cart Serialization & Concurrency` | `TSK-07` | `Phase1ConcurrencyProbe.probeC10_cartItemUpdateLostUpdate` | 5 luồng cùng thêm món vào giỏ $\to$ số lượng tăng chính xác từ 1 lên 6. |
| **Deadlock 1213 khi Checkout đồng thời** | `REQ-P0-04: Resource Lock Ordering` | `TSK-05` | `Phase1ConcurrencyProbe.probeC07_lockOrderingDeadlockVulnerability` | Checkout giỏ hàng đảo thứ tự món $\to$ không bị Deadlock Error 1213, zero 500 errors. |
| **GAP-06: Vấn nạn N+1 Query (16 queries/req)** | `REQ-P1-01: N+1 Query Elimination` | `TSK-08` | `OrderRepositoryTest.testOrderListingQueryCount` | 1 request lấy danh sách 20 đơn hàng sinh $\le 2$ câu truy vấn SQL trên MySQL. |
| **GAP-07: Full Table Scan khi tìm kiếm** | `REQ-P1-02: Search & Index Optimization` | `TSK-01`, `TSK-09` | `FoodRepositoryTest.testExplainSearchActive` | Truy vấn lọc danh mục sử dụng đúng composite index, loại bỏ quét toàn bảng. |
| **Thiếu xử lý lỗi xung đột HTTP 409** | `REQ-P0-05: Conflict Error Handling` | `TSK-03` | `GlobalErrorsTest.testOptimisticLockingReturns409` | Ném `OptimisticLockingFailureException` trả về đúng HTTP 409 `CONCURRENCY_CONFLICT`. |
| **CSDL thiếu ràng buộc toàn vẹn CHECK** | `REQ-P1-03: Database Integrity Constraints` | `TSK-01` | `SchemaIntegrityTest.testCheckConstraintPreventsNegativeStock` | Chèn trực tiếp `stock_quantity = -1` bị MySQL từ chối bởi CHECK constraint. |

---

## KẾT LUẬN & TRẠNG THÁI BÀN GIAO

Bản đặc tả này đã hoàn thành việc khảo sát toàn diện, phân tích rạch ròi mọi khía cạnh kỹ thuật của Pha 1 và thiết lập bản thiết kế kiến trúc chi tiết, khả thi, có căn cứ thực nghiệm vững chắc cho Pha 2.

Toàn bộ các yêu cầu, ràng buộc, sơ đồ và ma trận truy vết đã được cấu trúc hóa chặt chẽ. Kỹ sư phát triển có thể sử dụng trực tiếp tài liệu này kết hợp cùng bản tóm tắt nhanh [`docs/phase2/PHASE2_DEVELOPER_HANDOFF.md`](./PHASE2_DEVELOPER_HANDOFF.md) để bắt đầu công việc triển khai mã nguồn ngay sau khi được Hội đồng Kiến trúc phê duyệt.
