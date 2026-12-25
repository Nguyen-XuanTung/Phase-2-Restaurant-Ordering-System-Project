# ByteMe Frontend

Giao diện web đặt món nhà hàng **ByteMe** xây dựng bằng **React + TypeScript + Vite + Tailwind CSS v4**.

## 1. Cấu trúc thư mục

```text
frontend/
├── src/
│   ├── api/            # HTTP client (chỉ gọi /api/...), types và module API theo đúng đặc tả
│   ├── components/     # Navbar, ColdStartBanner, ProtectedRoute, ApiErrorAlert, modals...
│   ├── constants/      # Danh mục cố định ID 1..6 & tài khoản demo
│   ├── context/        # AuthContext, CartContext, ToastContext
│   ├── pages/          # Menu, Login, Register, Cart, Orders, Staff Orders, Admin Foods
│   ├── utils/          # Định dạng VND, UTC -> Asia/Ho_Chi_Minh, luồng trạng thái đơn, gợi ý lỗi
│   ├── App.tsx
│   └── main.tsx
├── vercel.json         # Rewrite /api/:path* -> Render backend (tránh CORS ở production)
├── vite.config.ts      # Dev proxy /api -> Render backend (tránh CORS ở local dev)
└── .env.example
```

## 2. Chạy ở môi trường local

Yêu cầu: **Node.js >= 18**.

```bash
cd frontend
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.

- **Xử lý CORS khi dev:** `vite.config.ts` tự động proxy mọi request `/api/...` sang `VITE_API_TARGET` (mặc định `https://phase-2-restaurant-ordering-system.onrender.com`) với `changeOrigin: true` và timeout 180 giây.
- **Đổi backend target (tuỳ chọn):** copy `.env.example` thành `.env` và chỉnh `VITE_API_TARGET`.
- **Cold-start trên Render:** Gói miễn phí của Render có thể ngủ sau 15 phút và mất 2–3 phút để thức dậy ở request đầu tiên. Ứng dụng không đặt timeout ngắn và sẽ tự hiển thị banner *"Đang khởi động máy chủ, vui lòng chờ…"*.

Kiểm tra TypeScript và build production:

```bash
npm run build
```

## 3. Deploy miễn phí lên Vercel

1. Đẩy mã nguồn lên GitHub/GitLab/Bitbucket.
2. Vào [Vercel](https://vercel.com) → **Add New Project** → chọn repository.
3. Trong mục **Root Directory**, chọn **`frontend`**.
4. Vercel sẽ tự nhận Framework Preset **Vite** (`npm run build`, output `dist`).
5. File `frontend/vercel.json` đã cấu hình sẵn:
   - Rewrite `/api/:path*` → `https://phase-2-restaurant-ordering-system.onrender.com/api/:path*` để tránh lỗi CORS hoàn toàn.
   - Rewrite các route SPA về `/index.html`.
6. Nhấn **Deploy**.

## 4. Tài khoản demo

Mật khẩu chung: `ByteMeDemo!2026`

| Vai trò | Email | Quyền truy cập |
| --- | --- | --- |
| Khách hàng (`CUSTOMER`) | `an.customer@byteme.example` | Thực đơn, Giỏ hàng (`/cart`), Đơn hàng của tôi (`/orders`) |
| Nhân viên (`EMPLOYEE`) | `huong.employee@byteme.example` | Thực đơn, Hàng đợi xử lý đơn (`/staff/orders`) |
| Quản trị viên (`ADMIN`) | `admin@byteme.example` | Thực đơn, Quản lý thực đơn (`/admin/foods`) |
