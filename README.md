# Album gia đình Cường & Hạnh

Trang web lưu giữ ảnh và video của gia đình theo dòng thời gian, chạy trên GitHub Pages
tại **https://cuongvm2307.github.io/cuonghanh.wedding.io/**. Không cần máy chủ hay dịch vụ trả phí: ảnh/video
được lưu thẳng vào repo này.

## Cách dùng

1. Mở **https://cuongvm2307.github.io/cuonghanh.wedding.io/upload.html** (nút **＋ Thêm ảnh** ở góc trên).
2. Lần đầu trên mỗi thiết bị: dán *mã truy cập GitHub* (hướng dẫn tạo mã có ngay trên trang:
   fine-grained token, chỉ chọn repo này, quyền **Contents: Read and write**).
3. Chọn hoặc kéo thả ảnh/video → nhập tiêu đề, ghi chú → **Lưu**.
   - Ngày chụp được đọc tự động từ ảnh (EXIF) hoặc từ tên file (`IMG_20240512_…`).
   - Bật *Tách theo ngày chụp* để mỗi ngày thành một khoảnh khắc riêng.
   - Ảnh được nén (cạnh dài 2560px) và tạo ảnh thu nhỏ để trang tải nhanh.
4. Sau 1–2 phút GitHub Pages cập nhật, kỷ niệm mới xuất hiện trên trang chủ.
5. Mục **Quản lý** cho phép sửa tiêu đề/ngày/ghi chú hoặc xoá ảnh, video.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `index.html` | Trang dòng thời gian (lọc theo năm, ảnh/video, tìm kiếm, xem phóng to) |
| `upload.html` | Trang tải lên & quản lý |
| `assets/config.js` | Tên gia đình, lời giới thiệu, repo, nhánh, mức nén ảnh |
| `data/timeline.json` | Dữ liệu các khoảnh khắc |
| `media/NĂM/THÁNG/` | Ảnh, video gốc; `thumbs/` chứa ảnh thu nhỏ |

## Lưu ý

- **Repo đang ở chế độ công khai**, nên mọi ảnh/video tải lên đều xem được công khai.
- GitHub giới hạn mỗi file ≤ 100MB và khuyến nghị cả repo dưới ~1–5GB. Video dài nên nén trước.
- Mã truy cập chỉ được lưu trong trình duyệt của thiết bị đó; bấm *Ngắt kết nối* để xoá.

## Dùng tên miền riêng (tuỳ chọn)

Nếu sau này mua tên miền (ví dụ `cuonghanh.com`): trỏ bản ghi DNS về GitHub Pages
(CNAME `www` → `cuongvm2307.github.io`, hoặc bản ghi A tới các IP của GitHub Pages),
rồi nhập tên miền ở **Settings → Pages → Custom domain** của repo.
