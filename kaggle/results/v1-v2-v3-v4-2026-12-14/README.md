# ByteMe · Kết quả Kaggle CPU V1–V4 ngày 14/12/2026

**V4 là bản nộp trên nhánh `newVi`.** Phiên bắt đầu lúc 10:23:13 giờ Việt Nam (03:23:13 UTC). Bốn bản chạy tuần tự trên cùng máy Intel Xeon 2,20 GHz, 4 vCPU, MySQL 8.0.46, OpenJDK 21.0.13.1 và k6 v0.56.0. Mỗi bản chạy 10 bài một lần.

[CSV 40 dòng](kaggle_comparison.csv) · [JSON tổng hợp và đối soát](kaggle_benchmark_summary.json) · [Môi trường và SHA-256](kaggle_environment_manifest.json) · [Kịch bản đo](../../script/README.md) · [Phân tích trước và sau](../../../docs/phase2/PHASE1_VS_PHASE2_COMPARISON.md)

## Các bản được đo

| Bản | Vai trò | JAR trong manifest | Số bài đạt ngưỡng | Bài vượt ngưỡng |
|---|---|---|---:|---|
| [V1](server_V1.log) | Pha 1 | `application-phase1.jar` | 5/9 | B0, B1, B7, B7-W |
| [V2](server_V2.log) | Pha 2 trước cache | `application-phase2.jar` | 6/9 | B0, B1, B4 |
| [V3](server_V3.log) | Cache và thử nghiệm giỏ hàng | `application-optimized.jar` | 4/9 | B0, B4, B7, B4-D, B7-W |
| [V4](server_V4.log) | Cache và giỏ hàng V2 | `application-cache-only.jar` | 6/9 | B0, B4, B7 |

B6 không đặt ngưỡng. Mã thoát k6 `99` cho biết ít nhất một ngưỡng bị vi phạm. Số bài đạt khác với số kiểm tra HTTP thành công. Ví dụ, V4 có 0 kiểm tra thất bại nhưng B0, B4 và B7 vẫn vượt ngưỡng độ trễ.

## Thông lượng và độ trễ

Mỗi ô ghi **RPS / P95 (ms)**. Nhấn vào ô để xem kết quả k6 gốc. RPS cao hơn và P95 thấp hơn là tốt hơn khi tính đúng đắn tương đương.

| Bài đo | V1 | V2 | V3 | V4 |
|---|---:|---:|---:|---:|
| B0 · Tải lịch sử | [95.47 / 8903.62](V1_B0_k6.txt) | [96.20 / 8889.30](V2_B0_k6.txt) | [106.78 / 8126.49](V3_B0_k6.txt) | [81.93 / 11156.70](V4_B0_k6.txt) |
| B1 · Thực đơn | [1021.16 / 182.76](V1_B1_k6.txt) | [899.34 / 223.99](V2_B1_k6.txt) | [1689.01 / 95.42](V3_B1_k6.txt) | [1681.27 / 90.77](V4_B1_k6.txt) |
| B2 · Tìm kiếm | [1100.88 / 100.50](V1_B2_k6.txt) | [1070.45 / 108.52](V2_B2_k6.txt) | [1739.70 / 11.51](V3_B2_k6.txt) | [1743.75 / 11.38](V4_B2_k6.txt) |
| B3 · Đăng nhập | [20.38 / 623.63](V1_B3_k6.txt) | [20.01 / 660.64](V2_B3_k6.txt) | [23.29 / 527.09](V3_B3_k6.txt) | [18.85 / 673.19](V4_B3_k6.txt) |
| B4 · Giỏ dùng chung tài khoản | [434.01 / 124.24](V1_B4_k6.txt) | [146.33 / 723.68](V2_B4_k6.txt) | [123.27 / 1016.22](V3_B4_k6.txt) | [159.55 / 740.41](V4_B4_k6.txt) |
| B5 · Danh sách đơn | [470.88 / 121.60](V1_B5_k6.txt) | [479.21 / 117.23](V2_B5_k6.txt) | [457.10 / 120.65](V3_B5_k6.txt) | [468.92 / 123.49](V4_B5_k6.txt) |
| B6 · Đặt đơn | [133.80 / 48.02](V1_B6_k6.txt) | [87.91 / 125.90](V2_B6_k6.txt) | [79.31 / 186.98](V3_B6_k6.txt) | [88.40 / 125.32](V4_B6_k6.txt) |
| B7 · Tải hỗn hợp | [338.38 / 588.66](V1_B7_k6.txt) | [354.08 / 740.48](V2_B7_k6.txt) | [430.39 / 1066.19](V3_B7_k6.txt) | [385.11 / 925.49](V4_B7_k6.txt) |
| B4-D · Giỏ tách tài khoản | [430.60 / 120.84](V1_B4-D_k6.txt) | [329.97 / 215.78](V2_B4-D_k6.txt) | [267.16 / 468.97](V3_B4-D_k6.txt) | [391.88 / 146.80](V4_B4-D_k6.txt) |
| B7-W · Đặt và hủy đơn | [711.35 / 235.66](V1_B7-W_k6.txt) | [659.27 / 334.56](V2_B7-W_k6.txt) | [716.12 / 397.16](V3_B7-W_k6.txt) | [759.20 / 353.72](V4_B7-W_k6.txt) |

![RPS và P95 của bốn phiên bản](kaggle_rps_p95_comparison.png)

## Kiểm tra dữ liệu sau tải

| Chỉ số | V1 | V2 | V3 | V4 |
|---|---:|---:|---:|---:|
| B4 · Số lần thêm trả 200 / lượng tăng thực tế | 13132 / 10182 | 4441 / 4441 | 3742 / 3742 | 4802 / 4802 |
| B4-D · Số lần thêm trả 200 / lượng tăng thực tế | 12963 / 12963 | 9872 / 9872 | 7958 / 7958 | 11762 / 11762 |
| B4-D · Lượt chờ khóa dòng | 0 | 0 | 29717 | 0 |
| B6 · HTTP 201 / 409 / 400 / 5xx khi đặt đơn | 161 / 2521 / 2 / 15 | 142 / 1602 / 30 / 0 | 145 / 1445 / 8 / 0 | 141 / 1621 / 22 / 0 |
| B6 · Tồn cuối + số bán / tồn đầu (suất) | 288 / 275 | 275 / 275 | 275 / 275 | 275 / 275 |
| B7-W · Đã hủy / chưa hủy / số món lệch kho | 2205 / 78 / 5 | 2700 / 0 / 0 | 2917 / 0 / 0 | 3156 / 0 / 0 |
| B7-W · Kiểm tra thất bại / dòng log báo deadlock | 743 / 1486 | 0 / 0 | 2 / 2 | 0 / 0 |

- **B4.** V1 thiếu 2.950 đơn vị dù các request thêm tương ứng trả 200. V4 tăng đúng 4.802 đơn vị, với P95 740,41 ms khi chỉ có ba tài khoản.
- **B5.** Phép đo riêng trên 20 request trả về 5 đơn mỗi trang ghi nhận số SELECT trung bình lần lượt là 7, 3, 3, 3. Cả bốn bản đều đạt kiểm tra phân trang.
- **B6.** Các bộ đếm 400, 409 và 5xx phân loại theo HTTP status. Ở V4, 1.621 phản hồi 409 và 22 phản hồi 400 tạo ra tỷ lệ `http_req_failed` 46,01% trên 3.571 request của toàn bài. Cả năm món 14–18 đều khớp tồn đầu và có đúng 141 đơn mới. [Kết quả k6 B6](V4_B6_summary.json).
- **B7-W.** V3 có hai lỗi thêm món và hai thông báo deadlock trên đường ghi giỏ. V4 hoàn tất 3.156 chuỗi thêm, đặt và hủy. Cả ba bước đều qua kiểm tra. [Chi tiết V3](V3_B7-W_summary.json) · [Chi tiết V4](V4_B7-W_summary.json).

![Truy vấn B5 và phản hồi checkout B6](kaggle_b5_b6_correctness.png)

## Diễn giải V4

Từ V2 sang V4, số SELECT toàn cửa sổ B1 giảm từ 71.998 xuống 4 và B2 từ 64.247 xuống 33. Tỷ lệ cache hit trên **toàn phiên V4** là 97,50% với thực đơn và 94,07% với tìm kiếm.

| Bài chưa đạt | P95 đo được / ngưỡng (ms) | P99 đo được / ngưỡng (ms) |
|---|---:|---:|
| B0 | 11.156,70 / 500 | 15.571,23 / 1.200 |
| B4 | 740,41 / 300 | 901,83 / 600 |
| B7 | 925,49 / 1.000 | **2.603,80 / 2.500** |

B7 chỉ vượt ngưỡng P99. B0 chạy đầu tiên sau khi ứng dụng sẵn sàng. [Log V4](server_V4.log) ghi thời gian khởi động 332,318 giây, so với 17,341 giây ở V2. Thời gian này nằm ngoài phép đo k6. Thiếu số liệu CPU và thời gian chờ theo endpoint để xác định nguyên nhân.

## Nguồn và phạm vi đối chứng

Thư mục chứa 91 tệp gốc từ `results (1).zip` và README này. SHA-256 ZIP gốc là `4e66b735ced64db28e581ab65196e9fc4c46a1710f66712436f203f1c56149c1`. Mỗi cặp `Vx_By_k6.txt` và `Vx_By_summary.json` lưu kết quả một bài. Log JVM và hai bản hình do Kaggle xuất tự động cũng được giữ nguyên.

Manifest ghi V4 build từ thay đổi chưa commit trên nền `5144de1` (`dirty=true`). SHA-256 của `application-cache-only.jar` là `9f46b5c43d4faa37e0823c3b79c2ee7a010b5281edea2058acc455d76f780f0a`. Mã nguồn V3 và các JAR cũ nằm ngoài phạm vi nộp. Hai phiên [09/12](../phase2-final-kaggle/README.md) và [14/12 chỉ có V1–V3](../v1-v2-v3-2026-12-14/README.md) được lưu riêng.
