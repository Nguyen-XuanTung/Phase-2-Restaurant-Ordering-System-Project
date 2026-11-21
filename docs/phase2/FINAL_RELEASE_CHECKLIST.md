# Checklist nghiệm thu phát hành Pha 2 — ByteMe Backend

- **Nhánh:** `TungBeng`
- **Mốc đối chứng Pha 1:** Commit `510f6415b6af535ceec77213f0b0c7d5082123f7` (tag `p1-frozen-for-phase2`)
**Trạng thái:** Đạt toàn bộ hạng mục kiểm tra, sẵn sàng để người dùng rà soát và commit/push.

---

## 1. Kiến trúc, mã nguồn & vệ sinh code

- [x] Bảo toàn ranh giới kiến trúc phân tầng `Package-by-Layer`: `ArchitectureTest` (**5/5 PASS**, ArchUnit 1.4.1).
- [x] Giữ nguyên hợp đồng 18 API (`UC01`–`UC18`) và cập nhật [`src/main/resources/static/openapi.yaml`](../../src/main/resources/static/openapi.yaml).
- [x] Khóa neo `users` (`UserRepository.lockIdForUpdate`), atomic stock SQL + `@Version`, `PersistenceContextSync.refreshIfManaged`, thứ tự `foodId ASC`, conditional order transition (`OrderRepositoryImpl` + `OrderDto.withTransition`), hợp đồng `ETag` / `If-Match` / `428` / `409`.
- [x] Two-Stage Fetching trên `OrderRepository.findPage` ($O(1) \le 3$ truy vấn SQL, 0 cảnh báo `HHH000104`), chỉ mục composite & 5 ràng buộc `CHECK` trong `V2`.
- [x] Chuẩn hóa `GlobalErrors` (ánh xạ ngoại lệ đồng thời và MySQL `1213`/`1205`, không nuốt `TransactionSystemException` ngoài lỗi concurrency, không ghi log SQL thô/PII) và `CorrelationIdFilter` (`X-Correlation-Id`).
- [x] Giữ nguyên các tệp đối chứng baseline [`src/test/java/org/example/Phase1ConcurrencyProbe.java`](../../src/test/java/org/example/Phase1ConcurrencyProbe.java) và [`docs/Project KTPM.md`](<../Project KTPM.md>), [`docs/architecture-single-restaurant.md`](../architecture-single-restaurant.md), [`docs/database-design.md`](../database-design.md).
- [x] Dọn dẹp code/script dư (`OrderWebTest.java` unused import, xóa `scripts/merge_results.py` và `scripts/__pycache__`, dọn trailing whitespace ở hai tài liệu đặc tả G0); `git diff --check` và `git diff --cached --check -- ":!*_k6.txt"` không báo lỗi whitespace/conflict (`exit 0`, giữ nguyên bản xuất thô `*_k6.txt` từ `k6`).

## 2. Database Migration & Hợp đồng CSDL

- [x] Flyway bật với `baseline-on-migrate: true`, `baseline-version: 1`, `validate-on-migrate: true` kết hợp `spring.jpa.hibernate.ddl-auto: validate`.
- [x] `Phase1BaselineValidator` kiểm tra 7 bảng, cột bắt buộc, chưa có `version` và dữ liệu sạch trước khi baseline.
- [x] Đã kiểm chứng cả nhánh fresh DB (`V1 -> V2`) lẫn nhánh nâng cấp từ `schema.sql` + `seed.sql` trong `DatabaseMigrationAndQueryTests` (**6/6 PASS**), bao gồm 5 ràng buộc `CHECK` (MySQL error `3819`) và kế hoạch `EXPLAIN`.
- [x] Kịch bản rollback thủ công V2 sẵn sàng tại [`docs/phase2/migrations/U2__phase2_rollback_manual.sql`](migrations/U2__phase2_rollback_manual.sql).

## 3. Kiểm thử tự động & Docker Compose End-to-End

- [x] **Maven Test Suite (`.\mvnw.cmd -B test`):** **111/111 PASS** trên **14** test classes (0 failures, 0 errors, 0 skipped), gồm `ConcurrencyCorrectnessTests` `C01`–`C11` (**11/11**), `DatabaseMigrationAndQueryTests` (**6/6**), `OrderIntegrationTest` (**14/14**), `AuthIntegrationTest` (**8/8**), `DatabaseDesignTests` (**10/10**), `ArchitectureTest` (**5/5**).
- [x] **Packaging (`.\mvnw.cmd -B -DskipTests package`):** Thành công, `target/application.jar` `SHA-256 = 2ac410953e9cde7c0236d9a14b28edb6cdd29abed64929582e19c05ba40993c0` (khớp bit-for-bit với `application-phase2.jar` chạy trên Kaggle).
- [x] **Docker Compose E2E cô lập (cổng `18081` / `13306`):** `scripts/test-endpoints.py` (`api_test_7156593a3498`) đạt **203/203 PASS** (`failed = 0`, `cleanupVerified = True`, `fatal = None`), kiểm tra `docker compose restart backend` phục hồi HTTP `200` với `17` món `ACTIVE`, sau đó `docker compose down -v` sạch sẽ mà không ảnh hưởng container `vcraft-*` khác.
- [x] **Reset Harness (`scripts/test_reset_database.py`):** **7/7 OK**.

## 4. Kaggle Cloud Benchmark đối chứng (`DONE`)

- [x] Dataset riêng tư `tungbeng/byteme-phase2-benchmark-dataset` (v1, 16 tệp gồm 15 artifact xác minh qua `SHA256SUMS.txt`).
- [x] Notebook riêng tư `tungbeng/byteme-phase-2-benchmark` (v1, **CPU `4 vCPU AMD EPYC 7B12`, ~31.3 GiB RAM, Ubuntu 24.04.5, MySQL 8.0.46, OpenJDK 21, k6 v0.56.0**) hoàn tất với `KernelWorkerStatus.COMPLETE`.
- [x] Pha 2 trên Kaggle chứng minh: **0 `5xx` deadlock** & **0 `400 EMPTY_CART`** & **100% bảo toàn tồn kho** (`275` suất món `14..18`, trái ngược Pha 1 dính `7` deadlock `5xx` và bán lố `+8` suất), **0 lỗi** trong `B4` (trái ngược Pha 1 dính `3` lỗi `Duplicate entry`), và giảm SQL `GET /api/orders` (`7.0 -> 3.0 Net Com_select`/req, `B5` RPS `626.73 -> 657.11`).
- [x] Trung thực đánh đổi kiến trúc & ngưỡng k6: ghi nhận rõ `B4` suy giảm thông lượng/độ trễ có chủ đích (`P95 = 397.10 ms > 300 ms` trên Kaggle; `133.51 ms` ở Local) do lock neo `users` tuần tự hóa 100 VUs trên 3 tài khoản; nhấn mạnh việc Kaggle đạt `KernelWorkerStatus.COMPLETE` không đồng nghĩa mọi ngưỡng hiệu năng k6 đều đạt (`B0`, `B1`, `B4` vượt ngưỡng độ trễ trên 4 vCPU với `BCrypt cost=10`).
- [x] Biểu đồ (`rps_comparison.png`, `p95_p99_latency_comparison.png`, `b6_status_and_b5_sql.png`), CSV và `kaggle_benchmark_summary.json` khớp 100% với tài liệu; log thô cỡ lớn chuyển sang `.local/kaggle-final-logs/`.

## 5. Tài liệu, bảo mật & vệ sinh Git trước bàn giao

- [x] Viết lại [`README.md`](../../README.md) gọn, rõ, đúng văn phong kỹ thuật, đồng bộ toàn bộ báo cáo Pha 2 và bổ sung [`FINAL_RELEASE_REPORT.md`](FINAL_RELEASE_REPORT.md).
- [x] Quét bảo mật: không có JWT token thật, khóa RSA `.pem`, mật khẩu DB hay thông tin nhạy cảm rò rỉ trong tài liệu hoặc mã nguồn.
- [x] Giữ nguyên trạng thái chưa tự ý `git commit` hay `git push`; cung cấp danh sách `FILES_TO_COMMIT` vs `FILES_TO_EXCLUDE` rõ ràng (loại trừ `.agents/`, `.ai-local/`, `.local/`, `kaggle/dataset/`, `*.jar`, `target/`, `__pycache__/`).
