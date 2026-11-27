# SmartHire — Đặc tả yêu cầu nghiệp vụ Export Report

**Phiên bản:** 1.0  
**Ngày:** 19/11/2026  
**Trạng thái:** Draft — phạm vi 8 use case đã được người yêu cầu cung cấp; các quy tắc chi tiết cần được xác nhận  
**Phân hệ:** Position Management  
**Người dùng chính:** HR Manager  
**Người dùng bổ sung:** Recruiter trong phạm vi job được phân quyền

## 1. Mục đích và căn cứ

### 1.1. Vấn đề cần giải quyết

HR Manager cần tổng hợp dữ liệu tuyển dụng theo recruiter, kỳ báo cáo và position/chapter để đánh giá:

- Khối lượng CV tiếp nhận và đầu vào có thể sử dụng.
- Kết quả ứng viên qua các mốc tuyển dụng.
- Chất lượng ứng viên được giới thiệu.
- Tốc độ xử lý và hồ sơ đang chờ.
- Sự khác biệt giữa các kỳ, recruiter và position.

Tính năng cung cấp số liệu có thể đối chiếu và xuất thành báo cáo phục vụ trao đổi, phân tích và đánh giá performance. Báo cáo không tự quyết định recruiter đạt/không đạt performance hoặc tự xếp hạng bằng một điểm tổng khi chưa có bộ tiêu chí được phê duyệt.

### 1.2. Căn cứ và mức độ xác nhận

| Nội dung | Căn cứ | Trạng thái |
|---|---|---|
| HR Manager dùng report đánh giá performance recruiter | Use case thực tế do người yêu cầu cung cấp trong trao đổi | Đã xác nhận nhu cầu |
| Phạm vi 8 use case trong mục 3 | Danh sách do người yêu cầu cung cấp | Đã xác nhận phạm vi cần đặc tả |
| Có nền tảng CV upload, application, pipeline, lịch sử chuyển bước, AI matching và PDF position | Đã đối chiếu mã nguồn trong workspace ở lượt phân tích trước | Căn cứ về nền tảng hiện có; không xác nhận độ đầy đủ của dữ liệu vận hành |
| HR đang tổng hợp thủ công tốn nhiều thời gian hoặc thường sai số | Chưa có quan sát, mẫu báo cáo hoặc số đo thực tế | Giả thuyết; không coi là sự thật đã được xác nhận |
| Công thức, cách tính đóng góp, phạm vi chỉ số và hành vi chi tiết trong tài liệu | Đề xuất nghiệp vụ để review | Chưa phê duyệt; xem danh sách quyết định tại mục 10 |

### 1.3. Kết quả mong muốn

Người có quyền có thể chọn phạm vi, đọc được đầu vào–kết quả–chất lượng–thời gian xử lý của recruiter, hiểu cách tính, đối chiếu tới hồ sơ và xuất báo cáo phù hợp với mục đích sử dụng.

Không đặt mục tiêu định lượng về thời gian tiết kiệm hoặc mức cải thiện performance khi chưa có số liệu nền.

## 2. Phạm vi và đối tượng

### 2.1. Trong phạm vi

- Báo cáo một hoặc nhiều recruiter, position và chapter.
- Khoảng thời gian tùy chọn, theo tháng/quý/năm; so sánh giữa các kỳ.
- Đầu vào CV, kết quả tuyển, chất lượng ứng viên, hiệu quả xử lý.
- Danh sách chi tiết làm căn cứ cho các chỉ số.
- Xuất PDF và Excel.
- Phân quyền đối với lựa chọn, số liệu, chi tiết và file xuất.

### 2.2. Ngoài phạm vi tài liệu

- Thiết kế dữ liệu, API, công nghệ, xử lý nền và kế hoạch implementation.
- Thay đổi thuật toán AI matching hoặc tự động quyết định tuyển ứng viên.
- Thiết lập KPI, trọng số, thưởng/phạt hoặc bảng xếp hạng performance tổng hợp.
- Chi phí tuyển dụng, ngân sách, năng suất sau khi nhận việc và retention.
- Gửi email tự động, đặt lịch xuất định kỳ và thư viện mẫu báo cáo cá nhân.

### 2.3. Vai trò

| Vai trò | Mục đích sử dụng | Phạm vi đã yêu cầu |
|---|---|---|
| HR Manager | Tổng hợp, đối chiếu, so sánh và xuất báo cáo đánh giá recruiter | Toàn bộ phạm vi tuyển dụng trong SmartHire |
| Recruiter | Xem và xuất dữ liệu phục vụ công việc tại job được giao quyền | Các job được phân quyền |

HR Manager là vai trò nghiệp vụ trong tài liệu. Việc nhận diện người được giao vai trò này cần được xác nhận; tài liệu không mặc định mọi tài khoản HR đều là HR Manager.

Yêu cầu “recruiter được xem job được phân quyền” chưa giải quyết việc họ có được xem performance của recruiter khác trên cùng job hay không. Đây là quyết định cần xác nhận, không tự bổ sung giới hạn “chỉ xem bản thân”.

## 3. Danh mục use case

| ID | Use case | Đầu ra chính |
|---|---|---|
| UC-01 | Chọn phạm vi báo cáo | Phạm vi người, thời gian, position/chapter và cách đọc kỳ báo cáo |
| UC-02 | Thống kê CV thu thập | Khối lượng đầu vào, tình trạng hồ sơ và nguồn referral |
| UC-03 | Thống kê kết quả tuyển | Số ứng viên qua từng mốc, kết quả offer và lý do |
| UC-04 | Đánh giá chất lượng ứng viên | Mức phù hợp, kết quả chuyên môn, tỷ lệ và lý do không đạt |
| UC-05 | Theo dõi hiệu quả xử lý | Thời gian tiếp nhận/xử lý và hồ sơ đang chờ |
| UC-06 | So sánh và xem xu hướng | Khác biệt giữa kỳ, recruiter, position và diễn biến chỉ số |
| UC-07 | Export báo cáo | PDF để trình bày, Excel để phân tích |
| UC-08 | Phân quyền báo cáo | Phạm vi sử dụng và dữ liệu được phép xem/xuất |

Tám use case là toàn bộ phạm vi đặc tả, chưa thể hiện cam kết thứ tự triển khai hoặc phạm vi của một phiên bản phát hành.

## 4. Khái niệm và quy tắc chung

### 4.1. Đơn vị thống kê

| Khái niệm | Định nghĩa sử dụng trong tài liệu |
|---|---|
| CV/file tiếp nhận | Một lượt/file tiếp nhận có ghi nhận. Một ứng viên có thể có nhiều lượt hoặc phiên bản CV. Cách xử lý gửi lại/retry cần chốt. |
| Ứng viên duy nhất | Một người sau khi áp dụng quy tắc nhận diện và gộp trùng được thống nhất. |
| Application | Một hồ sơ ứng tuyển của một ứng viên tại một position. Là đơn vị chính để theo dõi kết quả tuyển. |
| Hồ sơ hợp lệ | Hồ sơ đạt điều kiện nghiệp vụ tiếp nhận đã phê duyệt. Khác với “file xử lý kỹ thuật thành công” và khác với “đạt yêu cầu tuyển dụng”. |
| Hồ sơ trùng | Phải phân biệt trùng file, ứng viên đã tồn tại và application trùng tại position. Không tự cộng các loại chồng lấn thành tổng trùng. |
| Referral | Một nguồn ứng viên. Hồ sơ referral có thể hợp lệ, trùng, đạt hoặc không đạt. |
| Đóng góp recruiter | Mối liên hệ được xác nhận giữa recruiter và một hoạt động/kết quả. Người upload không mặc nhiên là người thu thập hoặc được ghi nhận tuyển thành công. |
| Ngày chốt dữ liệu | Thời điểm cuối mà kết quả đã ghi nhận được đưa vào báo cáo. |

### 4.2. Hai cách đọc thời gian

**A. Hoạt động phát sinh trong kỳ**

- CV được tiếp nhận trong kỳ, kết quả phỏng vấn được ghi nhận trong kỳ, offer được chấp nhận trong kỳ… được thống kê theo mốc tương ứng.
- Những nhóm này có thể không cùng ứng viên.
- Không lấy các tổng độc lập đó chia cho nhau để gọi là tỷ lệ chuyển đổi.
- Hồ sơ chờ xử lý là trạng thái tại ngày chốt, cần ghi rõ bao gồm tồn từ trước kỳ hay chỉ đầu vào trong kỳ.

**B. Kết quả của nhóm CV tiếp nhận trong kỳ**

- Xác định nhóm CV/application đầu vào trong kỳ theo quy tắc được phê duyệt.
- Theo dõi kết quả của cùng nhóm đó tới ngày chốt dữ liệu.
- Thể hiện hồ sơ đang chờ/đang đánh giá; nhóm mới không được mặc định là không đạt.
- Khi một CV được dùng cho nhiều application, phải nói rõ nhóm được xác định theo ngày nhận CV hay ngày giới thiệu application vào position.

Các ngày đầu/cuối kỳ và múi giờ phải hiển thị rõ. Đề xuất dùng ngày nghiệp vụ theo UTC+7; cần xác nhận kỳ theo lịch thông thường hay năm tài chính.

### 4.3. Các quy tắc xuyên suốt

- BR-01: Phạm vi và ngày chốt phải nhất quán giữa tổng quan, chi tiết, so sánh và file xuất.
- BR-02: Mỗi chỉ số có đơn vị, cách tính, mốc thời gian, điều kiện bao gồm/loại trừ và quy tắc ghi nhận recruiter.
- BR-03: Các chỉ số tổng hợp phải đối chiếu được về hồ sơ hoặc sự kiện phù hợp với đơn vị đếm.
- BR-04: Số 0, thiếu dữ liệu, chưa có kết quả và không đủ quyền là các trạng thái khác nhau.
- BR-05: Mẫu số bằng 0 hiển thị “Không áp dụng”, không hiển thị tỷ lệ 0%.
- BR-06: Tỷ lệ hiển thị kèm số lượng, ví dụ 8/20 — 40%; quy tắc làm tròn phải thống nhất.
- BR-07: Số hiện ở stage khác số từng đạt/đi qua stage. Kết quả phải dựa trên định nghĩa mốc và bằng chứng tương ứng.
- BR-08: Không gộp các stage khác ý nghĩa chỉ vì cùng tên hoặc cùng thứ tự trên pipeline. Khi tổng hợp nhiều position phải có cách đối chiếu mốc nghiệp vụ hoặc hiển thị riêng.
- BR-09: Trùng CV, chuyển recruiter, nhiều người cùng tham gia, chuyển position, hồ sơ gộp/xóa/khôi phục phải có quy tắc đếm trước khi phát hành báo cáo.
- BR-10: Hồ sơ chưa xác định recruiter, nguồn hoặc kết quả được thể hiện thành nhóm riêng, không âm thầm loại bỏ.
- BR-11: Từ chối offer, bị công ty từ chối và rút lui ở các vòng khác phải được phân biệt.
- BR-12: AI matching là một tín hiệu phù hợp với JD; không tự thay thế đánh giá chuyên môn hoặc kết luận performance.
- BR-13: Khi cùng kết quả được ghi nhận cho nhiều recruiter, phải nêu rõ cách chia/ghi công và cách tính tổng. Không cộng tổng cá nhân thành tổng tổ chức nếu có trùng đóng góp.

## 5. Đặc tả chi tiết 8 use case

### UC-01 — Chọn phạm vi báo cáo

**Mục tiêu:** Xác định chính xác đối tượng và thời gian cần đánh giá.  
**Tác nhân:** HR Manager, Recruiter.  
**Kích hoạt:** Người dùng bắt đầu tạo báo cáo từ Position Management.  
**Tiền điều kiện:** Người dùng đã đăng nhập và có phạm vi truy cập được xác định theo UC-08.

**Thông tin lựa chọn**

- Một/nhiều recruiter hoặc toàn bộ recruiter trong phạm vi được phép.
- Một/nhiều chapter; một/nhiều position thuộc phạm vi đó.
- Khoảng ngày hoặc tháng/quý/năm; hiển thị ngày cụ thể sau khi chọn.
- Cách đọc kỳ theo mục 4.2 và ngày chốt kết quả nếu khác ngày cuối kỳ.

**Luồng chính**

1. Người dùng mở tạo báo cáo; từ position chi tiết thì position đó được điền sẵn.
2. Chọn chapter/position và recruiter.
3. Chọn thời gian và cách đọc kỳ báo cáo.
4. Hệ thống trình bày tóm tắt lựa chọn, kể cả ngày chốt.
5. Người dùng xác nhận phạm vi để xem các phần báo cáo hoặc tiếp tục chọn nội dung.

**Ngoại lệ và nhánh thay thế**

- Ngày bắt đầu sau ngày kết thúc: yêu cầu sửa trước khi tiếp tục.
- Đổi chapter làm một số position không còn phù hợp: thông báo các lựa chọn bị ảnh hưởng và cập nhật tóm tắt.
- Không có dữ liệu: giữ phạm vi, hiển thị trạng thái rỗng, cho phép điều chỉnh hoặc xuất báo cáo rỗng có ghi chú.
- Có hồ sơ chưa xác định recruiter: hiển thị nhóm riêng trong phạm vi phù hợp; không tự gán cho người upload.
- Đối tượng hết quyền: xử lý theo UC-08, không tự mở rộng sang đối tượng khác.

**Đầu ra:** Phạm vi được áp dụng thống nhất cho các use case còn lại.

**Tiêu chí nghiệm thu**

- AC-01.1: Chọn nhiều position cho một recruiter tạo được báo cáo tổng hợp và phần phân rã theo position.
- AC-01.2: Tóm tắt ghi rõ recruiter, chapter/position, ngày đầu/cuối, cách đọc kỳ và ngày chốt.
- AC-01.3: Không lựa chọn hoặc nhận dữ liệu vượt quyền; thời gian không hợp lệ không tạo báo cáo.
- AC-01.4: Phạm vi rỗng được phân biệt với phạm vi không có quyền.

### UC-02 — Thống kê CV thu thập

**Mục tiêu:** Cho biết recruiter tạo được bao nhiêu đầu vào, tình trạng đầu vào và nguồn referral.  
**Tác nhân:** HR Manager; Recruiter theo quyền.  
**Kích hoạt:** Xem phần đầu vào CV.  
**Tiền điều kiện:** Có phạm vi UC-01; quy tắc đếm và ghi nhận recruiter đã được phê duyệt, hoặc chỉ số được đánh dấu chưa đủ dữ liệu.

**Nội dung**

- Số lượt/file CV tiếp nhận.
- Số ứng viên duy nhất được nhận diện.
- Số application được giới thiệu vào các position đã chọn.
- Hồ sơ hợp lệ, không hợp lệ và chưa xác định tính hợp lệ.
- Phân loại trùng file, ứng viên đã tồn tại, application trùng.
- Trạng thái xử lý: chờ, đang xử lý, hoàn tất, lỗi.
- Phân bố theo nguồn, gồm referral; số hồ sơ và tỷ trọng theo đơn vị đếm được ghi rõ.
- Phân rã theo recruiter, position và nguồn.

**Luồng chính**

1. Hiển thị số tổng theo phạm vi và kỳ đã chọn.
2. Hiển thị phân loại hợp lệ/trùng/xử lý và nguồn.
3. Người dùng chọn một số liệu hoặc nhóm để xem danh sách căn cứ.
4. Danh sách thể hiện recruiter ghi nhận, nguồn, thời gian, tình trạng và lý do loại nếu có.

**Ngoại lệ và nhánh thay thế**

- Một người có nhiều CV: số CV và số người được hiển thị riêng.
- File được gửi lại hoặc xử lý lại: áp dụng quy tắc lượt tiếp nhận đã chốt, không mặc định tăng thành ứng viên mới.
- Nguồn chưa xác định: hiển thị nhóm “Chưa xác định nguồn”.
- Không có tiêu chí hợp lệ được xác nhận: chưa hiển thị chỉ số đó như một kết quả chính thức.

**Đầu ra:** Bảng đầu vào theo recruiter, danh sách căn cứ và các nhóm dữ liệu thiếu.

**Tiêu chí nghiệm thu**

- AC-02.1: Số CV, người và application có nhãn/đơn vị riêng, không hoán đổi.
- AC-02.2: Hồ sơ referral vẫn xuất hiện trong nhóm hợp lệ hoặc trùng tương ứng; không cộng referral vào tổng trạng thái hồ sơ.
- AC-02.3: Mỗi số liệu đối chiếu được với danh sách căn cứ, có giải thích nếu các nhóm chồng lấn.
- AC-02.4: Xử lý thành công không mặc định được ghi là đạt yêu cầu tuyển dụng.

### UC-03 — Thống kê kết quả tuyển

**Mục tiêu:** Đo các kết quả tuyển mà nhóm hồ sơ/recruiter tạo ra theo từng mốc.  
**Tác nhân:** HR Manager; Recruiter theo quyền.  
**Kích hoạt:** Xem phần kết quả tuyển.  
**Tiền điều kiện:** UC-01 và các định nghĩa mốc nghiệp vụ đã được xác nhận.

**Các mốc dự kiến**

| Mốc | Bằng chứng nghiệp vụ cần có |
|---|---|
| Qua scan CV | Kết quả duyệt CV; cần xác nhận là duyệt của con người hay tiêu chí tự động |
| Qua phỏng vấn | Kết quả đạt của vòng cụ thể; làm rõ có cần đạt toàn bộ vòng bắt buộc không |
| Nhận offer | Đã phát hành/gửi offer cho ứng viên; không chỉ đang ở stage tên Offer |
| Chấp nhận offer | Có ghi nhận chấp nhận và ngày tương ứng |
| Từ chối offer | Có ghi nhận từ chối, ngày và lý do nếu có |
| Chờ phản hồi offer | Đã gửi nhưng chưa có kết quả, phân biệt quá hạn nếu có quy tắc |
| Nhận việc | Chỉ tính nếu có nghiệp vụ xác nhận thực tế; ngày dự kiến bắt đầu chưa đủ |

**Luồng chính**

1. Hiển thị số application đạt từng mốc theo recruiter và position.
2. Hiển thị trạng thái offer và phân bố lý do từ chối.
3. Cho phép xem số hiện ở stage bên cạnh, với nhãn khác số đạt mốc.
4. Người dùng mở danh sách application của mốc để đối chiếu thời gian, kết quả và recruiter ghi nhận.

**Ngoại lệ và nhánh thay thế**

- Application đi qua một mốc nhiều lần: đề xuất đếm một application cho một mốc trong phạm vi; số lượt xử lý là chỉ số khác. Cần phê duyệt cách xử lý giữa nhiều kỳ.
- Nhiều vòng phỏng vấn: hiển thị theo vòng hoặc nhóm mốc đã đối chiếu ý nghĩa giữa các pipeline.
- Offer hết hạn/rút lại/thay thế: không tự xem là ứng viên từ chối; quy tắc phân loại cần xác nhận.
- Thiếu lý do: giữ kết quả và nhóm “Chưa ghi nhận lý do”.
- Stage bị đổi tên hoặc pipeline thay đổi: phải thể hiện cách hiểu mốc, không diễn giải sai lịch sử.

**Đầu ra:** Bảng kết quả theo recruiter/position/mốc, kết quả offer, lý do và danh sách đối chiếu.

**Tiêu chí nghiệm thu**

- AC-03.1: Phân biệt số hiện ở stage và số đã đạt mốc.
- AC-03.2: Chấp nhận, từ chối, chờ phản hồi có định nghĩa riêng; không coi thiếu phản hồi là từ chối.
- AC-03.3: Lý do chưa ghi nhận không làm mất hồ sơ khỏi tổng.
- AC-03.4: Số liệu sử dụng đúng mốc ngày của cách đọc kỳ đã chọn.

### UC-04 — Đánh giá chất lượng ứng viên

**Mục tiêu:** Cho HR Manager bằng chứng về mức phù hợp đầu vào, năng lực được đánh giá và kết quả tuyển.  
**Tác nhân:** HR Manager; Recruiter theo quyền.  
**Kích hoạt:** Xem phần chất lượng ứng viên.  
**Tiền điều kiện:** UC-01; tiêu chí phù hợp và quy tắc tổng hợp kết quả được xác nhận.

**Ba lớp nội dung**

1. **Phù hợp đầu vào:** phân bố điểm/nhóm AI matching, số đã chấm/chưa chấm/lỗi; tỷ lệ đạt ngưỡng đã phê duyệt.
2. **Chuyên môn được xác nhận:** đạt/không đạt/đang chờ đánh giá theo vòng; kết quả chuyên môn, lý do không đạt.
3. **Kết quả tuyển:** được offer, chấp nhận/từ chối và lý do; dẫn chiếu UC-03 để tránh dùng hai định nghĩa khác nhau.

**Luồng chính**

1. Hiển thị từng lớp với quy mô mẫu, tỷ lệ và độ đầy đủ dữ liệu.
2. Người dùng chọn recruiter/position hoặc xem nhóm đã chọn.
3. Mở chi tiết ứng viên để đối chiếu đánh giá, kết quả và lý do được phép xem.
4. Khi các position dùng tiêu chí hoặc thang đánh giá khác nhau, hiển thị riêng hoặc ghi rõ không so sánh trực tiếp.

**Ngoại lệ và nhánh thay thế**

- Chưa chấm AI/lỗi: hiển thị riêng, không xếp vào không phù hợp.
- Chưa đủ đánh giá: hiển thị chờ, không xếp vào không đạt.
- Có nhiều reviewer bất đồng: giữ dấu hiệu chưa có kết luận nếu chưa có quy tắc tổng hợp.
- Chấm lại AI hoặc đổi JD: phải ghi rõ sử dụng kết quả nào và thời điểm nào; không để người đọc tưởng đó là điểm tại lúc tiếp nhận.
- Chỉ có ghi chú/PDF tự do: chưa mặc định chuyển thành điểm số chuyên môn có thể so sánh.

**Đầu ra:** Bảng chất lượng theo lớp, tỷ lệ kèm mẫu số, trạng thái thiếu dữ liệu và danh sách bằng chứng.

**Tiêu chí nghiệm thu**

- AC-04.1: AI matching và kết quả phỏng vấn được thể hiện riêng.
- AC-04.2: Tỷ lệ đạt AI dùng mẫu số đã được chấm thành công, đồng thời thể hiện độ bao phủ trên toàn nhóm.
- AC-04.3: Tỷ lệ đạt vòng có nhóm chờ rõ ràng; không coi chờ là không đạt.
- AC-04.4: Không tạo điểm performance tổng từ điểm AI hoặc từ ghi chú chưa chuẩn hóa.

### UC-05 — Theo dõi hiệu quả xử lý

**Mục tiêu:** Phân biệt khối lượng tồn và tốc độ xử lý, giúp xác định công việc cần theo dõi.  
**Tác nhân:** HR Manager; Recruiter theo quyền.  
**Kích hoạt:** Xem phần thời gian và hồ sơ chờ xử lý.  
**Tiền điều kiện:** Các mốc bắt đầu/kết thúc và loại thời gian đã thống nhất.

**Nội dung dự kiến**

- Thời điểm tiếp nhận CV và ghi nhận vào SmartHire.
- Nếu có bằng chứng: thời gian từ lúc nhận bên ngoài đến lúc ghi nhận hệ thống.
- Thời gian từ tiếp nhận đến bắt đầu xử lý.
- Thời gian từ tiếp nhận đến hoàn tất scan CV/giới thiệu vào position, hiển thị riêng theo mốc.
- Số hồ sơ chưa bắt đầu, đang xử lý, chờ bổ sung, chờ kết quả bên khác.
- Tuổi hồ sơ đang chờ tại ngày chốt; phân nhóm tuổi chờ nếu có ngưỡng được thống nhất.
- Số quá hạn theo SLA đã được phê duyệt, nếu có.
- Trung vị thời gian xử lý và số mẫu; trung bình là thông tin bổ sung đề xuất.

**Luồng chính**

1. Hiển thị các thời lượng đã xác định rõ điểm đầu/cuối và số mẫu hoàn tất.
2. Hiển thị tồn tại ngày chốt, kể cả tồn từ trước kỳ nếu cấu hình bao gồm.
3. Người dùng mở nhóm tồn theo recruiter/position/đơn vị đang chờ.
4. Danh sách thể hiện ngày nhận, bước đang chờ, tuổi chờ và người phụ trách nếu xác định được.

**Ngoại lệ và nhánh thay thế**

- Chỉ có ngày upload: ghi “Thời điểm ghi nhận hệ thống”, không khẳng định thời điểm nhận CV bên ngoài.
- Thiếu một mốc: loại khỏi phép tính thời lượng đó, nhưng công bố số thiếu; vẫn giữ trong nhóm hồ sơ tương ứng.
- Thời gian âm/mâu thuẫn: đánh dấu dữ liệu cần kiểm tra.
- Chờ interviewer/ứng viên/HR khác: không quy toàn bộ thời gian chờ thành chậm trễ của recruiter.
- Hồ sơ mở lại/chuyển người phụ trách: cần quy tắc tính từng khoảng xử lý.

**Đầu ra:** Bảng thời lượng, tồn và danh sách cần xử lý; không tự kết luận lỗi cá nhân từ tổng thời gian.

**Tiêu chí nghiệm thu**

- AC-05.1: Mỗi thời lượng có nhãn điểm đầu/cuối, đơn vị và số mẫu.
- AC-05.2: Hồ sơ chưa hoàn tất không được gán thời gian hoàn tất bằng 0.
- AC-05.3: Hồ sơ tồn đầu kỳ phân biệt với hồ sơ nhận mới trong kỳ.
- AC-05.4: “Quá hạn” chỉ xuất hiện khi có ngưỡng và cách tính được phê duyệt.

### UC-06 — So sánh và xem xu hướng

**Mục tiêu:** Xem khác biệt về khối lượng, tỷ lệ, chất lượng và tốc độ giữa kỳ, recruiter, position.  
**Tác nhân:** HR Manager; Recruiter trong phạm vi được phép, tùy quyết định tại mục 10.  
**Kích hoạt:** Người dùng chọn so sánh hoặc xu hướng.  
**Tiền điều kiện:** Các chỉ số so sánh có cùng định nghĩa, đơn vị, cách đọc kỳ và phạm vi phù hợp.

**Các cách xem**

- Kỳ hiện tại với kỳ trước.
- Cùng kỳ năm trước.
- Xu hướng theo quý hoặc năm; tháng là mức chi tiết đề xuất bổ sung.
- Giữa recruiter trong cùng phạm vi position/chapter.
- Giữa position, có phân rã recruiter.

**Luồng chính**

1. Chọn cách so sánh, đối tượng/kỳ và chỉ số.
2. Hiển thị số gốc, chênh lệch tuyệt đối, tỷ lệ thay đổi hoặc điểm phần trăm phù hợp.
3. Hiển thị bối cảnh: số hồ sơ, position/cấp bậc, thời gian phụ trách và mức đầy đủ kết quả.
4. Người dùng phân rã theo position/nguồn/mốc để tìm nơi tạo khác biệt.
5. Mở dữ liệu chi tiết; thay đổi phạm vi thì toàn bộ phần so sánh cập nhật tương ứng.

**Ngoại lệ và nhánh thay thế**

- Kỳ hiện tại chưa kết thúc: thể hiện “Kỳ chưa hoàn tất”; không so toàn kỳ trước như hai kỳ tương đương mà không ghi chú.
- Mẫu nhỏ hoặc thiếu kết quả: công bố số mẫu và giới hạn diễn giải; ngưỡng mẫu nhỏ cần chốt.
- Kỳ gốc bằng 0: không tính phần trăm tăng trưởng vô hạn; hiển thị số tuyệt đối/“Không áp dụng”.
- Pipeline, tiêu chí AI hoặc thời gian quan sát khác: ghi nhận không tương đồng hoặc tách riêng.
- Cùng một hồ sơ có nhiều đóng góp: tổng cá nhân và tổng tổ chức phải dùng đúng quy tắc đã phê duyệt.

**Đầu ra:** Bảng/biểu đồ xu hướng và phân rã chênh lệch. Không tự suy ra nguyên nhân hoặc xếp hạng.

**Tiêu chí nghiệm thu**

- AC-06.1: Tỷ lệ từ 20% lên 30% được thể hiện tăng 10 điểm phần trăm; nếu hiển thị tăng tương đối 50% phải ghi nhãn riêng.
- AC-06.2: Mỗi đối tượng có số lượng mẫu và bối cảnh position.
- AC-06.3: Nhóm CV tiếp nhận ở các kỳ được so với thời gian theo dõi tương đương, hoặc ghi rõ khác biệt độ trưởng thành.
- AC-06.4: Không công bố “cải thiện/giảm performance tổng thể” chỉ từ một chỉ số chưa có tiêu chí đánh giá.

### UC-07 — Export báo cáo

**Mục tiêu:** Tạo file dùng được cho trình bày và phân tích, nhất quán với số liệu đã xem.  
**Tác nhân:** HR Manager, Recruiter theo quyền.  
**Kích hoạt:** Người dùng chọn xuất sau khi xác nhận phạm vi/nội dung.  
**Tiền điều kiện:** Có phạm vi hợp lệ, định dạng được chọn và quyền xem/xuất dữ liệu tương ứng.

**Lựa chọn xuất**

- PDF hoặc Excel.
- Các phần: tổng quan, đầu vào, kết quả tuyển, chất lượng, thời gian, so sánh, chi tiết.
- Thông tin định nghĩa/phạm vi luôn có; danh sách chi tiết là lựa chọn.
- Trường nhạy cảm chỉ có khi được cho phép và có mục đích sử dụng được thống nhất.

**Luồng chính**

1. Người dùng kiểm tra phạm vi, số đối tượng và nội dung sẽ xuất.
2. Chọn định dạng và có/không kèm chi tiết.
3. Xác nhận xuất; hệ thống thể hiện đang tạo báo cáo.
4. File sẵn sàng để tải; thông báo kết quả rõ ràng.
5. File chứa thời điểm chốt và các định nghĩa cần để người nhận đọc độc lập.

**Ngoại lệ và nhánh thay thế**

- Không có dữ liệu: được xuất báo cáo rỗng với phạm vi và ghi chú rõ.
- Tạo file thất bại: giữ lựa chọn, thông báo và cho phép thử lại.
- Quyền thay đổi: kiểm tra lại trước khi cấp file; không xuất dữ liệu đã mất quyền.
- Dữ liệu thay đổi sau bản xem trước: giữ mốc đã xem hoặc yêu cầu làm mới và thông báo mốc mới; không thay đổi âm thầm.
- Danh sách nhiều trang: xuất toàn bộ phạm vi đã chọn, không chỉ trang đang mở.

**Đầu ra PDF:** tiêu đề, phạm vi, tóm tắt, các bảng/biểu đồ được chọn, định nghĩa và phụ lục chi tiết tùy chọn. Có phân trang, tiêu đề bảng rõ, tiếng Việt đọc được.

**Đầu ra Excel:** các phần/sheet tương ứng nội dung được chọn; số và ngày có thể dùng để lọc/tính tiếp; định nghĩa, đơn vị và phạm vi không bị mất.

**Tiêu chí nghiệm thu**

- AC-07.1: Cùng cấu hình và ngày chốt cho cùng số liệu giữa bản xem trước, PDF và Excel.
- AC-07.2: File chi tiết không bị giới hạn theo phân trang trên màn hình.
- AC-07.3: File đọc được độc lập, có phạm vi, ngày chốt, đơn vị và cách tính chính.
- AC-07.4: Nội dung bị hạn chế không xuất hiện trong tổng hợp, chi tiết, ghi chú hoặc file.
- AC-07.5: Trạng thái tạo thành công, thất bại và rỗng được phân biệt.

### UC-08 — Phân quyền báo cáo

**Mục tiêu:** Duy trì đúng phạm vi dữ liệu được phép ở tất cả bước sử dụng.  
**Tác nhân:** HR Manager, Recruiter.  
**Kích hoạt:** Mở báo cáo, đổi phạm vi, xem chi tiết, so sánh hoặc xuất file.  
**Tiền điều kiện:** Danh tính và quyền nghiệp vụ của người dùng được xác định.

**Ma trận yêu cầu**

| Hành động | HR Manager | Recruiter |
|---|---|---|
| Chọn chapter/position | Toàn bộ phạm vi SmartHire | Chỉ job được phân quyền; chapter không mở rộng quyền job |
| Xem số liệu tổng hợp | Toàn bộ phạm vi | Tổng hợp từ các job được phân quyền |
| Xem application/ứng viên | Trong phạm vi quản lý | Hồ sơ thuộc job được phân quyền, theo quyền dữ liệu |
| So sánh recruiter | Trong toàn bộ phạm vi | Phạm vi cá nhân/đồng nghiệp cần xác nhận |
| Xuất PDF/Excel | Nội dung được phép | Nội dung trong phạm vi job và trường dữ liệu được phép |
| Xem thông tin nhạy cảm | Theo quyền dữ liệu được phê duyệt | Theo quyền dữ liệu được phê duyệt |

**Luồng chính**

1. Xác định phạm vi khi người dùng mở tính năng.
2. Chỉ hiển thị đối tượng được chọn và dữ liệu phù hợp.
3. Khi đổi phạm vi, xem chi tiết/so sánh hoặc xuất, duy trì cùng giới hạn.
4. Nếu có trường bị hạn chế, thể hiện phù hợp mà không tiết lộ giá trị.

**Ngoại lệ và nhánh thay thế**

- Truy cập trực tiếp báo cáo/position ngoài quyền: từ chối, không cung cấp dữ liệu tổng hoặc chi tiết.
- Mất quyền trong phiên: thông báo và yêu cầu cập nhật phạm vi; không tự thay bằng báo cáo khác.
- Một ứng viên có application ở job được phép và job không được phép: chỉ cung cấp phần thuộc job được phép.
- File đã tải ra ngoài hệ thống: không hứa có thể thu hồi quyền trên bản sao đã tải.

**Đầu ra:** Phạm vi báo cáo hợp lệ hoặc thông báo không được phép.

**Tiêu chí nghiệm thu**

- AC-08.1: Recruiter không nhận được số liệu hoặc hồ sơ từ job ngoài quyền qua lựa chọn, tổng hợp, so sánh hay file.
- AC-08.2: Có quyền chapter không mặc định mở quyền mọi job trong chapter cho recruiter.
- AC-08.3: Giới hạn trường áp dụng cả trên màn hình và file xuất.
- AC-08.4: Vai trò HR Manager phải được nhận diện theo quy tắc phê duyệt, không mặc định đồng nhất với mọi tài khoản HR.

## 6. Danh mục chỉ số đề xuất

Các công thức dưới đây chỉ áp dụng khi đơn vị đếm, nhóm hồ sơ và quy tắc thời gian đã được chốt. Đây là định nghĩa đề xuất để phê duyệt, không khẳng định SmartHire đã tính được.

| ID | Chỉ số | Cách tính/định nghĩa đề xuất | Ghi chú |
|---|---|---|---|
| M01 | CV tiếp nhận | Số lượt/file tiếp nhận theo quy tắc được chốt | Không đồng nghĩa số người |
| M02 | Ứng viên duy nhất | Số người riêng biệt sau xử lý nhận diện/gộp trùng | Một người ở nhiều position chỉ tính một lần ở cấp người |
| M03 | Application giới thiệu | Số application được đưa vào position trong phạm vi | Một người có thể có nhiều application |
| M04 | Hồ sơ hợp lệ | Số hồ sơ đạt điều kiện hợp lệ đã phê duyệt | Ghi rõ đơn vị CV hay application |
| M05 | Hồ sơ trùng | Số theo từng loại trùng đã thống nhất | Các nhóm có thể chồng lấn |
| M06 | Referral | Số/tỷ trọng hồ sơ từ nguồn referral | Là phân loại nguồn, không phải trạng thái |
| M07 | Qua scan CV | Số application có kết quả đạt mốc scan CV | Cần định nghĩa mốc duyệt |
| M08 | Qua phỏng vấn | Số application đạt vòng/nhóm vòng đã chọn | Không suy từ việc hiện ở vòng sau nếu thiếu bằng chứng |
| M09 | Nhận offer | Số application có offer đã được gửi/phát hành | Khác số đang ở stage Offer |
| M10 | Chấp nhận/từ chối/chờ offer | Số application theo kết quả offer và ngày ghi nhận | Hết hạn/rút lại cần quy tắc riêng |
| M11 | Tỷ lệ đạt AI | Hồ sơ có điểm AI của CV đạt ngưỡng / hồ sơ có CV được AI chấm thành công trong cùng nhóm | Kèm độ bao phủ đã chấm; ngưỡng chưa chốt |
| M12 | Tỷ lệ đạt vòng | Application đạt / application có kết luận đạt hoặc không đạt tại vòng đó | Hiển thị rút lui/chờ riêng; quy tắc mẫu số cần phê duyệt |
| M13 | Tỷ lệ chấp nhận offer | Application chấp nhận / application có offer hợp lệ đã gửi trong cùng nhóm | Phân rã từ chối/chờ/trạng thái khác; ghi ngày chốt |
| M14 | Thời gian xử lý | Khoảng từ mốc bắt đầu đến mốc kết thúc cụ thể | Đề xuất trung vị, kèm số mẫu và dữ liệu thiếu |
| M15 | Hồ sơ chờ | Số hồ sơ chưa hoàn tất bước xác định tại ngày chốt | Tách tồn đầu kỳ và tiếp nhận trong kỳ |
| M16 | Tuổi chờ | Ngày chốt trừ mốc bắt đầu chờ của hồ sơ | Chưa có SLA thì không gọi quá hạn |
| M17 | Thay đổi số lượng | Kỳ hiện tại trừ kỳ so sánh | Có thêm % thay đổi khi kỳ gốc khác 0 |
| M18 | Thay đổi tỷ lệ | Tỷ lệ hiện tại trừ tỷ lệ kỳ so sánh | Đơn vị điểm phần trăm |

Các tổng mốc không nhất thiết giảm dần trong chế độ hoạt động trong kỳ, vì có thể thuộc các nhóm ứng viên khác nhau. Chỉ trình bày funnel chuyển đổi khi cùng nhóm và các mốc đủ tương thích.

## 7. Cấu trúc nội dung báo cáo

### 7.1. Phần đầu — luôn có

- Tên báo cáo và mục đích.
- Recruiter, chapter, position được chọn.
- Kỳ báo cáo, cách đọc kỳ, ngày chốt, múi giờ.
- Người xuất, thời điểm xuất.
- Cách ghi nhận đóng góp và các lưu ý dữ liệu quan trọng.

### 7.2. Tổng hợp theo recruiter

- Quy mô đầu vào: CV, người, application.
- Tình trạng hợp lệ/trùng và phân bố nguồn.
- Kết quả từng mốc tuyển, kết quả offer.
- Chất lượng AI và chuyên môn ở hai nhóm riêng.
- Thời gian xử lý và tồn.
- Đối tượng/kỳ so sánh nếu được chọn.
- Quy mô mẫu, nhóm thiếu dữ liệu và các giới hạn so sánh.

### 7.3. Phân tích chi tiết theo nội dung đã chọn

- Theo position, nguồn, mốc tuyển.
- Phân bố lý do không đạt/từ chối offer; giữ nguyên khác biệt về bản chất.
- Xu hướng quý/năm và chênh lệch.
- Danh sách hồ sơ chờ và bối cảnh người/bên đang được chờ.

### 7.4. Danh sách căn cứ

- Candidate/application ID và tên ứng viên.
- Position/chapter; nguồn và recruiter được ghi nhận cho hoạt động/kết quả tương ứng.
- Mốc tiếp nhận và mốc đạt kết quả liên quan.
- Stage/sub-stage hiện tại, kết quả, lý do nếu được phép.
- AI matching, kết quả đánh giá và trạng thái thiếu dữ liệu nếu liên quan tới chỉ số.
- Thời lượng/tuổi chờ cho phần hiệu quả xử lý.

Không xuất mặc định thông tin liên hệ, lương, toàn bộ CV hoặc ghi chú nhạy cảm khi chưa có mục đích và quyền cụ thể.

### 7.5. Chú giải

Định nghĩa chỉ số, công thức/mẫu số, quy tắc loại trừ, ghi nhận recruiter, xử lý trùng và các quyết định làm ảnh hưởng cách diễn giải.

## 8. Luồng nghiệp vụ tổng thể đề xuất

1. Mở tạo báo cáo từ Position Management.
2. Xác định phạm vi và cách đọc kỳ — UC-01, UC-08.
3. Chọn nội dung và cách so sánh — UC-02 đến UC-06.
4. Xem trước, đọc định nghĩa và đối chiếu số liệu.
5. Điều chỉnh phạm vi/nội dung nếu cần.
6. Chọn PDF/Excel và phạm vi chi tiết — UC-07.
7. Kiểm tra lại quyền, tạo và tải báo cáo — UC-08.

Luồng này là đề xuất trải nghiệm nghiệp vụ, không quy định số màn hình hoặc kiểu hộp thoại. Danh sách/số liệu chi tiết là phần hỗ trợ xuyên suốt, không bổ sung thành use case thứ chín.

## 9. Khoảng cách với SmartHire hiện tại

Đánh giá từ mã nguồn đã xem; chưa xác nhận trên dữ liệu vận hành hoặc bản triển khai.

| Use case | Nền tảng đã thấy | Phần chưa được xác nhận đáp ứng |
|---|---|---|
| UC-01 | Position, chapter, thành viên/quyền và ngày nghiệp vụ | Phạm vi report nhiều position/recruiter, kỳ và nhóm CV |
| UC-02 | Lượt upload, nguồn, người upload, nhãn recruiter, phân loại kết quả | Thống kê toàn kỳ, hợp lệ nghiệp vụ, ghi công recruiter và đếm không trùng |
| UC-03 | Stage/sub-stage, lịch sử, offer accepted, Hire và ngày bắt đầu dự kiến | Tổng hợp mốc theo recruiter/kỳ; bằng chứng offer gửi/từ chối và nhận việc thực tế |
| UC-04 | AI matching, ghi chú, phiếu đánh giá và kết quả vòng | Thang chuyên môn thống nhất và tỷ lệ có thể so sánh |
| UC-05 | Thời gian ghi nhận, ngày trong stage, SLA và lịch | Mốc nhận bên ngoài, thời gian xử lý theo trách nhiệm và dữ liệu lịch sử đầy đủ |
| UC-06 | Dữ liệu position và lịch sử nền | Báo cáo xu hướng và đối chiếu tương đồng giữa recruiter/position |
| UC-07 | Có phần tạo PDF cho một position | Nút export trong luồng đã xem còn bị ẩn; chưa có cấu hình performance và Excel |
| UC-08 | Quyền job/candidate/lương | Vai trò HR Manager và quyền xem performance đồng nghiệp cần xác nhận |

Căn cứ nội bộ: `lib/position/get-position-report.ts`, `lib/position/render-position-report-pdf.ts`, `lib/position/cv-upload-history.ts`, `lib/db/upload-history.ts`, `lib/db/campaign-applied.ts`, `lib/db/candidate-stage-history.ts`, `lib/position/list-position-candidates.ts`, `lib/authz/can.ts` và các luồng offer/evaluation liên quan. Đây là dẫn chiếu hiện trạng, không phải chỉ dẫn implementation.

## 10. Quyết định nghiệp vụ còn mở

| ID | Câu hỏi cần chốt | Bên cần xác nhận | Ảnh hưởng |
|---|---|---|---|
| Q01 | Ai được coi là HR Manager? Recruiter có được xem performance đồng nghiệp trên cùng job không? | Chủ sản phẩm, HR Manager | UC-08 và so sánh |
| Q02 | Ghi công theo người tìm CV, upload, giới thiệu hay phụ trách? Có chia công không? Khi bàn giao xử lý thế nào? | HR Manager | Toàn bộ chỉ số theo recruiter |
| Q03 | Đếm tiếp nhận theo file/lượt/phiên bản ra sao? Định danh/gộp trùng và retry thế nào? | HR, nghiệp vụ vận hành | UC-02 |
| Q04 | Hồ sơ hợp lệ cần đạt điều kiện nào, ai xác nhận? Referral được ghi nhận theo quy tắc nào? | HR Manager | UC-02, UC-04 |
| Q05 | Ngày đầu vào theo CV nhận hay application được giới thiệu? Ngày chốt và kỳ theo lịch nào? | HR Manager | UC-01 đến UC-06 |
| Q06 | Qua scan, qua phỏng vấn, offer gửi/từ chối, nhận việc có bằng chứng nào? Lặp vòng tính ra sao? | HR Manager, Chapter Head | UC-03 |
| Q07 | Từ chối offer, hết hạn, rút lại, sửa offer và chưa có lý do được phân loại thế nào? | HR Manager | UC-03, UC-04 |
| Q08 | Ngưỡng AI, phiên bản JD/kết quả AI, thang chuyên môn và cách tổng hợp reviewer là gì? | HR Manager, Chapter Head | UC-04 |
| Q09 | Mẫu số từng tỷ lệ gồm rút lui, chờ hay chỉ có kết luận? | HR Manager | UC-04, UC-06 |
| Q10 | “Thời gian tiếp nhận/xử lý” đo từ đâu đến đâu? Giờ/ngày làm việc hay lịch? Có loại trừ chờ bên khác? | HR Manager, Recruiter | UC-05 |
| Q11 | SLA, ngưỡng tuổi chờ, mẫu nhỏ và mức thời gian quan sát tương đương là gì? | HR Manager | UC-05, UC-06 |
| Q12 | Pipeline khác nhau được đối chiếu về mốc chung thế nào? | HR Manager, Chapter Head | UC-03, UC-06 |
| Q13 | File được xuất những trường nào, ai là người nhận, dữ liệu nào cần hạn chế? | HR Manager, chủ sản phẩm | UC-07, UC-08 |
| Q14 | Dữ liệu cũ/thiếu recruiter, hồ sơ xóa/gộp/khôi phục và thay đổi kết quả được xử lý thế nào? | HR Manager, chủ sản phẩm | Tính nhất quán toàn báo cáo |

Các câu hỏi này là việc cần quyết định, không được coi là đã phê duyệt chỉ vì có phương án đề xuất trong tài liệu.

## 11. Điều kiện xác nhận và nghiệm thu nghiệp vụ

### 11.1. Trước khi phê duyệt yêu cầu chi tiết

- HR Manager duyệt định nghĩa, công thức, ghi nhận đóng góp và phạm vi quyền.
- Review một mẫu PDF và một mẫu bảng Excel có dữ liệu minh họa theo đủ 8 use case.
- Kiểm tra dữ liệu thực tế đại diện để xác nhận các mốc và trường cần thiết có được ghi nhận.
- Mỗi khoảng trống dữ liệu có quyết định rõ: bổ sung nghiệp vụ ghi nhận, loại chỉ số hoặc công bố giới hạn; không tự điền bằng giả định.

### 11.2. Bộ tình huống đối chiếu tối thiểu

| Tình huống | Điều cần kiểm tra |
|---|---|
| Một ứng viên có nhiều CV | File và người không bị đánh đồng |
| Một ứng viên có nhiều application | Tổng người khác tổng application, quyền theo job được giữ |
| CV referral bị trùng | Vừa có nguồn referral vừa có kết quả trùng, không tăng tổng sai |
| A tìm CV, B upload, C phụ trách | Ghi công đúng quy tắc được phê duyệt |
| CV nhận quý trước, offer quý này | Phân biệt hoạt động trong kỳ và kết quả nhóm đầu vào |
| Lặp vòng phỏng vấn/mở lại hồ sơ | Không đếm kết quả sai hoặc tăng gấp đôi ngoài quy tắc |
| AI chưa chấm/lỗi, phỏng vấn chưa kết luận | Không tính thành không đạt |
| Từ chối offer nhưng thiếu lý do | Giữ số từ chối và nhóm thiếu lý do |
| Có ngày bắt đầu dự kiến, chưa xác nhận nhận việc | Không kết luận đã nhận việc |
| Không có dữ liệu hoặc mẫu số bằng 0 | Rỗng và không áp dụng được ghi rõ |
| Quyền job bị thu hồi hoặc candidate ở nhiều job | Không lộ dữ liệu ngoài quyền |
| PDF và Excel cùng ngày chốt | Tổng và chi tiết đối chiếu khớp |
| Kỳ chưa hoàn tất, nhiều pipeline hoặc đổi tiêu chí | So sánh có bối cảnh và giới hạn đúng |

### 11.3. Điều kiện đạt mục tiêu tính năng

HR Manager chọn được phạm vi, trả lời được recruiter tạo ra bao nhiêu đầu vào, đạt những mốc nào, chất lượng và thời gian xử lý ra sao; giải thích được các tỷ lệ từ hồ sơ căn cứ; đồng thời tải được báo cáo đúng quyền và đúng phạm vi. Mọi kết luận cải thiện/giảm hoặc khác biệt phải đi kèm bối cảnh đủ để người đọc đánh giá.

Việc toàn bộ tiêu chí được kiểm chứng trên mẫu dữ liệu đã thống nhất là điều kiện nghiệm thu; tài liệu này chưa khẳng định các điều kiện đó đã đạt.
