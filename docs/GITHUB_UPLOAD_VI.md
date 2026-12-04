# Hướng dẫn đưa Bilingual Flow lên GitHub

Hướng dẫn này dành cho Windows, không yêu cầu bạn viết code để đăng dự án.

## Chuẩn bị

1. Giải nén `Bilingual_Flow_GitHub_Ready_v1.9.1.zip`.
2. Mở thư mục `bilingual-flow`: file `manifest.json` và `README.md` phải nằm ngay trong thư mục này.
3. Rà soát bản quyền source, logo và ảnh; kiểm tra chắc chắn không có token, mật khẩu, đoạn chat riêng tư trong repo.
4. Đọc `README.md` và `docs/KNOWN_LIMITATIONS.md` trước khi đặt repository là Public.

## Cách A — GitHub Desktop (đề xuất nếu muốn dễ nhất)

1. Cài GitHub Desktop từ trang chính thức và đăng nhập.
2. Chọn **File → Add local repository** → chọn thư mục `bilingual-flow`. Nếu ứng dụng hỏi tạo repository ở đây, chọn **Create a repository here**.
3. Điền tên repository `bilingual-flow`, mô tả ví dụ: `Offline-first EN-VI translation Chrome extension (developer preview)`.
4. Kiểm tra danh sách file thay đổi, nhập commit message: `chore: prepare Bilingual Flow developer preview` → **Commit to main**.
5. Chọn **Publish repository**, chọn tài khoản và bỏ chọn **Keep this code private** nếu muốn công khai.
6. Mở liên kết repository sau khi publish và kiểm tra README, Actions, docs, source và LICENSE.

## Cách B — Bằng Git (PowerShell / Git Bash)

1. Vào https://github.com/new tạo repository tên `bilingual-flow`. **Không đánh dấu** Add README, Add .gitignore hoặc Choose a license vì file đó đã có sẵn.
2. Mở PowerShell trong thư mục `bilingual-flow` và chạy:

```bash
git init -b main
git add .
git commit -m "chore: initial developer-preview release"
git remote add origin https://github.com/YOUR_USERNAME/bilingual-flow.git
git push -u origin main
```

Thay `YOUR_USERNAME` bằng tài khoản GitHub của bạn. GitHub có thể yêu cầu xác thực. Không dán mật khẩu hay token vào source code.

## Cách C — Chỉ dùng trình duyệt (nếu chưa cài Git)

1. Tạo repository mới trên `https://github.com/new`.
2. Trong repository, chọn **Add file → Upload files**.
3. Kéo toàn bộ **nội dung bên trong** thư mục `bilingual-flow` vào vùng upload (không chỉ tải lên nguyên file ZIP).
4. Kiểm tra `.github/`, `.gitignore`, README, tests và `manifest.json` có mặt; file ẩn đôi khi bị bỏ sót tùy hệ thống/browser.
5. Điền thông điệp commit và chọn **Commit changes**.

Nếu không chắc file ẩn đã lên đủ, dùng GitHub Desktop hoặc Git command line. GitHub hỗ trợ tải file lên từ giao diện web nhưng có giới hạn kích thước/số lượng.

## Sau khi đăng

- Đặt description: `Offline-first EN-VI page & chat translation for Chrome — developer preview`.
- Đặt topics: `chrome-extension`, `translation`, `offline-first`, `javascript`, `manifest-v3`, `vietnamese`.
- Vào tab **Actions** để xem CI có chạy và pass hay không; không tự thêm badge pass trước khi có kết quả.
- Vào **Settings → Security** xem tùy chọn báo cáo lỗ hổng riêng tư.
- Tạo GitHub Release `v1.9.1` chỉ sau khi đã kiểm tra build ZIP và mô tả rõ hạn chế.
- Không gắn nhãn `production-ready` hay `universal` nếu chưa kiểm thử website thật.

## Tài liệu chính thức

- https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github
- https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository
