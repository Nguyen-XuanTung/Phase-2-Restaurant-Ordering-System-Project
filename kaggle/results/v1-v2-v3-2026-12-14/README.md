# Đối chứng V1, V2 và V3 trên Kaggle CPU ngày 14/12/2026

Mốc bắt đầu trong [manifest](kaggle_environment_manifest.json) là 20:04 UTC ngày 13/12, tức 03:04 ngày 14/12 theo giờ Việt Nam. Ba bản chạy tuần tự trên cùng máy Intel Xeon 2,20 GHz, 4 vCPU, MySQL 8.0.46, Java 21 và k6 v0.56.0. Mỗi bản chạy 10 kịch bản một lần. Thư mục này giữ đủ 70 tệp từ `results.zip` gốc. SHA-256 của ZIP là `3f3c47ba5792ea83a3a24f1bfefa0158b8f9eb2290a5dee26a767e590d0aed12`.

| Bản | Nội dung | Mốc nguồn |
|---|---|---|
| V1 | Phase 1 | `p1-frozen-for-phase2` |
| V2 | Phase 2 trước hai thay đổi | `5144de1` |
| V3 | V2 thêm cache thực đơn và thay đổi giao dịch giỏ hàng | `p2-v3-cache-cart` |

JAR V3 ban đầu được build từ mã chưa commit trên nền `5144de1`. Tag cục bộ `p2-v3-cache-cart` lưu lại mã sau lần chạy. SHA-256 của `application-optimized.jar` là `927ec2682df4f84795dccb729682a070f2d6a0dd7e130271326828ac9a9b2404`.

## Kết quả dùng để quyết định V4

| Bài đo | V2 req/s | V3 req/s | P95 V2 (ms) | P95 V3 (ms) |
|---|---:|---:|---:|---:|
| B1 · Thực đơn | 904,14 | 1.683,55 | 223,89 | 92,55 |
| B2 · Tìm kiếm | 1.071,09 | 1.711,37 | 108,68 | 14,59 |
| B4 · Giỏ dùng chung tài khoản | 175,69 | 133,18 | 641,87 | 903,54 |
| B4-D · Giỏ tách tài khoản | 389,31 | 323,09 | 144,60 | 343,90 |
| B7 · Tải hỗn hợp | 349,74 | 411,10 | 840,65 | 1.190,73 |
| B7-W · Tải hỗn hợp có đặt và hủy đơn | 678,55 | 817,85 | 305,63 | 293,17 |

Xem [đủ 30 dòng số liệu](kaggle_comparison.csv) và [đối soát dữ liệu](kaggle_benchmark_summary.json). Ở B4-D, V2 và V3 đều ghi đủ số lượng đã xác nhận, nhưng lượt chờ khóa dòng tăng từ 0 lên 35.650. Ở B7-W, [k6](V3_B7-W_k6.txt) ghi nhận sáu lần thêm món thất bại. [Log V3](server_V3.log) có sáu lỗi SQL 1213 trên `/api/cart/items`, trả HTTP 409. Cả 3.379 đơn tạo thành công đều được hủy và tồn kho được hoàn đủ.

Nhóm giữ cache và khôi phục giỏ hàng V2 trong [V4](../../../docs/phase2/adr/ADR-006-cart-transaction.md). Phiên này chưa đo V4. Dùng [notebook mới](../../script/README.md) để so sánh bốn bản trong cùng môi trường, lưu kết quả vào thư mục riêng.
