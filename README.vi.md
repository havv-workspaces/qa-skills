# qa-skills

[English](README.md) · Giấy phép MIT · bản 0.1.x (giai đoạn đầu)

Plugin [Claude Code](https://claude.com/claude-code) gồm ba skill dùng Playwright để xử lý lỗi web dựa trên số liệu đo được thay vì phỏng đoán.

> Không liên kết với và không được Anthropic chứng thực. Trạng thái: giai đoạn đầu (0.1.x), chỉ thử trên Windows. Xem [Chưa kiểm chứng](#chưa-kiểm-chứng).

## Skill

| Skill | Dùng để |
|---|---|
| `qa-skills:reproduce` | Chuyển báo cáo lỗi (mô tả, log, stack trace, ảnh chụp) thành kịch bản JSON, chạy trong Chromium bằng `scripts/repro.ts`, rồi kết luận lỗi có tái hiện hay không dựa trên `result.json` đã ghi. Bằng chứng: trạng thái từng bước, expectation thất bại, lỗi console, request API/lỗi kèm body, ảnh chụp, `trace.zip`. Mã thoát 0 = không tái hiện, 1 = tái hiện, 2 = không kết luận được. |
| `qa-skills:test-cases` | Viết test Playwright cho lỗi đã tái hiện: front end (UI) và back end (gọi API trực tiếp), gồm test hồi quy phải fail trên bản lỗi và pass sau khi sửa. `scripts/run-tests.ts` in tóm tắt JSON; mã thoát 0 = tất cả pass, 1 = có test fail, 2 = không chạy được test hoặc lỗi cấu hình/biên dịch. |
| `qa-skills:debug-web` | Tìm nguyên nhân gốc của lỗi trải dài front end và back end: tái hiện, dùng network đã ghi để xác định tầng nào sai, kiểm chứng một giả thuyết bằng phép đo, khóa lại bằng test hồi quy, rồi sửa và kiểm tra lại. Bổ sung cho `superpowers:systematic-debugging` (không thay thế). |

Các skill phối hợp với nhau (`debug-web` dùng `reproduce` và `test-cases`) nhưng có thể gọi riêng từng skill. Mô tả việc cần làm trong Claude Code để skill phù hợp được chọn, hoặc gọi tên rõ, ví dụ: "Use qa-skills:reproduce: the cart badge stays 0 after Add to cart at http://127.0.0.1:4173".

Script trợ giúp chạy Playwright cục bộ và in JSON. Script không dùng API key của Anthropic.

## Yêu cầu

- Claude Code có hỗ trợ plugin.
- Node.js >= 22.18 (script chạy TypeScript trực tiếp, không cần build).
- Trong dự án cần debug: `@playwright/test` và Chromium.

```
npm i -D @playwright/test
npx playwright install chromium
```

Nếu dự án chưa có Playwright, script dùng bản nằm trong plugin, nhưng plugin đã cài (cache) không kèm `node_modules`, nên hãy cài Playwright trong dự án đích. Các skill sẽ hỏi trước khi cài gói hoặc khởi động Docker.

## Cài đặt

Cài từ GitHub bằng lệnh plugin của Claude Code (`claude plugin ...` trong terminal, hoặc `/plugin ...` trong chat):

```
claude plugin marketplace add https://github.com/havv-workspaces/qa-skills.git
claude plugin install qa-skills@qa-skills-marketplace
```

Để cài nhánh `dev` thay vì nhánh mặc định, thêm ref sau dấu `#`:

```
claude plugin marketplace add https://github.com/havv-workspaces/qa-skills.git#dev
claude plugin install qa-skills@qa-skills-marketplace
```

Từ bản clone cục bộ, dùng `claude plugin marketplace add <đường-dẫn-bản-clone>`. Trên Windows có thể gặp `EPERM ... symlink` nếu bản clone có `node_modules` (symlink của pnpm); hãy dùng bản clone sạch hoặc cài từ GitHub. Mở phiên Claude Code mới sau khi cài. Chi tiết: [docs/install.md](docs/install.md).

## Thử trên ứng dụng mẫu

`fixtures/app/` là cửa hàng nhỏ (front end và API) có 10 lỗi bật/tắt được, dùng cho bộ test:

```
node fixtures/app/start.ts --port 4173 --bugs B01,B02
```

Sau đó nhờ Claude tái hiện một triệu chứng, ví dụ "The cart badge stays 0 after Add to cart at http://127.0.0.1:4173, reproduce it". Danh sách lỗi cài sẵn: [docs/bugs.md](docs/bugs.md).

## Chưa kiểm chứng

- Harness đo chất lượng (`harness/measure.ts`) chưa được chạy. Nó khởi động các phiên `claude -p` và tốn hạn mức Claude Code của bạn, nên chưa có số liệu "bắt được bao nhiêu trên 10 lỗi" hay "test chạy ngay". Xem [docs/measure.md](docs/measure.md).
- Các skill chưa được thử với báo cáo lỗi thật của dự án thật; mới có ứng dụng mẫu và bộ test chuẩn.
- Mới thử trên Windows. Script là Node thuần nên macOS và Linux nhiều khả năng chạy được.
- Chưa thử cài bằng ref `#dev`.

## Hạn chế

- Chỉ Chromium; định dạng kịch bản gồm một tập bước cố định (`goto`, `click`, `fill`, `press`, `select`, `screenshot`, `expect`, `api`). Xem skill `reproduce` để biết định dạng.
- Skill chỉ tái hiện và viết test; không sửa ứng dụng trừ khi bạn yêu cầu trong luồng `debug-web`.
- `scripts/repro.ts` ghi vào thư mục tạm `qa-skills-repro-*` nếu không truyền `--out`; đường dẫn được in ra, hãy xóa khi xong. Trace mặc định gọn; thêm `--trace-full` để có ảnh chụp và snapshot.

## Cấu trúc

```
.claude-plugin/   plugin.json, marketplace.json
skills/           reproduce, test-cases, debug-web
scripts/          repro.ts, run-tests.ts, validate-plugin.ts, install-local.ts
fixtures/app/     cửa hàng mẫu với 10 lỗi bật/tắt được; checks.ts = kiểm tra chuẩn
test/             bộ test chuẩn và test script/plugin
harness/          đo chất lượng qua `claude -p` (chưa chạy)
docs/             design.md, bugs.md, install.md, measure.md
```

## Phát triển

```
pnpm install --ignore-workspace
pnpm exec playwright install chromium
pnpm test        # test chuẩn và kiểm tra script/plugin
pnpm validate    # cấu trúc plugin
```

Dùng `corepack pnpm` nếu chưa có pnpm toàn cục. Ghi chú thiết kế: [docs/design.md](docs/design.md).

Phát hành: `.github/workflows/version-bump.yml` tăng số patch trên `dev` mỗi chu kỳ phát hành; `.github/workflows/release.yml` tạo GitHub Release mỗi ngày một lần khi phiên bản trên `main` chưa có tag.

## Giấy phép

[MIT](LICENSE) © 2026 Vu Van Ha
