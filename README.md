# Web thi thử TOFAS Python Level 1 (Render + Auto Email)

Ứng dụng web cho học sinh làm 2 đề luyện tập **TOFAS Python Level 1** (`L1-1` và `L1-2`), chấm điểm trực tiếp trên máy chủ Node.js (học sinh không xem được đáp án qua F12 trước khi nộp) và tự động gửi email chi tiết kết quả về:
- `huy.nguyenquang@thedeweyschool.edu.vn`
- `trungoetze@gmail.com`

> **Lưu ý quan trọng về Render Free:** Gói miễn phí của Render chặn chiều ra ở các cổng SMTP (`25`, `465`, `587`), vì vậy dùng Gmail SMTP trên gói Free sẽ bị `Connection timeout`. Ứng dụng đã tích hợp sẵn **Brevo HTTP API** (gửi qua HTTPS cổng `443`, miễn phí 300 email/ngày, không cần mua tên miền riêng).

---

## Cấu hình gửi email trên Render bằng Brevo (2 phút)

1. Tạo tài khoản miễn phí tại [https://www.brevo.com/](https://www.brevo.com/) bằng email **`trungoetze@gmail.com`** (email này tự động là Sender hợp lệ).
2. Vào **Settings > SMTP & API > API Keys** ([https://app.brevo.com/settings/keys/api](https://app.brevo.com/settings/keys/api)), nhấn **Generate a new API key** và sao chép key (bắt đầu bằng `xkeysib-...`).
3. Trên [Render Dashboard](https://dashboard.render.com/), mở service **`tofas-python-l1-exam` > Environment**, thêm/sửa biến:
   - `BREVO_API_KEY` = *(dán API key `xkeysib-...`)*
   - `SENDER_EMAIL` = `trungoetze@gmail.com`
   - `RECIPIENT_EMAILS` = `huy.nguyenquang@thedeweyschool.edu.vn,trungoetze@gmail.com`
   *(Nếu có sẵn `SMTP_PASS` cũ thì có thể xóa hoặc giữ nguyên, server sẽ tự ưu tiên `BREVO_API_KEY`.)*
4. Nhấn **Save, rebuild, and deploy**.

---

## Chạy thử trên máy cá nhân

```bash
npm install
cp .env.example .env
# Điền BREVO_API_KEY (hoặc SMTP_PASS nếu test local) vào .env
npm start
```

Mở trình duyệt tại `http://localhost:3000`.
