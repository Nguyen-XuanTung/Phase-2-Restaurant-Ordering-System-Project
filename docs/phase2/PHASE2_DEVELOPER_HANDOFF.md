# ByteMe Phase 2 — Quick Developer Handoff Guide

> **Dành cho Kỹ sư Phát triển Phần mềm (Developer Quick-Start Handoff)**  
> **Dự án:** ByteMe — Restaurant Ordering System Backend  
> **Nhánh:** `TungBeng` | **Baseline Tag:** `p1-frozen-for-phase2` (`510f6415`)  
> **Tài liệu Đặc tả Đầy đủ:** [`docs/phase2/PHASE2_FINAL_REQUIREMENTS_AND_DESIGN_SPEC.md`](./PHASE2_FINAL_REQUIREMENTS_AND_DESIGN_SPEC.md)

---

## 1. PHA 1 ĐÃ CÓ GÌ? (KHÔNG VIẾT LẠI TỪ ĐẦU)

Hệ thống Pha 1 đã hoàn thiện phần khung nghiệp vụ và đang chạy ổn định:
- **Ngôn ngữ & Framework**: Java 21 LTS, Spring Boot 3.5.16, Spring Data JPA / Hibernate 6.6.
- **Cơ sở dữ liệu**: MySQL 8.4 LTS InnoDB (7 bảng: `users`, `categories`, `foods`, `carts`, `cart_items`, `orders`, `order_items`).
- **Bảo mật**: Spring Security, JWT RS256 (khóa 2048-bit), BCrypt cost 10, phân quyền RBAC (`CUSTOMER`, `EMPLOYEE`, `ADMIN`).
- **18 REST API hoàn chỉnh**: Đăng ký/đăng nhập, xem thực đơn, tìm kiếm món ăn, quản trị món ăn (CRUD), giỏ hàng cá nhân, đặt hàng (checkout), xem chi tiết đơn, chuyển trạng thái đơn, và hủy đơn hàng.
- **Kiểm thử**: 90 bài test Surefire (Unit + WebMvc + Testcontainers MySQL) **đang PASS 100%**.
- **Tài liệu**: Hợp đồng OpenAPI 3.0 tĩnh tại `src/main/resources/static/openapi.yaml`.

---

## 2. NHỮNG LỖI & ĐIỂM NGHẼN BẮT BUỘC PHẢI SỬA

1. **Bán vượt tồn kho (Overselling)**: Kiểm tra tồn kho bằng mã Java in-memory không có khóa bảo vệ $\to$ 2 luồng checkout cùng lúc làm bán âm kho (Probe C01).
2. **Deadlock 1213 khi Checkout**: Chèn `order_items` giữ S-lock trên `foods`, sau đó trừ kho đòi X-lock $\to$ Sinh chu trình Deadlock vòng tròn giữa 2 đơn hàng, trả về HTTP 500 unhandled (Probe C07, Kịch bản tải B6).
3. **Mất cập nhật giỏ hàng (Lost Update)**: Thao tác thêm/sửa món trong giỏ không có `@Version` $\to$ Nhiều luồng cùng bấm bị mất dữ liệu cập nhật (Probe C10, Kịch bản tải B4).
4. **Tranh chấp hủy đơn & chuyển trạng thái**: 2 luồng cùng hủy 1 đơn hàng đều thành công và có thể hoàn kho 2 lần; Confirm và Cancel chạy song song sinh trạng thái lai tạp (Probe C03, C04).
5. **Admin ghi đè mất tồn kho**: Admin sửa thông tin món ăn bằng giá trị tuyệt đối ghi đè làm mất số lượng khách vừa đặt hàng (Probe C05).
6. **Vấn nạn N+1 Query trên `GET /api/orders`**: Duyệt lazy collection `order.getItems()` trong vòng lặp làm phát sinh 16–22 câu lệnh SQL phụ cho mỗi request (Kịch bản tải B5).
7. **Thiếu xử lý lỗi xung đột 409**: Ngoại lệ `OptimisticLockingFailureException` bị Spring Boot trả về HTTP 500 thay vì HTTP 409 `CONCURRENCY_CONFLICT`.

---

## 3. PHA 2 SẼ LÀM NHỮNG GÌ?

Xây dựng hệ thống theo mô hình **"Performance- and Concurrency-Improved Layered Monolith"**:
1. **Triệt tiêu Race Condition & Deadlock**:
   - Sử dụng **Atomic Conditional Update** (`UPDATE foods SET stock_quantity = stock_quantity - :qty WHERE id = :id AND stock_quantity >= :qty`) để trừ kho khi checkout.
   - Sắp xếp thứ tự các món ăn theo **`food_id ASC`** trước khi thao tác khóa/trừ kho trong giao dịch đặt hàng.
   - Bổ sung `@Version` trên các thực thể `Food`, `Order`, `CartItem`.
2. **Triệt tiêu N+1 Query**:
   - Áp dụng kỹ thuật **Two-Stage Query Fetching** trong `OrderRepository`: Lấy danh sách ID đơn hàng có phân trang trước, sau đó nạp chi tiết các đơn và items qua `IN (:orderIds)` trong câu truy vấn thứ hai $\to$ Cố định ở mức **2 câu lệnh SQL/request**.
3. **Gia cố tầng CSDL**:
   - Thêm ràng buộc `CHECK (stock_quantity >= 0)` và các Composite Indexes phục vụ tìm kiếm/lọc danh mục.
4. **Chuẩn hóa Error Handling**:
   - Bắt các biệt lệ tranh chấp khóa tại `GlobalErrors.java`, chuyển đổi thành HTTP 409 Conflict với mã lỗi `CONCURRENCY_CONFLICT`.

---

## 4. THỨ TỰ CÔNG VIỆC TRIỂN KHAI (IMPLEMENTATION ROADMAP)

Kỹ sư phát triển thực hiện tuần tự theo 13 bước trong Backlog:

```
[TSK-01: Schema Migration V2]
       │
       ▼
[TSK-02: Entities @Version] ─────────► [TSK-03: GlobalErrors 409 Handler]
       │
       ├─────────────────────────────► [TSK-06: Atomic Order State Transitions]
       │
       ├─────────────────────────────► [TSK-07: Cart Serialization & Defense]
       │
       ▼
[TSK-04: Atomic Stock Update]
       │
       ▼
[TSK-05: Lock Ordering (food_id ASC)]
       │
       ▼
[TSK-11: Chạy Bộ Concurrency Tests (C01–C10 PASS)]
       │
       ▼
[TSK-08: Two-Stage Fetching N+1] ───► [TSK-09: Tối ưu Index & Search] ───► [TSK-10: Cân bằng Runtime Pool]
       │
       ▼
[TSK-12: Full Baseline Regression (90/90 Tests PASS)]
       │
       ▼
[TSK-13: Cập nhật OpenAPI & Hoàn thiện Tài liệu Handoff]
```

---

## 5. CÁC QUY TẮC BẤT KHẢ XÂM PHẠM (STRICT GUARDRAILS)

1. **KHÔNG phá vỡ Hợp đồng API (API Contracts)**: Tuyệt đối không đổi URL, không đổi tên trường trong Request/Response JSON của 18 API Pha 1.
2. **KHÔNG hạ thấp tiêu chuẩn kiểm thử**:
   - Không được sửa giảm số lượng assertion trong các bài kiểm thử gốc.
   - Không được xóa bỏ kiểm thử hồi quy 90 tests.
3. **KHÔNG đổi BCrypt Cost Factor**: Giữ nguyên `cost = 10` trong `BCryptPasswordEncoder`.
4. **KHÔNG dùng `JOIN FETCH` collection kèm pagination một cách ngây thơ**: Tránh cảnh báo `HHH000104` gây phân trang trong bộ nhớ JVM (Memory OOM).
5. **KHÔNG đưa công nghệ phân tán phức tạp vào**: Tuyệt đối không cài đặt Microservices, Kafka, RabbitMQ, Redis khi chưa có bằng chứng thực nghiệm bắt buộc.
6. **KỶ LUẬT GIT**:
   - Không commit trực tiếp lên nhánh `master`.
   - Không thực hiện `git push` khi chưa có sự đồng ý của Hội đồng Kỹ thuật.
   - Luôn giữ các file `.agents/` và `.ai-local/` nằm ngoài git index thông qua `.git/info/exclude`.

---

## 6. KHI NÀO MỖI TASK ĐƯỢC COI LÀ HOÀN THÀNH (DEFINITION OF DONE)?

Một task chỉ được đánh dấu **DONE** khi thỏa mãn đồng thời:
- [ ] Code được tích hợp sạch sẽ, tuân thủ kiến trúc phân tầng.
- [ ] Có Unit test hoặc Testcontainers Integration test chứng minh chức năng hoạt động đúng.
- [ ] Không làm gãy bất kỳ bài kiểm thử nào trong số 90 baseline tests hiện có.
- [ ] Toàn bộ tài liệu DDL migration hoặc OpenAPI liên quan được cập nhật tương ứng.

---

## 7. CẦN KIỂM THỬ GÌ TRƯỚC KHI BÀN GIAO?

Trước khi tạo Pull Request hoặc bàn giao nghiệm thu, kỹ sư phải chạy và báo cáo kết quả của 3 bộ kiểm thử bắt buộc:

1. **Bộ Kiểm thử Hồi quy Cơ sở (Baseline Regression Suite)**:
   ```powershell
   .\mvnw.cmd test -Dtest=*Test
   ```
   *Yêu cầu*: **90/90 tests PASS**, không có bất kỳ Failure hay Error nào.
2. **Bộ Kiểm thử Tranh chấp Đồng thời (Concurrency Probe Suite C01–C10)**:
   ```powershell
   .\mvnw.cmd test -Dtest=Phase1ConcurrencyProbe
   ```
   *Yêu cầu*: Toàn bộ 10 kịch bản kiểm thử C01–C10 phải **PASS 100%**, xác nhận các bất biến tồn kho, trạng thái đơn và giỏ hàng được giữ vững tuyệt đối.
3. **Kiểm tra Số lượng Truy vấn N+1 (N+1 Query Verification)**:
   ```powershell
   python scripts/measure_n_plus_one.py
   ```
   *Yêu cầu*: Số lượng câu truy vấn SQL phát sinh cho 1 request `GET /api/orders` phải **$\le 2$ câu lệnh SQL**.
