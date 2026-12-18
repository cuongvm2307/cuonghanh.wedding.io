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

  // Nén ảnh trước khi tải lên (giúp trang nhanh và tiết kiệm dung lượng)
  maxImageSize: 2560, // cạnh dài tối đa (px) của ảnh gốc sau khi nén
  thumbSize: 720, // cạnh dài của ảnh thu nhỏ hiển thị trên dòng thời gian
  jpegQuality: 0.86,

  // GitHub chỉ nhận mỗi file tối đa 100MB
  maxFileMB: 95,
};
