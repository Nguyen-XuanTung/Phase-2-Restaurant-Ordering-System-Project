# ADR-006 · Giảm số truy vấn khi giữ khóa giỏ hàng

**REVERTED · Đã rút trong V4.** Trong [lần đo V2](../../../kaggle/results/phase2-final-kaggle/README.md), B4 có P95 623.75 ms khi tối đa 100 VU dùng chung ba tài khoản. B6 bảo toàn kho nhưng có 3,181 lượt chờ khóa dòng.

## Thử nghiệm V3

V3 (tag cục bộ `p2-v3-cache-cart`) giữ khóa dòng người dùng làm truy vấn đầu của giao dịch ghi. Trong bản này, `CartRepository` đóng gói các thao tác sau.

1. Khi thêm món, lấy trạng thái món, ID giỏ và số lượng hiện tại trong một truy vấn. Kiểm tra tràn số dưới khóa, tạo giỏ nếu cần rồi cộng bằng `INSERT ... ON DUPLICATE KEY UPDATE` trên khóa duy nhất `(cart_id, food_id)`. Khi cộng, tăng cả `version`.
2. Khi đọc giỏ hoặc trả kết quả thêm món, dùng LEFT JOIN theo chủ sở hữu và sắp xếp theo ID dòng. Giỏ chưa tạo và giỏ hiện có nhưng rỗng vẫn phân biệt qua ID.
3. Khi đặt đơn, chỉ lấy ID món và số lượng. Hai bước lấy giỏ và xóa giỏ yêu cầu giao dịch bao ngoài của `OrderService.create`. Khóa giữ đến commit. Xóa theo chủ sở hữu bằng một lệnh sau khi lưu đơn. Không tải collection giỏ vào JPA trong luồng này. Lỗi ở bất kỳ bước nào sẽ rollback cả đơn, kho và giỏ.

## Đánh đổi

Upsert phụ thuộc MySQL và có thể tạo khoảng trống trong dãy ID. Các thao tác ghi cùng tài khoản vẫn phải xếp hàng.

## Quyết định V4

Trong [phiên V1–V3 trước đó ngày 14/12](../../../kaggle/results/v1-v2-v3-2026-12-14/README.md), B4-D ghi nhận 35.650 lượt chờ khóa dòng ở V3 so với 0 ở V2. P95 tăng từ 144,60 lên 343,90 ms. B7-W có sáu lần thêm món gặp deadlock. Log chưa đủ để xác định câu SQL gây ra từng xung đột.

V4 khôi phục [CartService](../../../src/main/java/org/example/service/CartService.java) và [CartRepository](../../../src/main/java/org/example/repository/CartRepository.java) từ V2, giữ [cache](ADR-005-menu-cache.md) của V3.

## Kiểm chứng sau khi khôi phục

Trong [phiên V1–V4 ngày 14/12](../../../kaggle/results/v1-v2-v3-v4-2026-12-14/README.md), cả V3 và V4 đều dùng Caffeine. Giữ riêng số liệu của lần đo này vì V3 được chạy lại.

| Chỉ số | V3 | V4 |
|---|---:|---:|
| B4 · P95 (ms) | 1.016,22 | 740,41 |
| B4-D · SELECT toàn bài | 31.958 | 93.838 |
| B4-D · Lượt chờ khóa dòng | 29.717 | 0 |
| B4-D · P95 (ms) | 468,97 | 146,80 |
| B7-W · Lỗi thêm món / dòng log báo deadlock | 2 / 2 | 0 / 0 |
| B7-W · Đơn đã hủy / món lệch kho | 2.917 / 0 | 3.156 / 0 |

V4 thực hiện nhiều truy vấn hơn ở B4-D nhưng ghi đủ số lượng và có độ trễ thấp hơn V3. [Log V3](../../../kaggle/results/v1-v2-v3-v4-2026-12-14/server_V3.log) ghi SQL 1213 với HTTP 409 trên `/api/cart/items`. Số liệu xác nhận lý do rút thử nghiệm. B4 của V4 vẫn vượt ngưỡng khi dùng chung ba tài khoản và cần tiếp tục theo dõi.
