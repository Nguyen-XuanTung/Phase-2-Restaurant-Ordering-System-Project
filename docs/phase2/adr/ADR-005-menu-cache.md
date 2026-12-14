# ADR-005 · Cache thực đơn công khai

**ACCEPTED · Triển khai trong V3 và giữ nguyên ở V4.** B1 của V2 có P95 229.24 ms trên [Kaggle ngày 09/12](../../../kaggle/results/phase2-final-kaggle/README.md). B7 dành 75% vòng lặp để đọc hoặc tìm món. Mục tiêu là tránh lặp lại cùng truy vấn.

## Quyết định

[FoodService](../../../src/main/java/org/example/service/FoodService.java) dùng cổng `MenuCache` cho hai API danh sách và tìm kiếm. [CaffeineMenuCache](../../../src/main/java/org/example/platform/cache/CaffeineMenuCache.java) lưu danh sách DTO bất biến trong JVM. Khóa gồm thế hệ, danh mục và từ khóa đã bỏ khoảng trắng hai đầu. Caffeine gộp các lần tải đồng thời cùng khóa. Mỗi cache có giới hạn riêng.

| Thuộc tính | Mặc định | Số mục tối đa |
|---|---:|---:|
| `menu.cache.menu-ttl` | 30s | 100 |
| `menu.cache.search-ttl` | 15s | 500 |

Đặt `MENU_CACHE_ENABLED=false` để tắt cache. API chi tiết, đường ghi và các lần đọc trong giao dịch đang mở đều dùng DB. Khách và admin vẫn có quy tắc truy cập món ngừng bán riêng.

## Nhất quán và giới hạn

Sau khi giao dịch tạo, sửa, ngừng bán, trừ hoặc hoàn kho commit, một callback tăng thế hệ một lần. Nếu rollback, thế hệ giữ nguyên. Request tải chậm vẫn có thể nhận kết quả cũ nhưng chỉ ghi vào khóa thuộc thế hệ cũ. Các mục cũ hết hạn hoặc bị loại khi đầy.

Cơ chế này phù hợp với một JVM. Ghi trực tiếp bằng SQL hoặc từ instance khác có thể làm dữ liệu hiển thị cũ đến khi TTL hết. Checkout luôn kiểm tra tồn và lấy giá từ MySQL.

## Bằng chứng khi giữ cache

Trong [lần đo bốn bản](../../../kaggle/results/v1-v2-v3-v4-2026-12-14/README.md), V2 và V4 dùng chung mã giỏ hàng. Các giá trị SELECT dưới đây là tổng của từng bài đo.

| Kịch bản | RPS V2 → V4 | P95 V2 → V4 (ms) | SELECT V2 → V4 |
|---|---:|---:|---:|
| B1 | 899,34 → 1.681,27 | 223,99 → 90,77 | 71.998 → 4 |
| B2 | 1.070,45 → 1.743,75 | 108,52 → 11,38 | 64.247 → 33 |

[Log V4](../../../kaggle/results/v1-v2-v3-v4-2026-12-14/server_V4.log) ghi 191.398 hit và 4.901 miss ở thực đơn, 115.667 hit và 7.289 miss ở tìm kiếm. Tỷ lệ tương ứng là 97,50% và 94,07% trên toàn bộ vòng đời JVM.

B7-W tăng từ 659,27 lên 759,20 RPS nhưng P95 tăng từ 334,56 lên 353,72 ms. Mỗi lần đặt hoặc hủy đơn thành công làm đổi thế hệ cache nếu kho thay đổi. Lợi ích phụ thuộc tần suất ghi, độ đa dạng từ khóa và kích thước thực đơn. Nhóm chấp nhận chi phí lưu DTO trong bộ nhớ và giới hạn một JVM vì B1, B2 đạt ngưỡng và các kiểm tra tồn kho, hoàn kho vẫn đạt.
