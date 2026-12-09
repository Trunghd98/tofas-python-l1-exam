# Web thi thử TOFAS Python Level 1

Ứng dụng web cho học sinh luyện tập 2 đề **TOFAS Python Level 1** (`L1-1` và `L1-2`), chấm điểm trực tiếp trên máy chủ Node.js (không lộ đáp án qua F12 trước khi nộp) và hiển thị kết quả kèm giải thích chi tiết bằng tiếng Việt ngay sau khi nộp bài.

## Tính năng chính

- **Đăng nhập đơn giản:** Học sinh chỉ cần nhập **Họ và tên** (`studentName`) và chọn đề thi để bắt đầu.
- **Tự động lưu nháp:** Trạng thái làm bài, câu đánh dấu xem lại và đồng hồ đếm thời gian được lưu tạm trên trình duyệt (`localStorage` với khóa `tofas_python_l1_render_draft_v2`).
- **Chấm điểm trên máy chủ:** Hỗ trợ cả câu hỏi chọn 1 đáp án (`radio`) và chọn nhiều đáp án (`checkbox`), trả về điểm hệ 10, tỷ lệ phần trăm, giải thích từng câu và nút **Sao chép tóm tắt**.

---

## Chạy thử trên máy cá nhân

```bash
npm install
cp .env.example .env
npm start
```

Mở trình duyệt tại `http://localhost:3000`.

### Chạy kiểm thử tự động

```bash
npm test
```

---

## Triển khai lên Render

Ứng dụng sử dụng tệp cấu hình sẵn `render.yaml` và không cần thiết lập bất kỳ biến môi trường bí mật nào:

- **Environment:** `Node`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`

---

## Deploy trên Vercel

Ứng dụng đã cấu hình sẵn để chạy trên Vercel với thư mục tĩnh `public/`, Serverless Function tại `api/index.js` (xuất từ `server.js`) và định tuyến `/api/*` trong `vercel.json`:

- **Kết nối GitHub:** Khi đã nối repo `Trunghd98/tofas-python-l1-exam` với Vercel, mọi commit push lên nhánh `main` sẽ tự động build và cập nhật bản web mới.
- **Triển khai thủ công qua CLI:** Chạy `vercel --prod` tại thư mục gốc dự án.
