# Checklist nghiệm thu phát hành Pha 2: ByteMe Backend

- **Nhánh:** `TungBeng`
- **Mốc đối chứng Pha 1:** Commit `510f6415b6af535ceec77213f0b0c7d5082123f7` (tag `p1-frozen-for-phase2`)
**Trạng thái:** Đạt toàn bộ hạng mục kiểm tra có mục tiêu, sẵn sàng để người dùng rà soát.

---

## 1. Kiến trúc, mã nguồn & vệ sinh code

- [x] Bảo toàn ranh giới kiến trúc phân tầng `Package-by-Layer`: `ArchitectureTest` (**5/5 PASS**, ArchUnit 1.4.1).
- [x] Giữ nguyên hợp đồng 18 API (`UC01` đến `UC18`) và cập nhật [`src/main/resources/static/openapi.yaml`](../../src/main/resources/static/openapi.yaml), gồm quyền `ADMIN` đọc món `INACTIVE`, precondition thống nhất cho `PUT /api/foods/{id}`, `ETag`/`If-Match` cho `DELETE /api/foods/{id}`, rate limit đăng ký và giới hạn kích thước body Auth (`413`).
- [x] Khóa neo `users` (`UserRepository.lockIdForUpdate`), atomic stock SQL + `@Version`, `PersistenceContextSync.refreshIfManaged`, thứ tự `foodId ASC`, conditional order transition (`OrderRepositoryImpl` + `OrderDto.withTransition`).
- [x] Two-Stage Fetching trên `OrderRepository.findPage` ($O(1) \le 3$ truy vấn SQL, 0 cảnh báo `HHH000104`), chỉ mục composite & 5 ràng buộc `CHECK` trong `V2`.
- [x] Chuẩn hóa `GlobalErrors`, `MySqlAccountRepository`, `AuthJsonAdvice` và `LoginRateLimiter`/`LoginIpFilter`: phân biệt mã lỗi SQL `22xxx` (`400`), `UNIQUE`/`FK`/`CHECK 3819` (`409`), `1213`/`1205` (`409`), lỗi nội bộ (`500`), giới hạn body `16384` byte (`413`), rate limit đăng ký độc lập (`30/900s`, `429` kèm `Retry-After`) và gắn `X-Correlation-Id`.
- [x] Bảo toàn mã nguồn nghiệp vụ Pha 1 (`p1-frozen-for-phase2`); tệp đối chứng [`src/test/java/org/example/Phase1ConcurrencyProbe.java`](../../src/test/java/org/example/Phase1ConcurrencyProbe.java) giữ nguyên kịch bản từ `6816a78` (chỉ sửa dấu `}` thừa ở `155f971`), và lưu ý rằng commit `69a1a55` về sau có chuẩn hóa lại định dạng 4 tài liệu Pha 1 [`docs/Project KTPM.md`](<../Project KTPM.md>), [`docs/architecture-single-restaurant.md`](../architecture-single-restaurant.md), [`docs/database-design.md`](../database-design.md) và [`docs/security-report.md`](../security-report.md).
- [x] Kiểm tra `git diff --check` đạt `exit 0`.

## 2. Database Migration & Hợp đồng CSDL

- [x] Flyway bật với `baseline-on-migrate: true`, `baseline-version: 1`, `validate-on-migrate: true` kết hợp `spring.jpa.hibernate.ddl-auto: validate` (giữ cấu hình HikariCP mặc định `10` trong `application.yml`; biến môi trường HikariCP `50` áp dụng cho cả hai bộ benchmark Local và Kaggle ở mốc `155f971`).
- [x] `Phase1BaselineValidator` kiểm tra 7 bảng, cột bắt buộc, chưa có `version` và dữ liệu sạch trước khi baseline.
- [x] Đã kiểm chứng cả nhánh fresh DB (`V1 -> V2`), nâng cấp từ `schema.sql` + `seed.sql` và rollback thủ công `U2` trên MySQL 8.4 cô lập trong `DatabaseMigrationAndQueryTests` (**7/7 PASS**), bảo toàn khóa ngoại `fk_orders_user` và migrate lại `V2` thành công.
- [x] Kịch bản rollback thủ công V2 đã sửa lỗi `ERROR 1553` tại [`docs/phase2/migrations/U2__phase2_rollback_manual.sql`](migrations/U2__phase2_rollback_manual.sql).

## 3. Kiểm thử tự động & Docker Compose End-to-End

- [x] **Maven Test Suite (`mvn -B test`, xác minh lại trên `HEAD` `5cf6aca`):** **123/123 PASS** trên **14** test classes (0 failures, 0 errors, 0 skipped), gồm `ConcurrencyCorrectnessTests` `C01` đến `C13` (**13/13**), `DatabaseMigrationAndQueryTests` (**7/7**), `OrderIntegrationTest` (**14/14**), `AuthIntegrationTest` (**10/10**), `DatabaseDesignTests` (**10/10**), `ArchitectureTest` (**5/5** cho ranh giới `..service..`).
- [x] **Packaging (`mvn -B -DskipTests package`):** Đóng gói `target/application.jar` thành công (mốc `c3f7ec2`: `SHA-256 = 64942E26230A88CA046AB72A88A23048D522C717B3FD9726F2EAEC948F5A4661`; mốc `69a1a55`: `SHA-256 = 99954A7166DA922303AF8730F484C5B10D2191BE5646B3185FD5CE516B9507CE`).
- [x] **Docker Compose E2E (`scripts/test-endpoints.py`, ghi nhận ở mốc `c3f7ec2`):** **211/211 PASS** trên stack cô lập `18081` / `13306` (`failed = 0`, `cleanupVerified = True`, `fatal = None`), kiểm tra `ADMIN` đọc/mở bán lại `INACTIVE`, `PUT` metadata bắt precondition và `DELETE` trả `ETag`; chưa chạy lại sau `69a1a55` và chưa bao phủ `POST /foods` `ETag`, `413` hay `429 REGISTER_RATE_LIMITED`.
- [x] **Reset Harness (`scripts/test_reset_database.py`, xác minh lại trên `HEAD` `5cf6aca`):** **7/7 OK** (unit test dùng mock `subprocess.run` kiểm tra chốt an toàn CLI của `scripts/reset-database.py`).

## 4. Kaggle Cloud Benchmark đối chứng (artifact `155f971`, không chạy lại sau đợt sửa cuối)

- [x] Dataset riêng tư `tungbeng/byteme-phase2-benchmark-dataset` (v1) và Notebook `tungbeng/byteme-phase-2-benchmark` (v1, CPU `4 vCPU AMD EPYC 7B12`, Ubuntu 24.04.5, MySQL 8.0.46, OpenJDK 21, k6 v0.56.0) ghi nhận kết quả tại thời điểm commit `155f971`.
- [x] Pha 2 ở `155f971` chứng minh: `0` `5xx` và `0` `400 EMPTY_CART`, bảo toàn `275/275` tồn kho món `14..18` (trái ngược Pha 1 bán lố `+8` suất; đối chiếu `server_phase1.log` cho thấy `7` HTTP `500` tại `/orders` và `2` `500` tại `/cart/items` xuất phát từ khóa lạc quan trên `CartItem` chưa có `@Version`, cộng `5` deadlock `1213` ánh xạ `409`), `0` lỗi trong `B4` (trái ngược Pha 1 dính `3` lỗi `Duplicate entry`), và giảm SQL `GET /api/orders` (`7.0 -> 3.0 Net Com_select`/req, `12.0 -> 8.0 Net Questions`/req). Lưu ý `EXPLAIN ANALYZE` quy mô `D1`..`D3` và quét lại OWASP ZAP sau Pha 2 chưa thực hiện.
- [x] Ghi nhận trung thực: `B4` suy giảm thông lượng/độ trễ có chủ đích (`P95 = 397.10 ms > 300 ms` trên Kaggle; `133.51 ms` ở Local) do lock neo `users`; trạng thái `COMPLETE` không đồng nghĩa mọi ngưỡng hiệu năng k6 đều đạt; `Idempotency-Key` giữ ở trạng thái `DEFERRED`.

## 5. Tài liệu, bảo mật & vệ sinh Git trước bàn giao

- [x] Đồng bộ [`README.md`](../../README.md), [`openapi.yaml`](../../src/main/resources/static/openapi.yaml), ADR và báo cáo Pha 2 trong phạm vi đợt sửa có mục tiêu.
- [x] Quét bảo mật: không có JWT token thật, khóa RSA `.pem`, mật khẩu DB hay thông tin nhạy cảm rò rỉ trong tài liệu hoặc mã nguồn.
- [x] Vệ sinh kho mã nguồn trước bàn giao: loại trừ các thư mục ghi chú cục bộ không theo dõi, `.local/`, `kaggle/dataset/`, `*.jar`, `target/`, `__pycache__/` khỏi phạm vi commit.
