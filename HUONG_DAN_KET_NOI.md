# HƯỚNG DẪN KHẮC PHỤC KẾT NỐI ESP32 - WEB - BACKEND

## 🔧 CÁC VẤN ĐỀ ĐÃ KHẮC PHỤC

### 1. **Web Interface không có chế độ AUTO/MANUAL**
- ✅ Đã tạo component `ModeControl.jsx` để điều khiển AUTO/MANUAL
- ✅ Tích hợp vào Dashboard với UI hiện đại
- ✅ Kết nối với API backend `/api/control/mode`

### 2. **Web không kết nối được với Backend API**
- ✅ Tạo file `.env` với cấu hình `VITE_API_BASE=http://localhost:8080`
- ✅ Sử dụng biến môi trường trong các component

### 3. **Dashboard hiển thị dữ liệu mock thay vì dữ liệu từ ESP32**
- ✅ Loại bỏ mock data
- ✅ Fetch dữ liệu thật từ `/api/control/status/latest`
- ✅ Map đúng các field từ ESP32:
  - `temperature` → nhiệt độ
  - `floatHigh` → float switch cao (tank full)
  - `floatLow` → float switch thấp (minimum level)
  - `motorRunning` → trạng thái bơm
  - `mode` → chế độ AUTO/MANUAL

### 4. **Backend thiếu WebSocket support**
- ✅ Thêm dependency `spring-boot-starter-websocket` vào `pom.xml`
- ✅ Tạo `WebSocketConfig.java` với endpoint `/ws`
- ✅ Cập nhật `TelemetryService.java` để broadcast dữ liệu qua WebSocket

---

## 📋 CÁC BƯỚC CẦN LÀM TIẾP

### BƯỚC 1: Build lại Backend với Maven

```powershell
cd d:\DaiHoc\nam4\TH_IOT\iot-final-aquarium\backend_iot_aquarium
.\mvnw clean install
```

### BƯỚC 2: Khởi động Backend
```powershell
.\mvnw spring-boot:run
```

Kiểm tra backend đang chạy tại: http://localhost:8080

### BƯỚC 3: Khởi động MQTT Broker (Mosquitto)
```powershell
cd d:\DaiHoc\nam4\TH_IOT\iot-final-aquarium\backend_iot_aquarium
docker-compose up -d
```

Hoặc nếu đã có Mosquitto chạy ở `localhost:1883`, bỏ qua bước này.

### BƯỚC 4: Upload code lên ESP32-S3
```powershell
cd d:\DaiHoc\nam4\TH_IOT\iot-final-aquarium\esp32
pio run --target upload
```

### BƯỚC 5: Khởi động Web Interface
```powershell
cd d:\DaiHoc\nam4\TH_IOT\iot-final-aquarium\web-iot
npm install  # Chỉ cần chạy 1 lần đầu tiên
npm run dev
```

Web sẽ chạy tại: http://localhost:5173

---

## 🔍 KIỂM TRA KẾT NỐI

### 1. Kiểm tra ESP32 kết nối WiFi
Mở Serial Monitor (PlatformIO) và xem:
```
WiFi connected!
IP address: 192.168.x.x
MQTT msg on aquarium/pump/mode: AUTO
```

### 2. Kiểm tra Backend nhận dữ liệu từ ESP32
Xem console của Spring Boot, sẽ thấy:
```
MQTT msg on esp32/telemetry: {"temperature":25.5,"floatHigh":false,"floatLow":true,...}
```

### 3. Kiểm tra Web kết nối Backend
Mở Developer Console (F12) trong browser, sẽ thấy:
```
Connecting to WebSocket: ws://localhost:8080/ws
STOMP: Connected
WebSocket message: {topic: "esp32/telemetry", data: {...}}
```

---

## 🎛️ CÁCH SỬ DỤNG

### Chế độ AUTO (Tự động)
1. Click nút **"🤖 AUTO Mode"** trên web
2. Hệ thống sẽ tự động điều khiển bơm:
   - Nếu `floatLow = false` (mực nước thấp) → Bật bơm (FORWARD)
   - Nếu `floatHigh = true` (mực nước cao) → Chạy ngược 2 giây (BACKWARD)

### Chế độ MANUAL (Thủ công)
1. Click nút **"✋ MANUAL Mode"**
2. Sử dụng các nút điều khiển:
   - **Start Pump** → Bật bơm (FORWARD)
   - **Stop Pump** → Tắt bơm (STOP)
   - **Refill** → Chạy với duty cycle 600

---

## 🐛 XỬ LÝ LỖI

### Lỗi: "WebSocket disconnected"
- Kiểm tra Backend có đang chạy không
- Kiểm tra URL trong `.env` đúng `http://localhost:8080`
- Restart backend

### Lỗi: "Failed to set mode"
- Kiểm tra ESP32 đã kết nối MQTT chưa
- Kiểm tra MQTT broker (Mosquitto) đang chạy
- Xem log ESP32 Serial Monitor

### Lỗi: Không nhận được dữ liệu nhiệt độ
- Kiểm tra cảm biến DS18B20 đã cắm đúng chân GPIO 4
- Xem Serial Monitor có log "Temperature sensor disconnected"
- Nếu không có cảm biến, nhiệt độ sẽ hiện `NaN` (bình thường)

### Lỗi: Float switch không hoạt động
- Kiểm tra chân GPIO 15 (HIGH) và GPIO 16 (LOW)
- Xem Serial Monitor log: `Float HIGH: TRIGGERED/open, Float LOW: TRIGGERED/open`
- Pullup mode: LOW = có nước, HIGH = không có nước

---

## 📊 CẤU TRÚC DỮ LIỆU

### ESP32 gửi lên MQTT (topic: `esp32/telemetry`):
```json
{
  "temperature": 25.5,
  "floatHigh": false,
  "floatLow": true,
  "motorRunning": true,
  "duty": 512,
  "mode": "AUTO",
  "uptime_ms": 123456,
  "source": "esp32"
}
```

### Backend lưu vào MySQL và broadcast qua WebSocket

### Web nhận qua WebSocket và hiển thị real-time

---

## ✅ CHECKLIST

- [ ] Backend đang chạy (port 8080)
- [ ] MQTT Broker đang chạy (port 1883)
- [ ] ESP32 kết nối WiFi thành công
- [ ] ESP32 kết nối MQTT thành công
- [ ] Web interface đang chạy (port 5173)
- [ ] Web kết nối WebSocket thành công
- [ ] Có thể chuyển đổi AUTO/MANUAL mode
- [ ] Thấy dữ liệu nhiệt độ real-time
- [ ] Thấy trạng thái float switches
- [ ] Có thể điều khiển bơm (ở chế độ MANUAL)

---

## 📝 GHI CHÚ

- **Backend API base URL**: `http://localhost:8080`
- **Web URL**: `http://localhost:5173`
- **WebSocket endpoint**: `ws://localhost:8080/ws`
- **MQTT topics**:
  - `esp32/telemetry` - ESP32 gửi dữ liệu
  - `aquarium/pump/mode` - Điều khiển chế độ AUTO/MANUAL
  - `aquarium/pump/cmd` - Điều khiển bơm (FORWARD/BACKWARD/STOP/DUTY)
  - `aquarium/pump/status` - ESP32 gửi status

## 🔧 CẤU HÌNH QUAN TRỌNG

### ESP32 (`main.cpp` line 18-19):
```cpp
const char* ssid = "HO TUONG VSIP";
const char* password = "111222333";
```

### Backend (`application.properties`):
```
mqtt.broker=tcp://localhost:1883
mqtt.topic=esp32/telemetry
```

### Web (`.env`):
```
VITE_API_BASE=http://localhost:8080
```

---

Nếu vẫn có vấn đề, kiểm tra log của từng component (ESP32 Serial, Backend Console, Browser Console).
