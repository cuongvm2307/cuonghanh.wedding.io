// Cấu hình chung của trang. Sửa các giá trị dưới đây nếu cần.
window.SITE_CONFIG = {
  // Tên gia đình và lời giới thiệu hiển thị ở đầu trang
  familyName: 'Gia đình Cường & Hạnh',
  tagline: 'Lưu giữ những khoảnh khắc yêu thương theo dòng thời gian',

  // Repo GitHub chứa trang web (nơi ảnh/video được lưu)
  owner: 'cuongvm2307',
  repo: 'cuonghanh.wedding.io',
  branch: 'main', // nhánh mà GitHub Pages đang hiển thị

  // Đường dẫn dữ liệu trong repo
  timelinePath: 'data/timeline.json',
  mediaDir: 'media',

  // Nén ảnh trước khi tải lên: lưu được nhiều ảnh nhất trong giới hạn 1GB của GitHub Pages.
  // Ảnh được lưu dạng WebP (nhẹ hơn JPG ~2 lần); trình duyệt không hỗ trợ thì dùng JPG.
  maxImageSize: 1920, // cạnh dài tối đa (px) của ảnh xem phóng to — đủ nét cho màn hình Full HD
  imageQuality: 0.8, // chất lượng ảnh xem phóng to (0–1)
  thumbSize: 640, // cạnh dài của ảnh thu nhỏ hiển thị trên dòng thời gian
  thumbQuality: 0.72,
  useWebP: true,
  jpegQuality: 0.8, // chất lượng khi phải dùng JPG

  // GitHub chỉ nhận mỗi file tối đa 100MB
  maxFileMB: 95,
};
