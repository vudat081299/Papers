/* pages/js/relativity-glossary.js — thuật ngữ riêng của page Relativity. Khuôn: common/ui/README.md, mục Glossary. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'reference-frame': {"en": "Reference frame", "vi": "Hệ quy chiếu", "short": "Chỗ ta chọn để đứng đo: gốc toạ độ, thước và đồng hồ đi cùng với nó.", "more": "Mỗi người quan sát có một hệ riêng. Vận tốc, độ dài, thời gian của một vật phụ thuộc hệ đang dùng."},
  'inertial-frame': {"en": "Inertial frame", "vi": "Hệ quy chiếu quán tính", "short": "Hệ mà trong đó vật không chịu lực nào sẽ đi thẳng đều.", "more": "Hệ đang tăng tốc, hãm lại hay quay thì không phải hệ quán tính."},
  'lorentz-factor': {"en": "Lorentz factor", "vi": "Hệ số Lorentz", "short": "Con số γ = 1/√(1 − v²/c²): thời gian giãn ra và chiều dài co lại bao nhiêu lần.", "more": "γ = 1 khi đứng yên, khoảng 2 ở 0.87 c, khoảng 7 ở 0.99 c, tăng vô hạn khi tới gần c."},
  'lorentz-transformation': {"en": "Lorentz transformation", "vi": "Phép biến đổi Lorentz", "short": "Công thức đổi vị trí và thời gian từ hệ này sang hệ khác mà tốc độ ánh sáng vẫn như cũ.", "more": "Ở tốc độ nhỏ, nó gần như trùng với phép biến đổi Galilei."},
  'time-dilation': {"en": "Time dilation", "vi": "Sự giãn thời gian", "short": "Đồng hồ đang chuyển động, hoặc ở gần vật nặng, chạy chậm hơn đồng hồ của người đo.", "more": "Người đi cùng đồng hồ không thấy gì lạ."},
  'proper-time': {"en": "Proper time", "vi": "Thời gian riêng", "short": "Thời gian mà chính chiếc đồng hồ đi cùng vật đếm được."},
  'length-contraction': {"en": "Length contraction", "vi": "Sự co độ dài", "short": "Vật chuyển động được đo thấy ngắn lại theo chiều bay, γ lần."},
  'muon': {"en": "Muon", "vi": "Hạt muon", "short": "Hạt giống electron nhưng nặng gấp khoảng 207 lần, sống trung bình 2.2 phần triệu giây.", "more": "Sinh ra khi tia vũ trụ đập vào tầng khí quyển cao."},
  'rest-energy': {"en": "Rest energy", "vi": "Năng lượng nghỉ", "short": "Năng lượng một vật có sẵn khi đứng yên, bằng mc²."},
  'spacetime': {"en": "Spacetime", "vi": "Không-thời gian", "short": "Ba chiều không gian và một chiều thời gian, xem như một thể.", "more": "Mỗi điểm trong đó là một biến cố: xảy ra ở đâu và lúc nào."},
  'doppler-effect': {"en": "Doppler effect", "vi": "Hiệu ứng Doppler", "short": "Tần số sóng nhận được đổi đi khi nguồn và người nhận chuyển động so với nhau."},
  'mach-number': {"en": "Mach number", "vi": "Số Mach", "short": "Tốc độ của vật chia cho tốc độ âm thanh ở chỗ đó. Mach 1 là bằng tốc độ âm thanh."},
  'redshift': {"en": "Redshift", "vi": "Dịch chuyển đỏ", "short": "Bước sóng ánh sáng nhận được dài hơn lúc phát ra.", "more": "Do nguồn ra xa, do vũ trụ giãn nở, hoặc do ánh sáng leo ra khỏi chỗ hấp dẫn mạnh. z là phần dài thêm so với lúc phát."},
  'spectral-line': {"en": "Spectral line", "vi": "Vạch quang phổ", "short": "Vạch tối hoặc sáng ở một bước sóng xác định, do một loại nguyên tử hấp thụ hoặc phát ra."},
  'geodesic': {"en": "Geodesic", "vi": "Đường trắc địa", "short": "Đường thẳng nhất có thể trong một không gian cong. Trên quả địa cầu, đó là đường tròn lớn.", "more": "Vật rơi tự do đi theo đường trắc địa của không-thời gian."},
  'metric': {"en": "Metric", "vi": "Metric của không-thời gian", "short": "Quy tắc tính khoảng cách và thời gian giữa hai điểm gần nhau.", "more": "Biết metric là biết không-thời gian cong thế nào."},
  'equivalence-principle': {"en": "Equivalence principle", "vi": "Nguyên lý tương đương", "short": "Trong một phòng nhỏ rơi tự do, mọi thứ xảy ra như không có hấp dẫn."},
  'schwarzschild-radius': {"en": "Schwarzschild radius", "vi": "Bán kính Schwarzschild", "short": "Nén một khối lượng vào trong bán kính này thì nó thành lỗ đen: 2GM/c²."},
  'black-hole': {"en": "Black hole", "vi": "Lỗ đen", "short": "Vùng mà hấp dẫn mạnh tới mức ánh sáng cũng không ra được."},
  'event-horizon': {"en": "Event horizon", "vi": "Chân trời sự kiện", "short": "Bờ của lỗ đen: đã qua thì không quay lại được, tín hiệu cũng không gửi ra được."}
});
