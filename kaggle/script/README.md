# Công cụ và hướng dẫn chạy lại Benchmark trên Kaggle CPU

Thư mục này chứa kịch bản k6 (`B0` đến `B7`) và Jupyter Notebook thực thi benchmark đối chứng Phase 1 và Phase 2 trên môi trường cố định Kaggle CPU.

## 1. Cấu trúc thư mục

```text
kaggle/
├── script/
│   ├── README.md
│   ├── byteme_kaggle_benchmark.ipynb          # Notebook Kaggle Version 3 đã chạy thực tế
│   └── benchmarks/
│       ├── common.js                          # Tải dữ liệu tài khoản và helper k6
│       ├── b0_historical.js                   # B0: 500 VUs tải hỗn hợp nặng (gồm login BCrypt)
│       ├── b1_menu_read.js                    # B1: 300 VUs đọc thực đơn GET /api/foods
│       ├── b2_search_read.js                  # B2: 200 VUs tìm kiếm GET /api/foods/search
│       ├── b3_auth.js                         # B3: 50 VUs đăng nhập POST /api/auth/token
│       ├── b4_cart.js                         # B4: 100 VUs ghi/đọc giỏ hàng trên 3 tài khoản
│       ├── b5_order_list.js                   # B5: 100 VUs liệt kê đơn GET /api/orders
│       ├── b6_checkout.js                     # B6: 20 VUs tranh chấp tồn kho khi checkout
│       └── b7_mixed.js                        # B7: 200 VUs tải hỗn hợp
└── results/
    ├── phase1-baseline/                       # Lưu trữ baseline lịch sử Pha 1 (không sửa)
    └── phase2-final-kaggle/                   # Kết quả đối chứng chính thức từ Notebook Version 3
        ├── README.md
        ├── kaggle_environment_manifest.json
        ├── kaggle_benchmark_summary.json
        ├── kaggle_benchmark_raw_runs.json
        ├── kaggle_comparison.csv
        ├── kaggle_all_runs.csv
        ├── kaggle_b4_correctness.csv
        ├── kaggle_b6_breakdown.csv
        ├── kaggle_log_forensics.json
        ├── chart_rps_comparison.png
        ├── chart_latency_p95_p99.png
        ├── chart_b5_sql_and_perf.png
        ├── chart_b4_cart_tradeoff.png
        ├── chart_b6_inventory_conservation.png
        ├── chart_b6_checkout_and_locks.png
        └── raw/                               # 96 tệp log k6 và JSON thô (3 runs x 2 phases x B0..B7)
```

## 2. Quy trình đóng gói Dataset và tái lập trên Kaggle

1. **Đóng gói JAR sạch và tạo manifest kiểm toàn vẹn (`scripts/prepare-kaggle-dataset.py`):**
   Chạy từ thư mục gốc repository:
   ```powershell
   python -X utf8 scripts/prepare-kaggle-dataset.py
   ```
   Script sẽ tạo worktree sạch cho tag `p1-frozen-for-phase2` (`510f6415b6af535ceec77213f0b0c7d5082123f7`) để build `application-phase1.jar`, chạy `mvnw clean package -DskipTests` trên nhánh `TungBeng` để build `application-phase2.jar`, sao chép `benchmarks/*.js`, `schema.sql`, `seed.sql`, [reset-db.sql](../../scripts/reset-db.sql) vào `kaggle/dataset/`, sinh tệp `dataset_build_info.json` và `SHA256SUMS.txt`.

2. **Đẩy dataset lên Kaggle (`tungbeng/byteme-phase2-benchmark-dataset`):**
   Trên Windows, đổi thư mục làm việc vào `kaggle/dataset` rồi chạy `kaggle datasets version -p . -m "..."` (tránh truyền đường dẫn có `/` vào `-p` do lỗi đóng gói của `kaggle` CLI trên Windows). Dataset chạy thực nghiệm chính thức là **Version 2**.

3. **Chạy Notebook (`tungbeng/byteme-phase-2-benchmark`, Version 3):**
   - Bật tùy chọn **CPU only** (`enable_gpu: false`, `enable_tpu: false`) và bật Internet để cài MySQL 8.0, OpenJDK 21 và k6 `v0.56.0`.
   - Cấu trúc thực thi gồm 6 cell Python:
     1. Kiểm tra phần cứng, cài đặt MySQL `8.0.46`, OpenJDK `21.0.13.1`, k6 `v0.56.0`, đối chiếu toàn bộ checksum trong `SHA256SUMS.txt` và `dataset_build_info.json`, bật monitor `INNODB_METRICS` (`lock_deadlocks`, `lock_timeouts`).
     2. Định nghĩa helper khởi động Spring Boot với cùng JVM `-Xms2g -Xmx6g`, `Hikari=50`, `Tomcat=200`, biến `auth.login.*-limit=1000000`, phân tích `EXPLAIN`, đo `N+1` hiệu chuẩn, parser đọc `thresholds` của k6 (`True` = vi phạm ngưỡng, `False` = đạt ngưỡng), đối soát B4/B6 và quét log server.
     3. Chạy smoke test trên `B4` và `B6` để xác minh DB reset, token và bộ đếm hoạt động trước khi chạy chính thức.
     4. Thực hiện **3 cặp lần chạy độc lập (`Run 1..3`)** cho cả `phase1` và `phase2` trên trọn bộ `B0`..`B7`, có bước `warmup_server()`, đo `N+1` trước tải và reset database sạch trước các kịch bản ghi (`B4`, `B5`, `B6`, `B7`).
     5. Kiểm tra hợp lệ `P99_ms <= Max_ms`, tổng hợp median/mean/std/min/max và xuất toàn bộ tệp JSON, CSV và `raw/`.
     6. Đọc trực tiếp dữ liệu từ `kaggle_benchmark_summary.json` và `kaggle_benchmark_raw_runs.json` bằng `pandas`/`matplotlib` để vẽ và xuất 6 biểu đồ PNG (`savefig`).

## 3. Tài liệu tham chiếu

- Báo cáo kết quả Kaggle Version 3: [kaggle/results/phase2-final-kaggle/README.md](../results/phase2-final-kaggle/README.md)
- Phương pháp benchmark và sửa lỗi công cụ đo: [docs/phase2/benchmark-methodology.md](../../docs/phase2/benchmark-methodology.md)
- Script chạy local (tái sử dụng cùng logic kiểm tra ngưỡng và `P99`): [scripts/run-benchmarks.py](../../scripts/run-benchmarks.py)
