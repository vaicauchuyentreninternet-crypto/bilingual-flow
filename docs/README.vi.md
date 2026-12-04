# Bilingual Flow — Giới thiệu và hướng dẫn tiếng Việt

**Phiên bản:** 1.9.1 — Developer Preview (bản dành cho lập trình viên đánh giá, chưa công bố là sản phẩm ổn định).

Bilingual Flow là Chrome Extension dịch Anh ↔ Việt trực tiếp trên trang web và trong khi nhập nội dung. Ứng dụng dùng **Chrome Built-in Translator API**, không cần API key, tài khoản hay máy chủ dịch riêng. Chrome có thể cần tải gói ngôn ngữ trong lần đầu.

## Cài đặt cho người dùng

1. Mở `chrome://extensions` → bật **Developer mode**.
2. Chọn **Load unpacked** → thư mục chứa file `manifest.json`.
3. Bấm icon extension → **Thiết lập** → tải/kích hoạt mô hình Anh ↔ Việt và thử dịch thực tế.
4. Tải lại website đang dùng. Mặc định có dịch trang và xem trước bản dịch khi nhập.
5. Chỉ bật **Enter để gửi** sau khi thử thành công trên website đó. Mặc định chức năng tự gửi **tắt**.
6. Với website nhạy cảm, hãy tắt extension trên site đó.

**Điều kiện:** Chrome 138+ và có Translator API đang hoạt động. Trạng thái `downloadable` không đảm bảo mô hình tạo thành công. Không tích hợp Bergamot hay mô hình WASM độc lập trong bản này.

## Cài đặt dành cho người phát triển

```bash
npm run check
npm test
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run test:browser
npm run package
```

Lưu ý: `npm` ở đây chỉ phục vụ test/đóng gói; Chrome không cần chạy `npm install` để cài extension.

## Chức năng và tình trạng kiểm thử

| Chức năng | Trạng thái bằng chứng |
| --- | --- |
| DOM tĩnh, đoạn văn có HTML lồng | Có bài kiểm thử Chromium giả lập bộ dịch |
| DOM do JS thêm hoặc cập nhật, open Shadow DOM | Có bài kiểm thử Chromium giả lập bộ dịch |
| `Save` là “Lưu” ở nút, “Tiết kiệm” trong ngữ cảnh tài chính | Có bài kiểm thử Chromium giả lập bộ dịch |
| Dịch Việt → Anh khi đang gõ, Enter/Shift+Enter | Có bài kiểm thử Chromium giả lập bộ dịch |
| Dịch thật bằng Chrome Translator trên máy người dùng | Cần xác minh thủ công |
| Twitch, Telegram Web, Discord, ChatGPT, Gemini thật | Chưa xác nhận tương thích xuyên phiên bản |
| Facebook/Instagram | Người dùng trước đó phản hồi hoạt động tương đối tốt, chưa xác minh tự động |

## Các file chính

- `content.js` — đọc trang, quản lý bản gốc và cập nhật DOM; là file lớn nhất, chưa được chia module.
- `translator.js` — hàng đợi, cache và khởi tạo engine dịch của Chrome.
- `background.js`, `offscreen.js` — trung chuyển yêu cầu dịch và chạy API phía extension.
- `popup.*`, `setup.*` — cấu hình và chẩn đoán.
- `tests/` — kiểm thử bộ đọc DOM/luồng gửi sử dụng mock engine.

## Giới hạn và quyền riêng tư

Ứng dụng tự đọc một số nội dung DOM của website đang bật, gồm văn bản và trường nhập phù hợp. Bộ lọc mật khẩu/OTP/thẻ chỉ là heuristic, không bảo đảm phát hiện hết dữ liệu nhạy cảm. Code không khai báo API dịch qua Internet nhưng vẫn cần xem xét quyền truy cập rộng trên HTTP(S). Dùng trên môi trường quan trọng cần được rà soát an toàn riêng.

Tham khảo thêm: [Architecture](ARCHITECTURE.md), [Test matrix](TEST_MATRIX.md), [Known limitations](KNOWN_LIMITATIONS.md), [Privacy](../PRIVACY.md), [Security](../SECURITY.md).

## Đăng GitHub

Hướng dẫn từng bước bằng trình duyệt, Git hoặc GitHub Desktop: [GITHUB_UPLOAD_VI.md](GITHUB_UPLOAD_VI.md).
