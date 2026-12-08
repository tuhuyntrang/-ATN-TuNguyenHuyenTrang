# Smart Farm & Intelligent Recommendation Backend API (Node.js + Express + Sequelize + PostgreSQL)

Hệ thống RESTful API chuẩn Enterprise theo kiến trúc phân tầng **3-Tier Clean Architecture** (`Routes -> Middlewares/Validation -> Controllers -> Services -> Sequelize Models -> PostgreSQL`) dành cho **Website Quản lý Nông trại & Cửa hàng Nông sản tích hợp Hệ thống Gợi ý Sản phẩm thông minh (Module A), Hỗ trợ Quyết định Canh tác (Module B) và Trợ lý Chatbot hai chế độ**.

---

## 1. Công nghệ sử dụng

- **Runtime**: Node.js >= 18 (ES Modules `import/export`)
- **Framework**: Express.js
- **Database & ORM**: PostgreSQL + `pg` + `pg-hstore` + Sequelize v6
- **Bảo mật & Tiện ích**: `helmet`, `cors`, `morgan`, `dotenv`, `bcryptjs`, `jsonwebtoken`, `joi`

---

## 2. Cấu trúc thư mục (`BE/src`)

```text
BE/
├── package.json
├── .env.example
├── .env
└── src/
    ├── config/          # Kết nối PostgreSQL (Sequelize) & hằng số cấu hình ứng dụng
    ├── utils/           # apiResponse, appError, asyncHandler, pagination, slugify
    ├── middlewares/     # auth (JWT + RBAC), validate (Joi), error (Global Error Handler)
    ├── validations/     # Joi schemas tách riêng từng phân hệ
    ├── models/          # 18 Sequelize Models (mỗi bảng 1 file) + index.js (Associations)
    ├── services/        # 100% Business Logic & Sequelize Query (tách biệt hoàn toàn req/res)
    ├── controllers/     # Điều phối request/response mỏng
    ├── routes/          # Định tuyến API v1 (/api/v1/...)
    ├── app.js           # Khởi tạo Express, middlewares, routes, error handler
    ├── server.js        # Entry point kết nối PostgreSQL và listen PORT
    └── database.sql     # File SQL chuẩn PostgreSQL (Schema + Indexes + Triggers + Seed Data tiếng Việt)
```

---

## 3. Hướng dẫn cài đặt & Import Database PostgreSQL

### Bước 1: Tạo Database PostgreSQL và import `src/database.sql`

**Cách 1: Dùng pgAdmin 4 (Khuyên dùng)**
1. Mở **pgAdmin 4**, tạo database mới tên `smart_farm_db` (Encoding `UTF8`).
2. Chuột phải vào `smart_farm_db` -> chọn **Query Tool**.
3. Mở file `BE/src/database.sql` và nhấn **Execute (F5)**.

**Cách 2: Dùng dòng lệnh `psql`**
```bash
psql -U postgres -c "CREATE DATABASE smart_farm_db ENCODING 'UTF8';"
psql -U postgres -d smart_farm_db -f src/database.sql
```

### Bước 2: Cấu hình biến môi trường

Kiểm tra hoặc chỉnh sửa file `BE/.env` (sao chép từ `.env.example`):
```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=smart_farm_db
DB_USER=postgres
DB_PASSWORD=postgres
```

### Bước 3: Cài đặt thư viện và chạy server

```bash
cd BE
npm install
npm run dev
```

API chạy tại: `http://localhost:5000/api/v1`

---

## 4. Tài khoản mẫu (Mật khẩu chung: `123456`)

| Vai trò | Email | Mật khẩu | Phạm vi quyền |
|---|---|---|---|
| **Admin** | `admin@smartfarm.vn` | `123456` | Toàn quyền hệ thống + Quản lý tài khoản/phân quyền |
| **Manager** | `manager@smartfarm.vn` | `123456` | Quản lý nông trại, sản phẩm, đơn hàng, Module B, Chatbot canh tác, Dashboard |
| **Customer** | `khach1@gmail.com` | `123456` | Mua sắm, giỏ hàng, đặt/theo dõi/hủy đơn, đánh giá, gợi ý Module A, Chatbot mua hàng |
| **Customer** | `khach2@gmail.com` | `123456` | Tài khoản khách hàng mẫu #2 |

---

## 5. Danh mục API Endpoints chính (`/api/v1`)

### Xác thực & Tài khoản
- `POST /auth/register` — Đăng ký khách hàng
- `POST /auth/login` — Đăng nhập (trả về `accessToken`, `refreshToken`)
- `POST /auth/refresh-token` — Làm mới access token
- `GET /auth/me`, `PUT /auth/me`, `PATCH /auth/change-password`
- `GET/POST/PUT/DELETE /users` — Quản lý người dùng & phân quyền *(Admin)*

### Cửa hàng Nông sản & Đơn hàng
- `GET/POST/PUT/DELETE /categories` — Danh mục sản phẩm
- `GET/POST/PUT/DELETE /products`, `GET /products/:idOrSlug` — Tìm kiếm, lọc theo giá/mùa vụ/hữu cơ/tồn kho
- `GET /cart`, `POST /cart/items`, `PUT /cart/items/:itemId`, `DELETE /cart/items/:itemId`, `DELETE /cart`
- `GET /orders`, `GET /orders/:id`, `POST /orders` *(tự động phân bổ lô thu hoạch theo FEFO trong Transaction)*
- `PATCH /orders/:id/cancel` *(Khách hủy đơn khi `pending`, tự hoàn tồn kho sản phẩm & lô)*
- `PATCH /orders/:id/status` *(Manager/Admin cập nhật luồng trạng thái hợp lệ)*
- `GET /reviews/product/:productId`, `POST /reviews`, `DELETE /reviews/:id`

### Module A — Gợi ý Sản phẩm thông minh
- `GET /recommendations` — Gợi ý lai (Lịch sử tương tác + Nội dung sản phẩm + Mùa vụ + Tồn kho; tự động fallback sang phổ biến khi Cold-start)
- `GET /recommendations/similar/:productId` — Sản phẩm tương tự
- `POST /recommendations/interactions` — Ghi nhận hành vi (`view`, `click`, `search`, `add_to_cart`, `purchase`, `review`)

### Quản lý Nông trại & Truy xuất nguồn gốc
- `GET/POST/PUT/DELETE /farm-zones` — Khu vực canh tác
- `GET/POST/PUT/DELETE /seasons` — Mùa vụ
- `GET/POST/PUT/DELETE /crops`, `POST /crops/:id/supply-norms` — Cây trồng & định mức vật tư
- `GET/POST/PUT/DELETE /supplies`, `POST /supplies/:id/logs` — Vật tư & nhật ký xuất/nhập kho
- `GET/POST/PUT /harvest-batches` — Lô thu hoạch (liên kết khu vực, mùa vụ, cây trồng, sản phẩm, đơn hàng)
- `GET /harvest-batches/trace/:batchCode` — **Truy xuất nguồn gốc công khai** theo mã lô

### Module B — Hỗ trợ Quyết định Canh tác *(Manager/Admin)*
- `GET /decision-support/crop-rankings` — Xếp hạng cây trồng theo mùa vụ, đất/pH, lợi nhuận/ROI, chu kỳ và nhu cầu thị trường
- `GET /decision-support/supply-advice` — Tư vấn định mức vật tư và chi phí nhập bổ sung theo diện tích
- `GET /decision-support/inventory-forecast` — Dự báo bổ sung kho cho cả Vật tư canh tác & Sản phẩm cửa hàng

### Trợ lý Chatbot hai chế độ
- `POST /chatbot/message` — Gửi tin nhắn (tự nhận diện vai trò Khách hàng hoặc Admin/Manager; thao tác giỏ hàng trả về `pending_action` yêu cầu xác nhận)
- `POST /chatbot/confirm-action` — Khách hàng xác nhận (`confirm: true/false`) để thực thi hoặc hủy thao tác giỏ hàng
- `GET /chatbot/sessions`, `GET /chatbot/sessions/:sessionToken` — Lịch sử hội thoại

### Tổng quan Quản trị *(Manager/Admin)*
- `GET /dashboard/overview` — KPI sản phẩm, tồn kho, lô sắp hết hạn, doanh thu, trạng thái hệ thống (PostgreSQL latency, RAM, uptime)
- `GET /dashboard/trends?days=14` — Chuỗi thời gian xu hướng đơn hàng, doanh thu và tương tác người dùng theo ngày
