<<<<<<< HEAD
# ByteMe · Đối chứng Pha 1 và Pha 2 trên Kaggle CPU

**Lần chạy ngày 09/12/2026.** Pha 2 giảm số câu SELECT khi đọc danh sách đơn từ 7 xuống 3 mỗi request và bảo toàn đủ 275 suất khi đặt hàng đồng thời. Chi phí rõ nhất xuất hiện khi nhiều người dùng ảo cùng sửa ba giỏ hàng. P95 của B4 tăng từ 102.84 lên 623.75 ms.

## Nguồn và môi trường đo

[Notebook](../../script/byteme_kaggle_benchmark.ipynb) chạy lần lượt hai JAR trên cùng máy. [Manifest](kaggle_environment_manifest.json) ghi nhận môi trường lúc 07:58:32 UTC ngày 09/12/2026. Hai cột Pha 1 và Pha 2 bên dưới đều lấy từ lần chạy này. [Kết quả Pha 1 lịch sử](../phase1-baseline/README.md) và [kết quả local](../../../docs/phase2/benchmarks-local/all_results.json) được lưu riêng.

| Thành phần | Cấu hình chung |
|---|---|
| Phần cứng | 4 vCPU Intel Xeon 2.20 GHz, RAM khoảng 31.35 GiB |
| Hệ điều hành và công cụ | Ubuntu 24.04.5 LTS, MySQL 8.0.46, OpenJDK 21.0.13.1, k6 v0.56.0 |
| Ứng dụng | JVM `-Xms2g -Xmx6g`, HikariCP tối đa 50 kết nối, Tomcat tối đa 200 luồng, `open-in-view=false`, BCrypt cost 10 |
| Đăng nhập | Notebook đặt giới hạn theo IP và email lên 1,000,000 lượt mỗi 900 giây để đo tải. Cần đánh giá riêng chính sách giới hạn mặc định. |

Manifest định danh bản chạy bằng SHA-256. Dữ liệu lưu trong thư mục này chưa xác định commit nguồn hay phiên bản notebook trên Kaggle.

| Tệp | SHA-256 |
|---|---|
| `application-phase1.jar` | `135a165187c86ec2371b7b0cc275e88813fee76bdf7ba1f6207a67011fbb8caf` |
| `application-phase2.jar` | `8baffb3546996e9b0c99efd978a3389e4d06c8421e409330f1f7378de28f46a8` |

## Kết quả B0–B7

Mỗi ô ghi **Pha 1 → Pha 2**. RPS đếm mọi HTTP request trong kịch bản mỗi giây. P95 là thời gian mà 95% request hoàn tất trong khoảng đó hoặc nhanh hơn. Bảng lấy từ [JSON tổng hợp](kaggle_benchmark_summary.json), làm tròn đến hai chữ số, riêng tỷ lệ lỗi B4 giữ bốn chữ số để thấy một request lỗi. [CSV](kaggle_comparison.csv) có thêm tổng số request và độ trễ lớn nhất.

| Kịch bản | RPS | P50 (ms) | P95 (ms) | P99 (ms) | HTTP lỗi (%) | Mã thoát k6 |
|---|---:|---:|---:|---:|---:|---:|
| B0 · Tải lịch sử | 99.50 → 98.08 | 1058.56 → 1036.36 | 8677.39 → 9075.08 | 10551.75 → 10619.13 | 0.00 → 0.00 | 99 → 99 |
| B1 · Thực đơn | 1110.98 → 897.96 | 39.01 → 56.99 | 168.27 → 229.24 | 295.30 → 391.74 | 0.00 → 0.00 | 99 → 99 |
| B2 · Tìm kiếm | 1175.53 → 1062.41 | 14.44 → 18.58 | 86.64 → 114.20 | 118.40 → 152.43 | 0.00 → 0.00 | 0 → 0 |
| B3 · Đăng nhập | 21.80 → 21.72 | 221.38 → 218.44 | 597.80 → 610.18 | 640.76 → 672.23 | 0.00 → 0.00 | 0 → 0 |
| B4 · Giỏ hàng | 479.64 → 188.47 | 38.77 → 108.30 | 102.84 → 623.75 | 137.76 → 738.10 | 0.0035 → 0.0000 | 0 → 99 |
| B5 · Danh sách đơn | 487.34 → 515.56 | 24.04 → 20.99 | 118.22 → 101.16 | 150.18 → 131.41 | 0.00 → 0.00 | 0 → 0 |
| B6 · Đặt đơn | 142.90 → 99.66 | 16.05 → 39.59 | 37.54 → 99.16 | 49.41 → 125.57 | 46.85 → 46.09 | 0 → 0 |
| B7 · Tải hỗn hợp | 382.03 → 369.60 | 83.51 → 84.06 | 486.48 → 715.81 | 2607.03 → 2312.39 | 0.00 → 0.00 | 99 → 0 |

![RPS và P95 của tám kịch bản](kaggle_rps_p95_comparison.png)

### Đọc kết quả k6

Theo [các kịch bản k6](../../script/benchmarks/), mã 99 cho biết có ngưỡng bị vượt. Pha 2 đạt 4 trong 7 kịch bản có ngưỡng (B2, B3, B5, B7). B3 chỉ đặt ngưỡng tỷ lệ lỗi. B6 không đặt ngưỡng nên cần xem số đơn, trạng thái HTTP và kiểm toán kho.

- **B0 và B1** đều vượt ngưỡng P95 ở cả hai pha. Giới hạn lần lượt là 500 và 100 ms. B0 có một lần đăng nhập trong mỗi vòng bốn request. B1 chỉ đọc thực đơn.
- **B4** dùng tối đa 100 VU chia sẻ 3 tài khoản, đọc giỏ hoặc thêm một trong 17 món đang bán. [Pha 1](phase1_B4_k6.txt) có 1 request lỗi trên 28,933, ở bước thêm món. [Pha 2](phase2_B4_k6.txt) có 0 lỗi trên 11,366 request nhưng vượt cả ngưỡng P95 (300 ms) và P99 (600 ms).
- **B7** không gồm checkout. Pha 2 đạt ngưỡng P99 dưới 2,500 ms trong khi Pha 1 vượt ngưỡng này. P95 vẫn tăng và RPS giảm.

## B5 · Truy vấn và phân trang

Trong phép đo SQL riêng gồm 20 request sau khi làm nóng, mỗi trang trả 5 đơn. `Com_select` giảm từ 7 xuống 3 mỗi request (giảm 57.1%), `Questions` giảm từ 12 xuống 8. Cả hai pha đạt 5/5 kiểm tra về tổng số đơn, trang không trùng, thứ tự thời gian, quyền sở hữu và chi tiết món. Khi đo tải, RPS tăng 5.8% và P95 giảm 14.4%.

## B6 · Đặt đơn đồng thời và bảo toàn tồn kho

[Kịch bản B6](../../script/benchmarks/b6_checkout.js) chạy 40 giây, tối đa 20 VU chia sẻ 3 tài khoản. Mỗi vòng gửi một yêu cầu thêm món rồi một yêu cầu đặt đơn. Bảng sau tách riêng phản hồi đặt đơn khỏi tổng số HTTP request.

| Chỉ số | [Pha 1](phase1_B6_k6.txt) | [Pha 2](phase2_B6_k6.txt) |
|---|---:|---:|
| Tổng HTTP request, gồm cả đăng nhập ban đầu | 5,759 | 4,027 |
| Lượt đặt đơn | 2,878 | 2,012 |
| HTTP 201 | 186 | 156 |
| Đơn thành công/giây theo thời lượng notebook ghi nhận | 4.604 | 3.851 |
| HTTP 409 | 2,666 | 1,841 |
| HTTP 400 | 4 | 15 |
| HTTP 5xx | 22 | 0 |
| Số lần chờ khóa dòng InnoDB | 519 | 3,181 |
| Tổng thời gian chờ khóa dòng (ms) | 7,961 | 103,378 |
| Số đơn trong DB sau chạy, gồm 8 đơn mẫu | 194 | 164 |

Pha 2 có 1,856/4,027 request bị k6 tính vào `http_req_failed` (46.09%), đúng bằng 1,841 phản hồi 409 cộng 15 phản hồi 400. Hai kiểm tra của script chấp nhận 201, 400 và 409 nên cả 4,024 lượt kiểm tra đều đạt. Script gộp theo HTTP status. Các tên bộ đếm `checkout_deadlocks` và `checkout_empty_cart_400` chưa đủ để xác định deadlock, giỏ rỗng hay nguyên nhân cụ thể của từng lỗi.

### Đối soát theo món

Với từng món, tồn cuối cộng số suất trong các đơn mới phải bằng tồn đầu. Cả hai pha đều không có tồn âm, nhưng chỉ Pha 2 khớp cả 5 món.

| Món | Tồn đầu | Pha 1 · tồn cuối + đã bán | Pha 2 · tồn cuối + đã bán |
|---|---:|---:|---:|
| 14 | 80 | 41 + 42 = 83 | 42 + 38 = 80 |
| 15 | 30 | 0 + 31 = 31 | 0 + 30 = 30 |
| 16 | 45 | 5 + 42 = 47 | 14 + 31 = 45 |
| 17 | 70 | 29 + 45 = 74 | 30 + 40 = 70 |
| 18 | 50 | 2 + 49 = 51 | 16 + 34 = 50 |
| **Tổng** | **275** | **77 + 209 = 286** | **102 + 173 = 275** |

![Số truy vấn B5 và phân bố phản hồi B6](kaggle_b5_b6_correctness.png)

Notebook đặt tên hai cột là `400 EMPTY_CART` và `5xx Deadlock`. Khi trích dẫn hình gốc, dùng số phản hồi HTTP 400 và 5xx như trong bảng trên.

## Phạm vi kết luận

Đây là một lượt đối chứng trên cùng máy. B4 và B6 tập trung tải vào ba tài khoản. Kết quả cho thấy chi phí khi có tranh chấp cao, chưa cho biết độ trễ khi mỗi khách có tài khoản riêng. Bộ dữ liệu chưa có chuỗi đo CPU hay hàng đợi kết nối để xác định riêng ảnh hưởng của BCrypt, Tomcat và HikariCP.

Xem [hướng dẫn chạy lại](../../script/README.md) và [phương pháp đo](../../../docs/phase2/benchmark-methodology.md). Mỗi pha có tệp `phase{1,2}_B{0..7}_summary.json` và `phase{1,2}_B{0..7}_k6.txt` để đối chiếu từng kịch bản.
=======
# Kết quả benchmark đối chứng Phase 1 và Phase 2 trên Kaggle CPU

Tài liệu này ghi nhận kết quả thực nghiệm đối chứng giữa Phase 1 (nhánh đóng băng `p1-frozen-for-phase2`) và Phase 2 trên cùng cấu hình phần cứng Kaggle CPU ([notebook Kaggle Version 3](https://www.kaggle.com/code/tungbeng/byteme-phase-2-benchmark), mã nguồn tại [byteme_kaggle_benchmark.ipynb](../../script/byteme_kaggle_benchmark.ipynb)). Số liệu được trích trực tiếp từ các tệp xuất của notebook trong thư mục này, gồm [kaggle_benchmark_summary.json](kaggle_benchmark_summary.json), [kaggle_comparison.csv](kaggle_comparison.csv), [kaggle_all_runs.csv](kaggle_all_runs.csv), [kaggle_b4_correctness.csv](kaggle_b4_correctness.csv), [kaggle_b6_breakdown.csv](kaggle_b6_breakdown.csv), [kaggle_environment_manifest.json](kaggle_environment_manifest.json) và [kaggle_log_forensics.json](kaggle_log_forensics.json).

Quy ước làm tròn hiển thị áp dụng thống nhất: 2 chữ số thập phân cho RPS, độ trễ (ms), tỷ lệ lỗi HTTP (%) và phần trăm thay đổi (tính từ giá trị gốc chưa làm tròn trong `kaggle_benchmark_summary.json`); 3 chữ số thập phân cho tốc độ tạo đơn thành công (`checkout_success_rps`); số nguyên chính xác cho số lượng đơn, tồn kho, lượt khóa và mã lỗi.

---

## 1. Phiên bản được đo và môi trường thực nghiệm

| Hạng mục | Phase 1 (Baseline) | Phase 2 (Sau cải tiến) |
|---|---|---|
| Tham chiếu Git | Tag `p1-frozen-for-phase2` (`510f6415b6af535ceec77213f0b0c7d5082123f7`) | Nhánh `TungBeng`, mã nguồn ứng dụng tại `69a1a55d4156cb500edc9e1a32269398bd598516` (`HEAD` build dataset: `c4835df59213033563e07b35dcda6be2079eb783`) |
| Tên tệp JAR | `application-phase1.jar` | `application-phase2.jar` |
| SHA-256 của JAR | `187f7af47fb56ee6d3ad3136ebc46eac232d53b26a8010b1149fbfa30a5c2224` | `e375c0d98626c7450ed48d7e8ba05014f074d050e8c5d10d95168cb7bb4fc13` |
| Phiên bản dataset | Kaggle Dataset `tungbeng/byteme-phase2-benchmark-dataset` Version 2 (16 tệp, xác minh `SHA256SUMS.txt` và `dataset_build_info.json`) | Dùng chung cùng một dataset và cùng phiên chạy Kaggle Version 3 |

Thông số phần cứng và phần mềm ghi nhận trong [kaggle_environment_manifest.json](kaggle_environment_manifest.json):
- CPU và bộ nhớ: `Intel(R) Xeon(R) CPU @ 2.20GHz` (4 vCPU, 2 core, 2 thread/core), RAM `32,869,284 kB` (~31.35 GiB), không bật GPU hay TPU.
- Hệ điều hành và runtime: Ubuntu `24.04.5 LTS`, OpenJDK `21.0.13.1`, k6 `v0.56.0`.
- Cơ sở dữ liệu: MySQL `8.0.46-0ubuntu0.24.04.6`, mức cô lập `REPEATABLE-READ`, `innodb_lock_wait_timeout = 50` giây, `innodb_deadlock_detect = 1`, `max_connections = 151`, đã bật `INNODB_METRICS` (`lock_deadlocks`, `lock_timeouts`). Lý do khác phiên bản so với MySQL 8.4 trong Docker/Testcontainers: kho gói apt của Ubuntu 24.04 trên Kaggle chỉ cung cấp MySQL `8.0.x`.
- Cấu hình ứng dụng khi đo: `-Xms2g -Xmx6g`, `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=50`, Tomcat `threads.max=200`, `open-in-view=false`, BCrypt cost `10`. Để kịch bản k6 `B0`/`B3` không bị giới hạn 429 khi đăng nhập lặp lại trên cùng tài khoản thử nghiệm, riêng môi trường benchmark đặt `auth.login.email-limit=1000000`, `auth.login.ip-limit=1000000`, cửa sổ 900 giây.
- Số lần chạy: smoke test ban đầu (`B4_smoke` và `B6_smoke` đều đạt correctness `PASS`), sau đó 3 cặp lần chạy độc lập đầy đủ `B0` đến `B7` cho cả hai pha trong cùng một phiên notebook (`4,122.35` giây).

---

## 2. Kết quả tổng hợp B0 đến B7 (3 cặp lần chạy độc lập)

Bảng dưới đây dùng trung vị (median) qua 3 lần chạy làm đại diện chính, kèm khoảng `[min..max]`, giá trị trung bình (`mean`) và độ lệch chuẩn mẫu (`sd`). Kết quả **Threshold** (ngưỡng độ trễ/lỗi của k6) và **Correctness** (đối soát dữ liệu MySQL và log sau khi chạy) được tách làm hai cột độc lập.

| Kịch bản | Pha | RPS Median `[min..max]` (Mean ± SD) | Delta RPS | P95 ms Median `[min..max]` | P99 ms Median `[min..max]` | Delta P95 / P99 | Fail HTTP | Threshold k6 | Correctness DB |
|---|---|---|---|---|---|---|---|---|---|
| B0 (500 VUs hỗn hợp nặng) | P1 | 84.75 `[80.82..85.52]` (83.70 ± 2.52) | - | 10440.57 `[10413.85..10554.41]` | 11843.04 `[11795.94..12581.39]` | - | 0.00% | `0/3 PASS` (vượt P95<500, P99<1200) | `3/3 PASS` |
| B0 (500 VUs hỗn hợp nặng) | P2 | 83.44 `[81.80..84.68]` (83.31 ± 1.44) | -1.54% | 10574.75 `[10481.13..10646.95]` | 12042.13 `[11791.38..12167.09]` | +1.29% / +1.68% | 0.00% | `0/3 PASS` (vượt P95<500, P99<1200) | `3/3 PASS` |
| B1 (300 VUs đọc thực đơn) | P1 | 1081.66 `[985.73..1116.82]` (1061.40 ± 67.85) | - | 179.22 `[167.42..194.50]` | 306.01 `[305.15..329.03]` | - | 0.00% | `0/3 PASS` (vượt P95<100, P99<300) | `3/3 PASS` |
| B1 (300 VUs đọc thực đơn) | P2 | 905.69 `[887.99..1012.90]` (935.53 ± 67.59) | -16.27% | 217.99 `[199.23..227.36]` | 406.15 `[344.80..449.52]` | +21.63% / +32.72% | 0.00% | `0/3 PASS` (vượt P95<100, P99<300) | `3/3 PASS` |
| B2 (200 VUs tìm kiếm món) | P1 | 1200.26 `[1127.22..1209.20]` (1178.89 ± 44.97) | - | 83.09 `[81.98..97.33]` | 112.50 `[110.65..130.81]` | - | 0.00% | `3/3 PASS` | `3/3 PASS` |
| B2 (200 VUs tìm kiếm món) | P2 | 1090.32 `[1070.80..1165.60]` (1108.90 ± 50.06) | -9.16% | 103.22 `[90.93..106.54]` | 137.97 `[127.14..142.06]` | +24.23% / +22.64% | 0.00% | `3/3 PASS` | `3/3 PASS` |
| B3 (50 VUs đăng nhập BCrypt) | P1 | 18.29 `[18.16..18.51]` (18.32 ± 0.18) | - | 710.99 `[710.46..750.11]` | 781.23 `[767.83..799.82]` | - | 0.00% | `3/3 PASS` | `3/3 PASS` |
| B3 (50 VUs đăng nhập BCrypt) | P2 | 18.49 `[18.43..18.54]` (18.49 ± 0.06) | +1.11% | 719.98 `[719.44..727.10]` | 789.17 `[768.50..801.79]` | +1.26% / +1.02% | 0.00% | `3/3 PASS` | `3/3 PASS` |
| B4 (100 VUs giỏ hàng, 3 user) | P1 | 487.56 `[442.56..490.06]` (473.39 ± 26.73) | - | 99.10 `[98.40..118.97]` | 132.56 `[131.89..156.09]` | - | 0.00% | `3/3 PASS` | `0/3 PASS` (mất 2937 cập nhật) |
| B4 (100 VUs giỏ hàng, 3 user) | P2 | 222.84 `[196.66..238.83]` (219.44 ± 21.29) | -54.29% | 504.29 `[470.88..579.63]` | 595.21 `[556.43..672.09]` | +408.87% / +349.02% | 0.00% | `0/3 PASS` (vượt P95<300 cả 3 lần; P99<600 lần 1) | `3/3 PASS` |
| B5 (100 VUs danh sách đơn) | P1 | 487.08 `[448.12..495.04]` (476.75 ± 25.11) | - | 116.25 `[112.59..130.62]` | 153.22 `[144.90..173.44]` | - | 0.00% | `3/3 PASS` | `3/3 PASS` |
| B5 (100 VUs danh sách đơn) | P2 | 486.55 `[474.60..515.32]` (492.16 ± 20.93) | -0.11% | 116.11 `[103.94..118.94]` | 146.37 `[130.38..155.20]` | -0.12% / -4.47% | 0.00% | `3/3 PASS` | `3/3 PASS` |
| B6 (20 VUs tranh chấp checkout) | P1 | 143.21 `[142.63..144.38]` (143.41 ± 0.89) | - | 36.79 `[33.54..38.04]` | 47.84 `[42.69..49.86]` | - | 47.32% | `NO_PERF_THRESHOLD` (`exit=0`) | `0/3 PASS` (bán lố, deadlock, 5xx) |
| B6 (20 VUs tranh chấp checkout) | P2 | 105.58 `[96.43..112.09]` (104.70 ± 7.87) | -26.27% | 89.41 `[71.77..108.73]` | 119.53 `[103.05..143.69]` | +143.05% / +149.83% | 46.44% | `NO_PERF_THRESHOLD` (`exit=0`) | `3/3 PASS` |
| B7 (200 VUs hỗn hợp) | P1 | 335.31 `[321.92..336.58]` (331.27 ± 8.12) | - | 599.70 `[578.52..676.54]` | 3453.50 `[3340.84..3528.08]` | - | 0.00% | `0/3 PASS` (vượt P99<2500) | `3/3 PASS` |
| B7 (200 VUs hỗn hợp) | P2 | 317.56 `[312.22..330.91]` (320.23 ± 9.63) | -5.29% | 833.89 `[773.24..880.73]` | 3300.93 `[3202.43..3356.67]` | +39.05% / -4.42% | 0.00% | `0/3 PASS` (vượt P99<2500) | `3/3 PASS` |

![So sánh thông lượng RPS Phase 1 và Phase 2 trên Kaggle CPU](chart_rps_comparison.png)

![So sánh độ trễ P95 và P99 Phase 1 và Phase 2 trên Kaggle CPU](chart_latency_p95_p99.png)

---

## 3. Phân tích chuyên sâu từng nhóm cải tiến

### 3.1. B5: Loại bỏ truy vấn N+1 và kiểm tra chỉ mục (`EXPLAIN`)

Trong bài đo cô lập 20 request warm của `GET /api/orders?page=0&size=20` sau khi trừ chi phí truy vấn hiệu chuẩn `SHOW GLOBAL STATUS`, số liệu nhất quán ở cả 3 lần chạy:
- `Net Com_select / req`: giảm từ `7.00` xuống `3.00` (`-57.14%`), do Two-Stage Fetching thay 5 truy vấn tải `order_items` bằng `findPageIds`, `findAllWithItemsByIds` và `countMatching`.
- `Net Questions / req`: giảm từ `12.00` xuống `8.00` (`-33.33%`).
- Kiểm tra phân trang (`verify_b5_pagination`): đạt `3/3` lần chạy ở cả hai pha (không trùng trang, sắp xếp `createdAt DESC`, đúng quyền sở hữu, đầy đủ danh sách món).
- Về hiệu năng tải ở 100 VUs (`B5`): RPS giữ tương đương (`487.08` so với `486.55`, `-0.11%`), P95 tương đương (`116.25 ms` so với `116.11 ms`, `-0.12%`), P99 giảm nhẹ (`153.22 ms` xuống `146.37 ms`, `-4.47%`). Lý do là tập dữ liệu `seed.sql` chỉ có 5 đơn hàng (38 đơn trước reset nhưng sau `reset-db.sql` chỉ còn 5 đơn mẫu), nên chi phí truyền mạng của N+1 chưa lớn trên localhost MySQL.
- Về `EXPLAIN` (mẫu Run 1 trên dữ liệu sau reset):
  - `orders_user_statuses`: Phase 2 chuyển từ `key = fk_orders_user` (`type = ref`, `rows = 3`) sang dùng chỉ mục tổ hợp `idx_orders_user_status_created` (`type = range`, `Extra = Using where; Using index; Using filesort`).
  - `orders_status_type`: Phase 2 chuyển từ quét toàn bảng (`type = ALL`, `key = NULL`, `rows = 8`) sang `idx_orders_status_type_created` (`type = range`, `Extra = Using where; Using index; Using filesort`).
  - `foods_active_category`: Cả hai pha vẫn chọn `key = fk_foods_category` (`rows = 4`), chỉ mục mới `idx_foods_status_cat_id` chỉ nằm ở `possible_keys` do bảng `foods` có 18 dòng trong seed. Chưa đo `EXPLAIN ANALYZE` trên dữ liệu quy mô lớn `D1..D3`.

![B5 số câu lệnh SQL và độ trễ trên Kaggle CPU](chart_b5_sql_and_perf.png)

### 3.2. B4: Khóa neo dòng `users` và đánh đổi hiệu năng khi 100 VUs dùng chung 3 tài khoản

| Chỉ số B4 (Median `[min..max]`) | Phase 1 | Phase 2 | Nhận xét |
|---|---|---|---|
| Tổng lượng món kỳ vọng thêm (`POST /api/cart/items` HTTP 200) | 14,763 `[13,301..14,813]` + 9 | 6,687 `[5,878..7,180]` + 9 | Mỗi cặp request đều trả 200 ở client |
| Tổng số lượng thực tế lưu trong `cart_items` cuối bài đo | 11,757 `[10,838..11,835]` | 6,696 `[5,887..7,189]` | Phase 1 bị hụt vì ghi đè read-modify-write |
| Số cập nhật giỏ hàng bị mất (`Lost_Cart_Updates`) | **2,937** `[2,472..3,065]` | **0** `[0..0]` | Phase 2 loại bỏ hoàn toàn lost update |
| Trùng lặp cặp `(cart_id, food_id)` hoặc lỗi 5xx | 0 cặp trùng; 0 lỗi 5xx | 0 cặp trùng; 0 lỗi 5xx | Ở Lần 2, Phase 1 có 1 lỗi `409 CONFLICT` (MySQL 1062) |
| Chờ khóa InnoDB (`Row_lock_waits` / `Row_lock_time_ms`) | 2,588 lượt / 58,925 ms | 6,371 lượt / 1,529,320 ms | Khóa neo tuần tự hóa 100 VUs vào 3 dòng `users` |
| RPS / P95 / Ngưỡng k6 (`p(95) < 300 ms`) | 487.56 RPS / 99.10 ms (`3/3 PASS`) | 222.84 RPS / 504.29 ms (`0/3 PASS`) | Đánh đổi trực tiếp giữa đúng đắn và độ trễ hàng đợi |

![B4 tính đúng đắn giỏ hàng và đánh đổi hiệu năng](chart_b4_cart_tradeoff.png)

### 3.3. B6: Bảo toàn tồn kho, phân loại lỗi 409/5xx và deadlock

Tổng tồn kho khởi tạo của 5 món chịu tranh chấp (`foodId` `14` đến `18`) là **275 suất** (`80 + 30 + 45 + 70 + 50`). Đối soát trực tiếp cơ sở dữ liệu sau mỗi lần chạy B6:

| Chỉ số B6 (Median `[min..max]` trừ dòng Mean từng món) | Phase 1 | Phase 2 |
|---|---|---|
| Trạng thái kiểm tra bảo toàn tồn kho | `0/3 PASS` (FAIL cả 3 lần) | `3/3 PASS` (PASS cả 3 lần) |
| Tổng số suất bán lố (`Oversold_Units_14_18`) | **13** `[11..19]` (tổng `remaining + sold` = 288, 286, 294 so với 275) | **0** `[0..0]` (đúng `275/275` ở cả 3 lần) |
| Tồn kho âm trong DB | 0 | 0 |
| Đơn hàng tạo thành công (`Checkout_Success_201` / DB) | 166 `[139..175]` | 150 `[144..160]` |
| Tốc độ tạo đơn thành công (`Checkout_Success_RPS`) | `4.087` `[3.423..4.319]` đơn/giây | `3.702` `[3.549..3.939]` đơn/giây (-9.42%) |
| Từ chối nghiệp vụ hợp lệ `409 INSUFFICIENT_STOCK` | 2,705 `[2,684..2,719]` | 1,981 `[1,786..2,108]` |
| Từ chối nghiệp vụ hợp lệ `400 EMPTY_CART` | 2 `[1..6]` | 1 `[1..20]` (do 20 VUs dùng chung 3 tài khoản xóa giỏ xen kẽ) |
| Lỗi `409 CONCURRENT_UPDATE` khi checkout | 13 `[6..20]` | 0 `[0..0]` |
| Lỗi `409` khi thêm vào giỏ (`409 CONFLICT` từ MySQL 1062) | 5 `[4..6]` | 0 `[0..0]` |
| Lỗi hệ thống HTTP `5xx` (thêm giỏ + checkout) | **24** `[22..27]` (checkout `21` `[19..25]`, thêm giỏ `2` `[1..5]`) | **0** `[0..0]` |
| Nhật ký server `StaleObjectState` / `OptimisticLockingFailure` | 24 `[22..27]` | 0 `[0..0]` |
| MySQL InnoDB Deadlocks (`INNODB_METRICS` & MySQL `1213`) | **13** `[6..20]` | **0** `[0..0]` (không quan sát thấy trong phạm vi bài đo) |
| Chờ khóa InnoDB (`Row_lock_waits` / `Row_lock_time_ms`) | 526 lượt / 7,988 ms | 3,130 lượt / 93,078 ms (+495.06% lượt / +1065.22% thời gian) |

![B6 bảo toàn tồn kho trên từng món 14 đến 18](chart_b6_inventory_conservation.png)

![B6 phân loại phản hồi checkout và chi phí chờ khóa InnoDB](chart_b6_checkout_and_locks.png)

### 3.4. Đánh giá kết quả bất lợi và giới hạn thực nghiệm

1. **Giảm thông lượng ở các kịch bản đọc và ghi:** Ngoài B4 (`-54.29%`) và B6 (`-26.27%`) chịu chi phí xếp hàng khóa InnoDB, Phase 2 cũng giảm RPS ở B1 (`-16.27%`), B2 (`-9.16%`) và B7 (`-5.29%`) trên máy ảo Kaggle 4 vCPU. Điều này phản ánh chi phí bổ sung của các filter mới (`CorrelationIdFilter`), trả header `ETag`/`version` trên DTO món ăn và tranh chấp khóa trên tải hỗn hợp B7 (`Row_lock_time` tăng từ `4,700 ms` lên `312,003 ms`).
2. **Các ngưỡng k6 không đạt (`FAIL`):** B0 (`P95` ~10.5 giây) và B7 (`P99` ~3.3 đến 3.45 giây) không đạt ngưỡng hiệu năng ở **cả Phase 1 lẫn Phase 2** vì nút thắt CPU đến từ BCrypt cost 10 trên `Intel Xeon @ 2.20GHz` (`18.29` đến `18.49` req/s ở B3). B1 vượt `P95 < 100 ms` ở cả hai pha trên cấu hình Kaggle này, còn B4 Phase 2 vượt `P95 < 300 ms` do thiết kế kịch bản dồn 100 VUs vào 3 tài khoản cố định.
3. **Phạm vi kết luận về deadlock và bảo mật:** Việc ghi nhận `0` deadlock trong 3 lần chạy B4/B6/B7 cho thấy cơ chế sắp xếp khóa theo `foodId ASC` kết hợp khóa neo `users` hoạt động hiệu quả trên tải đã đo, nhưng không phải chứng minh toán học rằng deadlock không thể xảy ra trong mọi luồng tương lai. Chỉ mục `idx_foods_status_cat_id` chưa được bộ tối ưu hóa chọn trên dữ liệu seed 18 món.
>>>>>>> origin/TungBeng
