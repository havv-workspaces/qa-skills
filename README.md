# playwright-ai

CLI sinh và chạy test Playwright bằng AI: nhận đặc tả (spec) hoặc mô tả màn hình, sinh ca test, chạy, và báo cáo.

> Trạng thái: khung dự án, chưa có mã. Kiến trúc tổng thể nằm ở README của repo `workspaces`.

## Cấu trúc

```
src/        spec -> sinh ca test -> chạy Playwright -> báo cáo
fixtures/   app mẫu có lỗi cài sẵn để đo chất lượng
test/
```

## Đo chất lượng

Số lỗi cài sẵn trong `fixtures/` mà bộ test sinh ra bắt được (ví dụ 7/10), cùng tỷ lệ ca sinh ra chạy được ngay.

## Cấu hình

Đặt khoá API trong `.env` (xem `.env.example`); không commit `.env`.

## Giấy phép

Chỉ dùng cá nhân, bảo lưu mọi quyền (xem LICENSE).
