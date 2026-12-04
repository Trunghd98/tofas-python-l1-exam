# Web thi thử TOFAS Python Level 1 (Render + Auto Email)

Ứng dụng web cho học sinh làm 2 đề luyện tập **TOFAS Python Level 1** (`L1-1` và `L1-2`), chấm điểm trực tiếp trên máy chủ Node.js (học sinh không xem được đáp án qua F12 trước khi nộp) và tự động gửi email chi tiết kết quả về:
- `huy.nguyenquang@thedeweyschool.edu.vn`
- `trungoetze@gmail.com`

---

## Đưa lên GitHub & Deploy lên Render (chỉ 3 bước)

### Bước 1: Tạo repo trống trên GitHub và đẩy mã nguồn lên
Tạo một repository mới trên [https://github.com/new](https://github.com/new) (ví dụ `tofas-python-l1-exam`), sau đó chạy trong thư mục `tofas-render-app`:

```bash
git remote add origin https://github.com/<tai-khoan-cua-ban>/tofas-python-l1-exam.git
git push -u origin main
```

### Bước 2: Tạo Gmail App Password (16 ký tự) cho `trungoetze@gmail.com`
1. Bật **Xác minh 2 bước (2-Step Verification)** tại [https://myaccount.google.com/security](https://myaccount.google.com/security).
2. Vào [https://myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), tạo mật khẩu ứng dụng (tên bất kỳ, ví dụ `Render TOFAS`), sao chép chuỗi 16 ký tự (bỏ dấu cách).

### Bước 3: Deploy trên Render (`onrender.com`)
1. Đăng nhập [https://dashboard.render.com/](https://dashboard.render.com/) > **New +** > **Blueprint** (hoặc **Web Service**), kết nối tới repository vừa đẩy lên GitHub.
2. Render tự đọc file [`render.yaml`](./render.yaml) và điền sẵn các biến môi trường:
   - `RECIPIENT_EMAILS`: `huy.nguyenquang@thedeweyschool.edu.vn,trungoetze@gmail.com`
   - `SMTP_HOST`: `smtp.gmail.com`
   - `SMTP_PORT`: `465`
   - `SMTP_USER`: `trungoetze@gmail.com`
   - `SMTP_PASS`: *(dán App Password 16 ký tự ở Bước 2 vào đây)*
3. Nhấn **Apply / Deploy**. Sau khoảng 1–2 phút, Render sẽ cấp link công khai dạng `https://tofas-python-l1-exam.onrender.com` để gửi cho giáo viên và học sinh.

---

## Chạy thử trên máy cá nhân

```bash
npm install
cp .env.example .env
# Điền SMTP_PASS vào .env nếu muốn test gửi email thật
npm start
```

Mở trình duyệt tại `http://localhost:3000`.
