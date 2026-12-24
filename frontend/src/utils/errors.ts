export const ERROR_CODE_HINTS: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.',
  ACCOUNT_NOT_ACTIVE: 'Tài khoản đang tạm ngừng hoạt động hoặc bị khóa.',
  LOGIN_RATE_LIMITED: 'Bạn đã gửi quá nhiều yêu cầu đăng nhập. Vui lòng chờ một lát rồi thử lại.',
  REGISTER_RATE_LIMITED: 'Bạn đã gửi quá nhiều yêu cầu đăng ký. Vui lòng chờ một lát rồi thử lại.',
  ACCOUNT_CONFLICT: 'Email hoặc số điện thoại này đã được đăng ký trước đó.',
  PASSWORD_MISMATCH: 'Mật khẩu xác nhận không khớp với mật khẩu đã nhập.',
  INSUFFICIENT_STOCK: 'Một số món trong giỏ không đủ số lượng tồn kho. Vui lòng làm mới giỏ và điều chỉnh số lượng.',
  FOOD_UNAVAILABLE: 'Một số món trong giỏ hiện đã ngừng bán. Vui lòng xóa khỏi giỏ trước khi đặt đơn.',
  CONCURRENT_UPDATE: 'Hệ thống đang xử lý cập nhật đồng thời. Vui lòng thử lại thao tác.',
  EMPTY_CART: 'Giỏ hàng đang trống. Hãy kiểm tra lại mục Đơn hàng của tôi nếu bạn vừa bấm đặt đơn.',
  CONCURRENCY_CONFLICT: 'Dữ liệu món ăn đã được cập nhật ở nơi khác. Hãy tải lại phiên bản mới nhất trước khi lưu.',
  VERSION_PRECONDITION_REQUIRED: 'Thiếu thông tin phiên bản (expectedVersion). Vui lòng tải lại món ăn rồi thử lại.',
  FOOD_NAME_CONFLICT: 'Tên món ăn đã tồn tại trong thực đơn (bao gồm cả món ngừng bán).',
  FOOD_NOT_FOUND: 'Không tìm thấy món ăn tương ứng.',
  CATEGORY_NOT_FOUND: 'Danh mục không tồn tại.',
  ORDER_NOT_FOUND: 'Không tìm thấy đơn hàng.',
  INVALID_ORDER_TRANSITION: 'Trạng thái đơn hàng đã thay đổi hoặc bước chuyển không hợp lệ. Vui lòng tải lại danh sách.',
  UNAUTHENTICATED: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
  VALIDATION_ERROR: 'Dữ liệu gửi lên chưa hợp lệ. Vui lòng kiểm tra các trường bên dưới.',
};

export function getErrorHint(code: string | undefined): string | undefined {
  if (!code) return undefined;
  return ERROR_CODE_HINTS[code];
}
