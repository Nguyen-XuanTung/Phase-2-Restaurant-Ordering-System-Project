# ByteMe · Chạy đối chứng V1, V2, V3 và V4 trên Kaggle CPU

## Phạm vi bản nộp V4

[Phiên chính thức ngày 14/12/2026](../results/v1-v2-v3-v4-2026-12-14/README.md) có [40 kết quả k6](../results/v1-v2-v3-v4-2026-12-14/kaggle_comparison.csv), [đối soát dữ liệu](../results/v1-v2-v3-v4-2026-12-14/kaggle_benchmark_summary.json), log, biểu đồ và [manifest](../results/v1-v2-v3-v4-2026-12-14/kaggle_environment_manifest.json). Có thể kiểm tra trực tiếp bằng chứng trên nhánh `newVi`.

Bản nộp chỉ cung cấp mã ứng dụng V4 và kết quả đối chứng. Các JAR, ZIP đầu vào và tag nội bộ `p2-v3-cache-cart` không đi kèm. Bản clone công khai có thể [dựng và chạy V4](../../README.md#9-khởi-chạy-và-kiểm-thử). Notebook được dùng cho phép đo bốn bản và yêu cầu đủ bốn JAR khác nhau. Không thể tạo lại bộ đối chứng chỉ với mã nguồn V4.

## Chạy bộ đã đóng gói

1. Tạo dataset riêng tư từ `kaggle/byteme-v1-v2-v3-v4.zip` hoặc nội dung của `kaggle/dataset-v4/`. Giữ thư mục `benchmarks/`. Nếu Kaggle giữ ZIP nguyên khối, giữ tên ZIP như trên.
2. Import [byteme_kaggle_benchmark.ipynb](byteme_kaggle_benchmark.ipynb), gắn một dataset chứa V4. Chọn một phiên CPU mới, Accelerator **None**, Internet **On** để cài Java, MySQL và k6.
3. Chọn **Run All** hoặc **Save Version → Save & Run All**. Notebook tạo lại schema `starter` trong MySQL tạm của phiên Kaggle cho mỗi JAR. Riêng thời gian tải của 40 bài đo khoảng 52 phút, chưa kể cài đặt, khởi động và chuẩn bị tài khoản.
4. Tải kết quả trong `/kaggle/working` sau khi chạy. Lưu ở thư mục mới, ví dụ `kaggle/results/v1-v2-v3-v4-YYYY-MM-DD/`. Giữ riêng [lần chạy V1–V2 ngày 09/12](../results/phase2-final-kaggle/README.md) và [V1–V3 ngày 14/12](../results/v1-v2-v3-2026-12-14/README.md).

| Bản | JAR | Mục đích |
|---|---|---|
| V1 | `application-phase1.jar` | Pha 1, mốc nguồn `p1-frozen-for-phase2` |
| V2 | `application-phase2.jar` | Pha 2 trước tối ưu, mốc `5144de1`, tag cục bộ `p2-before-cache-cart` |
| V3 | `application-optimized.jar` | Cache thực đơn và thử nghiệm giao dịch giỏ hàng, tag cục bộ `p2-v3-cache-cart` |
| V4 | `application-cache-only.jar` | Cache thực đơn từ V3, giỏ hàng từ V2 |

So sánh **V2 → V4** để đánh giá cache, **V3 → V4** để kiểm tra tác động của việc khôi phục giỏ hàng và **V1 → V4** để đánh giá toàn bộ Pha 2. Chỉ dùng số trong cùng phiên CPU. Mỗi cấu hình chạy một lần.

## Cách đọc kết quả

- `kaggle_environment_manifest.json` chứa phần cứng, cấu hình, nguồn build và SHA-256. `builds.json` ghi `dirty=true` khi V4 được build từ thay đổi chưa commit. Trong phiên nộp, `5144de1` là HEAD nền của V4. Phiên bản JAR đo được xác định bằng SHA-256 trong manifest. Dùng SHA-256 để nhận diện chính xác JAR.
- `kaggle_benchmark_summary.json` lưu từng pha sau khi hoàn tất. `kaggle_comparison.csv` có 40 dòng dữ liệu, kèm hai hình tổng hợp và các tệp `V*_B*_summary.json`, `V*_B*_k6.txt`. Mã thoát 99 cho biết vượt ngưỡng.
- B0–B7 giữ nguyên kịch bản. B4 và B4-D có `cart_audit` so sánh tổng lượng tăng với số lần thêm trả 200. B6 có `b6_conservation` đối soát năm món và số đơn. Các bộ đếm 400, 409, 5xx chỉ xác định HTTP status.
- [B4-D](benchmarks/b4_distributed.js) dùng lại thao tác B4 với tối đa 100 VU và 100 tài khoản riêng. B4 gốc chia sẻ ba tài khoản. B4-D đăng nhập trước cửa sổ đo.
- [B7-W](benchmarks/b7_writes.js) dùng tối đa 200 VU và 200 tài khoản riêng. Theo số vòng lặp, 60% đọc thực đơn, 15% tìm kiếm, 10% đọc giỏ, 10% đọc đơn và 5% thêm món → đặt đơn → hủy. Mỗi món 14–18 có 500 suất ở đầu bài. Kiểm tra `refund_audit` có đơn hủy thành công, 0 đơn còn mở và 0 món lệch kho. So sánh B7-W giữa các JAR vì cơ cấu request khác B7.
- `db_status_delta` ghi thay đổi bộ đếm toàn MySQL trong cửa sổ k6. `V3.cache_totals` và `V4.cache_totals` là số hit, miss và tỷ lệ hit của menu và search trên toàn phiên của từng bản, đọc từ log khi JVM dừng bình thường. Đây không phải số đo riêng B1.
- Trong CSV, `Row_lock_waits` và `Row_lock_ms` ghi số lượt và tổng thời gian chờ khóa dòng. `Deadlock_log_lines` đếm các dòng chứa `Deadlock found when trying to get lock` trong log ứng dụng khi chạy từng bài. Đối chiếu thêm `Failed_checks`, log và mã HTTP vì ứng dụng có thể trả 409 khi xảy ra deadlock. Riêng B7-W, cần kiểm tra lỗi thêm món ngay cả khi đã hoàn đủ kho.

## Đóng gói lại khi có đủ đầu vào lịch sử

Script cần ba JAR cũ khớp mã băm hoặc các mốc Git có thể truy cập được, gồm `p1-frozen-for-phase2`, `5144de1` và `p2-v3-cache-cart` tương ứng. Từ gốc repo, dùng Python 3.12+, JDK 21, Git và Maven Wrapper.

```sh
python scripts/prepare-kaggle-dataset.py
```

Script tìm ba JAR khớp [manifest ngày 14/12](../results/v1-v2-v3-2026-12-14/kaggle_environment_manifest.json) trong `kaggle/dataset-v3/`, `.local/frozen-5144de1/`, `kaggle/dataset/` và `kaggle/dataset-v4/`. Khi thiếu JAR, script dựng lại từ mốc Git tương ứng và ghi `rebuilt`. Mã băm có thể thay đổi khi dựng lại. Nếu máy khác thiếu tag V3, có thể giải nén bộ ZIP V1–V3 gốc vào `kaggle/dataset-v3/` để dùng đúng ba JAR lịch sử.

Script luôn build mới V4, tạo `kaggle/dataset-v4/` và `kaggle/byteme-v1-v2-v3-v4.zip` kèm `SHA256SUMS.txt`. ZIP, JAR và thư mục dataset được bỏ qua trong Git.
