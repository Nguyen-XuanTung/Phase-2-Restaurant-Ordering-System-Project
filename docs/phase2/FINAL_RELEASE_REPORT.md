# Báo cáo hoàn thiện phát hành cuối — ByteMe Phase 2

- **Dự án:** ByteMe Restaurant Ordering Backend
- **Nhánh làm việc:** `TungBeng` (trên nền baseline Pha 1 `510f6415b6af535ceec77213f0b0c7d5082123f7`, tag `p1-frozen-for-phase2`)
- **Phiên bản đóng gói JAR:** `target/application.jar` (`SHA-256: 2ac410953e9cde7c0236d9a14b28edb6cdd29abed64929582e19c05ba40993c0`)
**Trạng thái phát hành:** `RELEASE_READY` (đã hoàn tất kiểm thử cục bộ, Docker Compose E2E, đối chứng Kaggle Cloud CPU và rà soát vệ sinh kho mã nguồn; chưa tự ý `git commit` hoặc `git push`).

---

## 1. Tóm tắt thay đổi kỹ thuật Pha 2

Giai đoạn 2 giữ nguyên 18 endpoint (`UC01`–`UC18`) và kiến trúc `Package-by-Layer` của Pha 1, đồng thời giải quyết các lỗ hổng đồng thời, quản trị nâng cấp CSDL và truy vấn đọc:

1. **Kiểm soát đồng thời & Đồ thị khóa không chu trình (`ADR-001`):**
   - **Khóa neo người dùng (`User Row Lock Anchor`):** `UserRepository.lockIdForUpdate` (`SELECT ... FOR UPDATE` trên `users`) chạy đầu giao dịch ghi trong `CartService` và `OrderService.create()`, tuần tự hóa các thao tác cùng tài khoản dưới `REPEATABLE READ` và ngăn trùng `uq_carts_user` khi tạo giỏ lần đầu.
   - **Tồn kho nguyên tử & Đồng bộ L1 chọn lọc:** `FoodRepositoryImpl` (`decrementStockAtomic`, `incrementStockAtomic`) kết hợp `@Version` trên `Food` và `PersistenceContextSync.refreshIfManaged` (tránh `em.clear()` làm mất trạng thái `Cart`/`Order`/`User`). Khi trừ kho trả về `0`, `FoodService.reserveStock()` gọi `findByIdForUpdate` để chẩn đoán chính xác `409 FOOD_UNAVAILABLE` khi Admin vừa ngừng bán món song song với checkout.
   - **Thứ tự khóa & Chuyển trạng thái đơn:** Sắp xếp món theo `foodId ASC` khi trừ và hoàn kho (giữ nguyên thứ tự giỏ hàng trong `OrderDto.items`); `OrderRepositoryImpl` (`cancelOrderAtomic`, `confirmOrderAtomic`, `advanceStatusAtomic`) ràng buộc trạng thái và `version` nguyên tử, dựng response qua `OrderDto.withTransition(...)` và chỉ gọi hoàn kho khi `affectedRows == 1`.
2. **Hợp đồng `ETag` / `If-Match` cho Quản trị Thực đơn (`ADR-002`):**
   - Trả `version` và header `ETag` trên `GET /api/foods/{id}`, `POST /api/foods`, `PUT /api/foods/{id}`; xả đồng bộ qua `findByIdForUpdate` + `saveChanges` (`saveAndFlush`).
   - Bắt buộc `If-Match` hoặc `expectedVersion` khi `PUT /api/foods/{id}` có `stockQuantity != null` (`428 VERSION_PRECONDITION_REQUIRED` nếu thiếu, `409 CONCURRENCY_CONFLICT` nếu lệch); giữ tương thích ngược khi sửa metadata (`stockQuantity == null`).
3. **Flyway Migration, Baseline Guard & Two-Stage Fetching (`ADR-003`):**
   - `Phase1BaselineValidator` kiểm tra đúng 7 bảng Pha 1, cột bắt buộc, chưa có `version` và không có dữ liệu bẩn trước khi Flyway baseline `V1__init_baseline_schema.sql` và chạy `V2__phase2_concurrency_and_constraints.sql` (3 cột `version`, 5 ràng buộc `CHECK`, 3 composite index) cùng `ddl-auto: validate` và `U2__phase2_rollback_manual.sql`. `seed.sql` giữ tách riêng.
   - `OrderRepository.findPage` (`findPageIds` $\to$ `findAllWithItemsByIds`) loại bỏ N+1 query và cảnh báo `HHH000104`, giữ cố định $\le 3$ câu SQL cho trang không rỗng ($\le 2$ câu cho trang rỗng).
4. **Chuẩn hóa ngoại lệ, Truy vết & Chính sách phạm vi (`ADR-004`):**
   - `CorrelationIdFilter` gán `X-Correlation-Id` cho response và SLF4J MDC; `GlobalErrors` ánh xạ lỗi lạc quan/bi quan và `TransactionSystemException` có nguyên nhân deadlock `1213` / lock-wait timeout `1205` sang HTTP `409` với thông điệp trung lập và log không chứa SQL thô/PII.
   - Giữ `Idempotency-Key` (`IMP-13`) ở trạng thái `DEFERRED` (nêu rõ giới hạn `400 EMPTY_CART` trong `openapi.yaml`); giữ nguyên HikariCP max `50` / Tomcat max `200` (`IMP-14`).

---

## 2. Tổng hợp bằng chứng kiểm thử và xác minh

| Hạng mục kiểm thử | Môi trường | Kết quả | Chi tiết chính |
| :--- | :--- | :--- | :--- |
| **Maven Test Suite (`.\mvnw.cmd -B test`)** | Windows + Docker MySQL 8.4 (Testcontainers) | **111/111 PASS** | 14 lớp test (`ArchitectureTest` 5/5, `DatabaseMigrationAndQueryTests` 6/6, `ConcurrencyCorrectnessTests` `C01`–`C11` 11/11, `OrderIntegrationTest` 14/14, `DatabaseDesignTests` 10/10, `AuthIntegrationTest` 8/8, và các unit/WebMvc test) |
| **Packaging JAR (`.\mvnw.cmd -B -DskipTests package`)** | Windows JDK 21.0.10 | **BUILD SUCCESS** | Tạo `target/application.jar`, SHA-256 `2ac410953e9cde7c0236d9a14b28edb6cdd29abed64929582e19c05ba40993c0` |
| **Docker Compose E2E (`scripts/test-endpoints.py`)** | Compose cô lập (`18081` / `13306`) + MySQL 8.4 | **203/203 PASS** | Run `api_test_7156593a3498`: `failed=0`, `cleanupVerified=True`, `fatal=None`; `docker compose restart backend` phục hồi HTTP `200` với `17` món `ACTIVE`; `docker compose down -v` sạch |
| **Reset Harness (`scripts/test_reset_database.py`)** | Windows Python 3 | **7/7 OK** | Xác minh logic dọn và khôi phục D0 của `scripts/reset-db.sql` |
| **N+1 SQL Audit (`GET /api/orders`)** | Local MySQL 8.4 & Kaggle MySQL 8.0.46 | **3.00 `Com_select`/req** | Local: 50 warm reqs (`Net Questions 8.00` vs 16 ở P1); Kaggle: 20 warm reqs (`Net Com_select 7.0 -> 3.0`, `Net Questions 12.0 -> 8.0`), audit phân trang `5/5` |
| **Kaggle Cloud Paired Benchmark (`B0`–`B7`)** | Kaggle CPU (`4 vCPU AMD EPYC 7B12`, ~31.3 GiB RAM, Ubuntu 24.04.5, MySQL 8.0.46, OpenJDK 21, `k6 v0.56.0`) | **`COMPLETE` (v1)** | Private kernel `tungbeng/byteme-phase-2-benchmark`; P2 `B6` `0` `5xx`, `0` `EMPTY_CART`, `inventory_conserved=true` (`275`), P2 `B4` `0` lỗi (`checks 100%`) |

---

## 3. Đối chiếu số liệu thực nghiệm (Phân tách Local vs Kaggle Cloud)

### 3.1. Kết quả Kaggle Cloud CPU (`tungbeng/byteme-phase-2-benchmark`, v1)

- **Nguồn dữ liệu:** [`kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json`](../../kaggle/results/phase2-final-kaggle/kaggle_benchmark_summary.json) & [`kaggle_environment_manifest.json`](../../kaggle/results/phase2-final-kaggle/kaggle_environment_manifest.json).
- **Artifact đối chứng:** `application-phase1.jar` (`14ee56eadd1b0dcfb799ae2468d97618fb5184800c61f60097096093ba7141d3`) vs `application-phase2.jar` (`2ac410953e9cde7c0236d9a14b28edb6cdd29abed64929582e19c05ba40993c0`); `b4_cart.js` cố định 17 món `ACTIVE`.

| Kịch bản | P1 RPS | P2 RPS | P1 P95 (ms) | P2 P95 (ms) | P1 P99 (ms) | P2 P99 (ms) | P1 Fail % | P2 Fail % | Kết quả đối chứng |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **B0** Historical Loop | 138.52 | 138.30 | 6,235.48 | 6,186.77 | 7,672.54 | 7,592.77 | 0.00% | 0.00% | Bão hòa BCrypt 500 VUs trên 4 vCPU |
| **B1** Menu Read | 1,488.72 | 1,407.51 | 102.24 | 113.55 | 159.91 | 192.71 | 0.00% | 0.00% | 300 VUs trên 4 vCPU vượt nhẹ ngưỡng `100ms`, 0 lỗi |
| **B2** Search Read | 1,448.72 | 1,420.40 | 45.71 | 49.91 | 70.51 | 73.33 | 0.00% | 0.00% | Đạt ngưỡng k6 (`p95 < 50ms`) |
| **B3** Auth Token | 29.33 | 29.28 | 421.03 | 421.71 | 460.96 | 474.88 | 0.00% | 0.00% | Trần CPU cứng của BCrypt cost=10 |
| **B4** Cart Ops | 625.71 | 274.23 | 55.02 | 397.10 | 74.03 | 470.90 | 0.01% | **0.00%** | P1 dính `3` lỗi `Duplicate entry`; P2 `0` lỗi (`checks 100%`), P95 tăng do lock neo 3 tài khoản |
| **B5** Order List | 626.73 | **657.11** | 67.65 | **54.58** | 94.66 | **83.23** | 0.00% | 0.00% | Cải thiện RPS +4.8%, P95 -19.3%, P99 -12.1% |
| **B6** Checkout Race | 154.69 | 118.24 | 28.14 | 70.94 | 34.95 | 89.97 | 47.89% | 47.18% | P1: `7` deadlock `5xx`, **oversell `+8` suất** (`283/275`); P2: **`0` `5xx`, `0` `EMPTY_CART`, bảo toàn 100%** |
| **B7** Mixed Workload | 514.91 | 504.10 | 347.55 | 424.33 | 1,708.81 | 1,632.43 | 0.00% | 0.00% | Đạt ngưỡng k6 (`checks 100%`, `45,510` reqs) |

*(Lưu ý đánh giá ngưỡng: trạng thái `KernelWorkerStatus.COMPLETE` trên Kaggle xác nhận toàn bộ thực nghiệm hoàn tất, không đồng nghĩa mọi ngưỡng độ trễ k6 đều đạt; trên hạ tầng dùng chung 4 vCPU, `B0`, `B1` và `B4` vượt ngưỡng `http_req_duration` do bão hòa BCrypt hoặc tranh chấp khóa dòng `users` trên 3 tài khoản.)*

Chi tiết và biểu đồ xem tại [`kaggle/results/phase2-final-kaggle/README.md`](../../kaggle/results/phase2-final-kaggle/README.md).

### 3.2. Kết quả Local Benchmark (`docs/phase2/benchmarks-local/all_results.json`)

Trên máy Windows + `byteme-bench-mysql`, Pha 2 đạt thông lượng cao hơn cho các kịch bản đọc (`B1`: `1,984.77` RPS, `P95 = 52.71 ms`; `B2`: `1,607.73` RPS, `P95 = 17.10 ms`; `B5`: `744.58` RPS, `P95 = 16.75 ms`; `B7`: `1,256.27` RPS, `P95 = 80.95 ms`, 0% lỗi). Trong phiên B6 Conservation Audit riêng sau `reset-db.sql`, Pha 2 xử lý `6,325` request với `166` đơn `201`, `2,992` `409`, `3` `400 EMPTY_CART`, `0` `5xx` và bảo toàn chính xác `275` suất tồn kho (`total_orders = 174`, `neg_stock_count = 0`).

### 3.3. Đánh đổi kiến trúc đã chấp nhận có chủ đích

1. **Xếp hàng trên `B4` khi ít tài khoản chịu nhiều luồng song song:** Khi 100 VUs cùng chia sẻ 3 tài khoản khách hàng, `UserRepository.lockIdForUpdate` buộc các giao dịch ghi giỏ trên cùng tài khoản tuần tự hóa dưới `REPEATABLE READ`, đẩy `P95` `B4` từ `55.02 ms -> 397.10 ms` (Kaggle) và `18.29 ms -> 133.51 ms` (Local) để đổi lấy `0` lost update và `0` lỗi trùng `uq_cart_items_cart_food`. Trong sản xuất với nhiều tài khoản phân tán, các khóa theo `userId` không xung đột chéo.
2. **Bảo toàn khóa trong `B6`:** `Innodb_row_lock` trên Kaggle tăng từ `453 waits / 5,404 ms` (P1) lên `3,290 waits / 83,442 ms` (P2), nhưng thông lượng chốt đơn thành công thực chất không giảm (`3.278/s` vs `3.283/s`, cùng `133` đơn) trong khi loại bỏ toàn bộ `7` deadlock `5xx` và `+8` suất bán lố.
3. **Bảo mật mật khẩu (`BCrypt cost=10`):** Giữ nguyên cost factor 10 tạo trần ~63 RPS (Local) và ~29 RPS (4 vCPU Kaggle) ở `B3`, là giới hạn vật lý mong muốn để bảo vệ mật khẩu.

---

## 4. Vệ sinh kho mã nguồn và danh sách commit

### Tệp đưa vào commit (`FILES_TO_COMMIT`)

- **Mã nguồn & cấu hình Pha 2:** `pom.xml`, `README.md`, `src/main/java/org/example/**`, `src/main/resources/{application.yml,static/openapi.yaml,db/migration/*}`, `src/test/java/org/example/**` (giữ nguyên `Phase1ConcurrencyProbe.java` ngoài dấu `}` đã sửa từ baseline).
- **Script hỗ trợ:** `scripts/prepare-kaggle-dataset.py`, `scripts/measure_n_plus_one.py`, `scripts/run-benchmarks.py`, `scripts/test-endpoints.py`, cùng xóa bỏ file chết `scripts/merge_results.py`.
- **Kaggle script & kết quả sạch:** `kaggle/script/{README.md,byteme_kaggle_benchmark.ipynb,benchmarks/{b4_cart.js,b6_checkout.js}}`, `kaggle/results/phase2-final-kaggle/{README.md,kaggle_environment_manifest.json,kaggle_benchmark_summary.json,kaggle_comparison.csv,rps_comparison.png,p95_p99_latency_comparison.png,b6_status_and_b5_sql.png,phase*_summary.json,phase*_k6.txt}`.
- **Tài liệu kỹ thuật Pha 2:** `docs/phase2/README.md`, `docs/phase2/adr/*`, `docs/phase2/migrations/U2__phase2_rollback_manual.sql`, `docs/phase2/benchmarks-local/*`, `docs/phase2/{PHASE2_SPEC_REVIEW_V1.md,PHASE2_SPEC_REVIEW_LOG.md,PHASE2_FINAL_REQUIREMENTS_AND_DESIGN_SPEC.md,PHASE2_DEVELOPER_HANDOFF.md,PHASE2_IMPLEMENTATION_REPORT.md,PHASE2_TEST_REPORT.md,PHASE1_VS_PHASE2_COMPARISON.md,PHASE2_REPORT_SUPPLEMENT.md,ByteMe_Phase1_Phase2_Final_Report.md,FINAL_RELEASE_CHECKLIST.md,FINAL_RELEASE_REPORT.md}`.

### Tệp bắt buộc loại trừ (`FILES_TO_EXCLUDE`)

- `.agents/`, `.ai-local/`, `.local/` (bao gồm `.local/docker-keys/`, `.local/endpoint-test-results.json`, `.local/kaggle-final-logs/`, `.local/kaggle-kernel-push/`).
- `kaggle/dataset/` (chứa JARs biên dịch, `dataset-metadata.json` và bản sao dữ liệu thử nghiệm, đã nằm trong `.gitignore`).
- `target/`, `.venv/`, mọi tệp `*.jar`, `*.pem`, và mọi thư mục `__pycache__/`.

### Lệnh đề xuất cho người dùng khi nghiệm thu xong

Kiểm tra lại danh sách thay đổi trước khi thao tác Git:

```sh
git status --short
```

Chạy stage theo allowlist, commit lên nhánh `TungBeng` và push:

```sh
git add pom.xml README.md src/ docs/phase2/ kaggle/script/ kaggle/results/phase2-final-kaggle/ scripts/prepare-kaggle-dataset.py scripts/measure_n_plus_one.py scripts/merge_results.py scripts/run-benchmarks.py scripts/test-endpoints.py
git diff --cached --stat
git commit -m "feat(phase2): finalize implementation, benchmarks and documentation"
git push origin TungBeng
```
