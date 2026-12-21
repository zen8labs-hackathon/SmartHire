# Employees · Tổng hợp triển khai

Phạm vi gồm hai commit `5d5c93f`, `fb39399` và các thay đổi trong workspace sau đó. Báo cáo mô tả mã nguồn và kiểm thử trên môi trường tách biệt. Trạng thái triển khai, migration và dữ liệu trên máy chủ thật chưa được xác nhận.

## 1. Luồng sử dụng

1. Đăng nhập thành công bằng tài khoản công ty. SmartHire ghi nhận lần đầu trên tài khoản đó. Người dùng có thể đã có tài khoản từ trước. Khi tài khoản cũ được liên kết, hệ thống giữ ID và quyền hiện có.
2. Mở **Employees** trong nhóm Work 2. Table và Card lấy dữ liệu thật, lọc đồng thời theo Chapter, Employment Type và Role. Chuyển chế độ vẫn giữ các bộ lọc. Nếu không có kết quả, chỉ thanh công cụ có Reset.
3. Mở menu **⋯** để View Profile. Hộp thoại hiển thị tên, email, avatar, Role, Chapter Head, Birth Date, Phone, About và Employment Type. Có trạng thái đang tải, hồ sơ trống, hồ sơ không còn và Retry khi tải lỗi.
4. Mở **Profile Settings** để tự thay đổi Display Name, Birth Date, Phone, About hoặc avatar. Email lấy theo tài khoản. Role và Chapter Head phản ánh phân quyền hiện có. Display Name cho phép trùng, có dấu, khoảng trắng và emoji. Xóa tên thì dùng lại username.
5. Bấm **Employee Details** cạnh Table và Card. Tab mới trình chiếu theo phạm vi đang lọc. Chọn tên ở cạnh trái, cuộn, vuốt hoặc dùng phím mũi tên. Trên điện thoại, danh sách nằm ngang phía trên. Trang chỉ có thao tác điều hướng cho mọi vai trò.
6. Chủ hồ sơ lưu thay đổi ở Profile Settings, sau đó mở lại hoặc tải lại slide để xem bản mới. Name, Date of birth, Phone và Email là bốn thông tin chính. About chỉ hiện nếu có nội dung. Avatar dùng chung với tài khoản. Nếu chưa có ảnh hoặc tải ảnh lỗi, trang dùng chữ cái từ tên.

| Thao tác | Ai được thực hiện |
| --- | --- |
| Xem hồ sơ và avatar đồng nghiệp đủ điều kiện | Tài khoản còn hiệu lực đã đăng nhập công ty hoặc có quyền HR, Admin |
| Sửa thông tin cá nhân và ảnh | Chỉ chính chủ qua Profile Settings |
| Sửa dữ liệu, thay hoặc gỡ ảnh tại Employee Details | Không có vai trò nào |
| Đổi hoặc bỏ Employment Type | HR và Admin tại View Profile |
| Delete User | HR và Admin, trừ chính mình và tài khoản Admin |
| Mở dữ liệu mẫu PowerPoint | Mọi tài khoản đăng nhập trên dev khi chưa áp dụng bộ lọc |

## 2. Frontend và điều hướng

| File hoặc nhóm file | Thay đổi |
| --- | --- |
| `lib/nav/menu.ts`, `lib/nav/menu.test.ts` | Thêm mục Employees, đường dẫn và kiểm tra điều hướng. |
| `app/admin/employees/page.tsx`, `employee-types.ts` | Đọc danh sách, thông tin Chapter và định nghĩa kiểu dữ liệu. |
| `app/admin/employees/employees-directory.tsx` | Table, Card, bộ lọc, chuyển chế độ, số lượng kết quả, menu, xác nhận xóa và mở trình chiếu. Đã bỏ `employees-preview.tsx` và `mock-employees.ts` của bản dựng thử. |
| `app/admin/employees/employee-profile.tsx`, `profile-request.ts` | View Profile, avatar dự phòng, kiểm tra phản hồi, phân biệt 404 với lỗi có thể thử lại. |
| `app/admin/employees/employment-types/employment-type-form.tsx`, `model.ts` | Điều khiển Full-time, Intern và bỏ phân loại trong View Profile. |
| `components/admin/shell/user-modal.tsx`, `account-avatar.tsx` | Profile Details, Edit Name, Edit Profile và các thao tác chọn, lưu, gỡ ảnh. |
| `components/admin/shell/dashboard-layout.tsx`, `sidebar.tsx`, `user-dropdown.tsx`, `app/admin/layout.tsx`, `app/dashboard/layout.tsx` | Dùng tên và avatar tài khoản ở thanh bên và menu, đồng bộ khi đóng hồ sơ và tải lại. |
| `app/employees/details/page.tsx`, `slide-deck.tsx`, `employee-details.tsx` | Xác thực, mở slide theo bộ lọc, danh sách bên cạnh, tiến độ, thao tác lướt và bố cục hồ sơ thích ứng màn hình. |

## 3. Backend và dữ liệu

| File | Trách nhiệm |
| --- | --- |
| `app/api/auth/azure/callback/route.ts` | Khi tạo phiên đăng nhập, giữ thời điểm đầu tiên bằng `COALESCE(first_company_sign_in_at, now())`. |
| `app/account/actions.ts` | Đọc hồ sơ, lấy tên và avatar, lưu Display Name, thông tin cá nhân, thay và gỡ avatar theo ID của phiên đăng nhập. |
| `app/api/admin/employees/[id]/route.ts`, `viewer-access.ts`, `avatar/route.ts` | GET hồ sơ và ảnh, kiểm tra người xem và người được xem. Cho chính chủ đọc ảnh của mình. Phản hồi chứa dữ liệu cá nhân dùng `private, no-store`. |
| `lib/employee-avatar.ts`, `package.json`, `package-lock.json` | URL avatar có phiên bản, giới hạn 750 KB và khai báo trực tiếp thư viện sharp. JPEG, PNG, WebP hợp lệ được xoay theo hướng ảnh, cắt thành 256 × 256 và lưu WebP vào kho S3. Database lưu khóa ảnh. |
| `app/admin/employees/employment-types/actions.ts` | Kiểm tra quyền, nhân viên đích và giá trị. Chỉ cập nhật phân loại việc làm. |
| `app/admin/actions.ts` | `deleteEmployee` khóa bản ghi, kiểm tra quyền và mục tiêu, xóa mềm và thu hồi refresh token trong cùng giao dịch. Nếu đăng nhập công ty lại sau khi bị xóa, luồng hiện có có thể tạo tài khoản mới với quyền Employees. |
| `lib/db/employee-details.ts`, `lib/employee-details.ts` | Đọc danh sách điều hướng và thông tin cá nhân của slide đang chọn. Kiểm tra lại phạm vi khi mở URL trực tiếp. |
| `lib/db/employee-samples.ts`, `app/api/admin/employees/sample/[id]/route.ts` | Đọc dữ liệu và ảnh cục bộ theo UUID trong chế độ development sau khi xác thực phiên đăng nhập. |
| `scripts/extract-employee-samples.py`, `.gitignore`, `.dockerignore`, `next.config.ts` | Tái tạo bộ mẫu trên máy. Loại thư mục mẫu khỏi Git, Docker và danh sách tệp đóng gói standalone. |

Đã bỏ các tệp thử nghiệm `app/employees/details/actions.ts`, `app/employees/details/profile-photo.tsx` và `app/api/admin/employees/[id]/photo/route.ts`. Employee Details không còn thao tác ghi hồ sơ hay API tải ảnh riêng.

## 4. PostgreSQL và migration

Danh sách dùng `users` với `first_company_sign_in_at IS NOT NULL` và `deleted_at IS NULL`. Thông tin bổ sung nối qua `employee_profiles.user_id`. Chapter lấy từ `profile_chapters` và `chapters`. Quyền Chapter Head dựa vào `profile_chapters.role = 'head'`. Giá trị role nội bộ `none` được hiển thị là Employees. Added Date dùng `users.created_at`, khác thời điểm đăng nhập lần đầu.

| Thứ tự | Migration | Thay đổi |
| --- | --- | --- |
| 1 | [1797484307285_employee-profiles.sql](../../migrations/1797484307285_employee-profiles.sql) | Thêm `users.first_company_sign_in_at timestamptz`. Tạo `employee_profiles` với `user_id uuid` là khóa chính tham chiếu `users.id` có ON DELETE CASCADE, `employment_type text` nhận `full_time`, `intern` hoặc NULL, `birth_date date`, `about text`, `phone text`, `avatar_key text` và `updated_at timestamptz` mặc định now(). |
| 2 | [1797900000000_employee-details.sql](../../migrations/1797900000000_employee-details.sql) | Thêm `full_name varchar(120)` và `profile_photo_key text` cho phương án cũ. Giữ lịch sử migration và dữ liệu đã có. Trang hiện tại bỏ qua cả hai cột. |
| 3 | [1797900000001_employee-display-name.sql](../../migrations/1797900000001_employee-display-name.sql) | Thêm `display_name text` vào `employee_profiles`. Giữ nguyên `users.username` và các liên kết tài khoản cũ. |

- Không có bảng employees riêng hoặc migration nhập nhân viên hàng loạt. Migration đầu không tự điền lịch sử đăng nhập. Tài khoản chưa có mốc này chỉ xuất hiện sau lần đăng nhập công ty thành công tiếp theo.
- Birth Date phải hợp lệ và không ở tương lai. About tối đa 500 ký tự. Phone tối đa 32 ký tự, có thể có dấu + ở đầu, khoảng trắng, ngoặc và gạch nối. Để trống trường tùy chọn sẽ lưu NULL.
- Bản chuyển sang Read-only không cần migration mới. Khi triển khai, kiểm tra các migration đang chờ trên đúng database trước khi dùng `npm run db:migrate`. Lệnh này áp dụng tất cả migration đang chờ của dự án. Kiểm tra cấu hình S3 để tải và đọc avatar. Không chạy Down để dọn cột cũ vì có thể mất dữ liệu.

## 5. Dữ liệu mẫu

Từ 77 slide trong `member_slide.pptx`, lấy 64 trang nhân viên và 64 ảnh. Có 5 ngày sinh đầy đủ, 59 năm sinh, 52 số điện thoại, 57 email và 27 phần About. Các trang tiêu đề, phân nhóm và trang không có hồ sơ được bỏ qua. Giữ năm nếu chỉ có năm. Giữ dấu phân cách số điện thoại theo nguồn. Dùng sở thích và lời tự giới thiệu cho About, không tự điền dữ liệu còn thiếu.

Bộ mẫu nằm trong `.employee-samples/` trên máy phát triển. Ảnh và thông tin nhận dạng cá nhân không đi kèm Git. Công cụ đọc theo bố cục cụ thể của tệp PowerPoint đã cung cấp. Có thể tái tạo bằng `python3 scripts/extract-employee-samples.py /đường/dẫn/member_slide.pptx` từ thư mục dự án. Khi chạy dev, mọi tài khoản đã đăng nhập bấm Employee Details để mở ngay 64 hồ sơ qua `/employees/details`. Nếu đã áp dụng bộ lọc, không có bộ dữ liệu hợp lệ hoặc đang chạy production, trang lấy dữ liệu SmartHire như trước. Table và Card luôn dùng dữ liệu thật. Không tạo tài khoản, ghi thông tin mẫu vào PostgreSQL hoặc đưa ảnh mẫu lên S3.

## 6. Tài liệu và kiểm thử

- [Chỉ mục đặc tả](index.html) và các trang 01–08 bao gồm đặc tả chức năng, quy tắc, từ điển dữ liệu, sơ đồ, các quyết định, đối chiếu yêu cầu, phân quyền và nghiệm thu. Dùng chung `employees-doc.css`.
- Unit test có `app/account/avatar.test.ts`, `app/account/profile-details.test.ts`, `app/admin/employees/profile-request.test.ts`, `app/admin/employees/employment-types/actions.test.ts` và `lib/nav/menu.test.ts`.
- [Hướng dẫn kiểm thử](../../tests/employees/README.md) kèm `tests/employees/directory.browser.mjs`, `fixture.jsx`, `boundaries.mjs`, `package.json`, `package-lock.json` và `.gitignore`. Chrome đạt 43/43 ca cho Table, Card và Employee Details.
- `app/api/admin/employees/vitest.config.mjs`, `delete.integration.ts`, `[id]/access.integration.ts` và `[id]/details.integration.ts` đạt 96/96 ca trên PostgreSQL thử nghiệm. Có kiểm tra tên, dữ liệu cũ, quyền, lọc, xóa, phiên đăng nhập và migration.
- Trình duyệt chạy với bản SmartHire thử nghiệm riêng đã kiểm tra chuyển slide, hồ sơ mẫu trên desktop và điện thoại, quyền xem của nhân viên thường, 64 ảnh và tính toàn vẹn của ba bảng users, employee_profiles, profile_chapters trước và sau khi xem. Đã kiểm tra avatar mặc định, tải, thay, gỡ ảnh và tải lại trang trên Employee Details, Table, Card, View Profile, sidebar và menu tài khoản.
- Toàn dự án có 1.001 bài test đạt, 8 bài lỗi trùng với lần chạy trước thay đổi Read-only. Một lỗi nằm trong `lib/db/jobs.test.ts`, bảy lỗi trong `lib/candidates/resolve-profile-conflict.test.ts`.
