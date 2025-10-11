#include <Arduino.h>
#include <WiFi.h>
#include <stdio.h>
// MQTT
#include <WiFiClient.h>
#include <PubSubClient.h>
// DS18B20
#include <OneWire.h>
#include <DallasTemperature.h>

// ==== CẤU HÌNH =====
// Float switches: one for HIGH (tank full) and one for LOW (tank minimum)
#define FLOAT_SWITCH_HIGH_PIN 15  // Chân GPIO cho float switch cao (tank full)
#define FLOAT_SWITCH_LOW_PIN 16   // Chân GPIO cho float switch thấp (tank low)

// DS18B20 data pin
#define ONE_WIRE_BUS 4

const char* ssid = "HO TUONG VSIP";
const char* password = "111222333";

// Biến lưu dữ liệu hiện tại
// (Temperature sensor removed)
bool waterLevelOK = true;  
// New float switch states
bool floatHighTriggered = false; // true when HIGH float sees water (tank full)
bool floatLowTriggered = false;  // true when LOW float sees water (>= minimum)

// Motor / PWM pins and config
#define PWM_GPIO 5 // PWM output pin (controls speed via LEDC)
#define RPWM_GPIO 6 // Direction control - forward
#define LPWM_GPIO 7 // Direction control - backward
#define LEDC_FREQ 1000 // 1 kHz
#define LEDC_RES LEDC_TIMER_10_BIT // 10-bit resolution
#define LEDC_CHANNEL_0 0 // LEDC channel 0

static bool motorRunning = false;
static unsigned long motorStartMillis = 0;
const unsigned long MOTOR_MAX_RUN_MS = 20UL * 1000UL; // 60 seconds safety timeout
static unsigned long reverseEndMillis = 0; // if >0, indicates motor is running backward until this time

// Motor direction tracking
enum MotorDirection { MOTOR_STOPPED, MOTOR_FORWARD, MOTOR_BACKWARD };
static MotorDirection currentDirection = MOTOR_STOPPED;

// Mode is controlled via MQTT only (AUTO / MANUAL)
bool autoMode = true; // true = automatic, false = manual

// MQTT config - try to pick up from central header if available
#ifdef ESP32_CONFIG_H
#include "esp32_config.h"
#endif

// fallback values
#ifndef MQTT_SERVER_IP
const char* mqtt_server = "192.168.2.12";
#else
const char* mqtt_server = MQTT_SERVER_IP;
#endif

#ifndef MQTT_SERVER_PORT
const uint16_t mqtt_port = 1883;
#else
const uint16_t mqtt_port = MQTT_SERVER_PORT;
#endif
WiFiClient espClient;
PubSubClient mqttClient(espClient);
const char* topic_cmd =
#ifdef MQTT_TOPIC_CMD
  MQTT_TOPIC_CMD
#else
  "aquarium/pump/cmd"
#endif
  ;
const char* topic_mode =
#ifdef MQTT_TOPIC_MODE
  MQTT_TOPIC_MODE
#else
  "aquarium/pump/mode"
#endif
  ;
const char* topic_status =
#ifdef MQTT_TOPIC_STATUS
  MQTT_TOPIC_STATUS
#else
  "aquarium/pump/status"
#endif
  ;
int currentDuty = 512;
unsigned long lastStatusPublish = 0;
const unsigned long STATUS_PUBLISH_INTERVAL = 5000;

// telemetry topic expected by backend
const char* topic_telemetry =
#ifdef MQTT_TOPIC_TELEMETRY
  MQTT_TOPIC_TELEMETRY
#else
  "esp32/telemetry"
#endif
  ;

// DS18B20/temperature
OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature sensors(&oneWire);
float currentTemperature = NAN;
bool tempSensorConnected = false;
const unsigned long TEMP_READ_INTERVAL = 2000;

// Forward declarations
void motor_forward(uint32_t duty);
void motor_backward(uint32_t duty);
void motor_stop();
void pwm_init();

// Helper to publish a simple JSON status
void publishStatus() {
  const char* dirStr = (currentDirection == MOTOR_FORWARD) ? "FORWARD" : 
                       (currentDirection == MOTOR_BACKWARD) ? "BACKWARD" : "STOPPED";
  
  char buf[512];
  int len = snprintf(buf, sizeof(buf), "{\"mode\":\"%s\",\"motorRunning\":%s,\"direction\":\"%s\",\"duty\":%d,\"floatHigh\":%s,\"floatLow\":%s,\"uptime_ms\":%lu}",
    autoMode ? "AUTO" : "MANUAL",
    motorRunning ? "true" : "false",
    dirStr,
    currentDuty,
    floatHighTriggered ? "true" : "false",
    floatLowTriggered ? "true" : "false",
    millis());
  mqttClient.publish(topic_status, buf, len);

  // also publish telemetry JSON for backend ingestion
  char tbuf[512];
  int tlen;
  if (isnan(currentTemperature)) {
    tlen = snprintf(tbuf, sizeof(tbuf), "{\"floatHigh\":%s,\"floatLow\":%s,\"motorRunning\":%s,\"direction\":\"%s\",\"duty\":%d,\"mode\":\"%s\",\"uptime_ms\":%lu,\"source\":\"esp32\"}",
      floatHighTriggered ? "true" : "false",
      floatLowTriggered ? "true" : "false",
      motorRunning ? "true" : "false",
      dirStr,
      currentDuty,
      autoMode ? "AUTO" : "MANUAL",
      millis());
  } else {
    tlen = snprintf(tbuf, sizeof(tbuf), "{\"temperature\":%.2f,\"floatHigh\":%s,\"floatLow\":%s,\"motorRunning\":%s,\"direction\":\"%s\",\"duty\":%d,\"mode\":\"%s\",\"uptime_ms\":%lu,\"source\":\"esp32\"}",
      currentTemperature,
      floatHighTriggered ? "true" : "false",
      floatLowTriggered ? "true" : "false",
      motorRunning ? "true" : "false",
      dirStr,
      currentDuty,
      autoMode ? "AUTO" : "MANUAL",
      millis());
  }
  mqttClient.publish(topic_telemetry, tbuf, tlen);
  
  Serial.printf("[TELEMETRY] mode=%s, motor=%s, dir=%s, temp=%.1f\n", 
    autoMode ? "AUTO" : "MANUAL", 
    motorRunning ? "ON" : "OFF",
    dirStr,
    currentTemperature);
}

// MQTT callback
void mqttCallback(char* topic, byte* payload, unsigned int length) {
  String msg;
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];
  String t = String(topic);

  if (t == String(topic_mode)) {
    if (msg.equalsIgnoreCase("AUTO")) {
      if (!autoMode) {  // Chỉ hiển thị khi trạng thái thay đổi
        Serial.printf("MQTT msg on %s: %s\n", topic, msg.c_str());
        autoMode = true;
        // Removed publish to avoid loop: mqttClient.publish(topic_mode, "AUTO");
      }
    } else if (msg.equalsIgnoreCase("MANUAL")) {
      if (autoMode) {  // Chỉ hiển thị khi trạng thái thay đổi
        Serial.printf("MQTT msg on %s: %s\n", topic, msg.c_str());
        autoMode = false;
        // Removed publish to avoid loop: mqttClient.publish(topic_mode, "MANUAL");
      }
    }
  } else if (t == String(topic_cmd)) {
    // Manual commands: FORWARD, BACKWARD, STOP, DUTY:<0-1023>
    Serial.printf("[MQTT CMD] %s\n", msg.c_str());
    
    if (msg.equalsIgnoreCase("FORWARD")) {
      motor_forward(currentDuty);
      // Removed publish to avoid loop: mqttClient.publish(topic_cmd, "FORWARD");
    } else if (msg.equalsIgnoreCase("BACKWARD")) {
      motor_backward(currentDuty);
      // Removed publish to avoid loop: mqttClient.publish(topic_cmd, "BACKWARD");
    } else if (msg.equalsIgnoreCase("STOP")) {
      motor_stop();
      // Removed publish to avoid loop: mqttClient.publish(topic_cmd, "STOP");
    } else if (msg.startsWith("DUTY:")) {
      int d = msg.substring(5).toInt();
      d = constrain(d, 0, 1023);
      currentDuty = d;
      Serial.printf("[DUTY] Set to %d\n", currentDuty);
      // Removed publish to avoid loop
      // if motor running keep direction but update duty
      if (motorRunning) {
        ledcWrite(LEDC_CHANNEL_0, currentDuty);
        publishStatus();
      }
    }
  }
}

void mqttReconnect() {
  while (!mqttClient.connected()) {
    Serial.print("Attempting MQTT connection...");
    String clientId = "esp32-aquarium-" + String((uint32_t)ESP.getEfuseMac());
    if (mqttClient.connect(clientId.c_str())) {
      Serial.println("connected");
      mqttClient.subscribe(topic_cmd);
      mqttClient.subscribe(topic_mode);
      // publish initial mode
      mqttClient.publish(topic_mode, autoMode ? "AUTO" : "MANUAL");
    } else {
      Serial.print("failed, rc=");
      Serial.print(mqttClient.state());
      Serial.println(" try again in 2 seconds");
      delay(2000);
    }
  }
}

void setupWiFi() {
  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.println("WiFi connected!");
    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println();
    Serial.println("WiFi connection failed!");
  }
}

// Read DS18B20 temperature
void readTemperature() {
  sensors.requestTemperatures();
  uint8_t count = sensors.getDeviceCount();
  if (count > 0) {
    float tc = sensors.getTempCByIndex(0);
    if (tc != DEVICE_DISCONNECTED_C) {
      currentTemperature = tc;
      tempSensorConnected = true;
      Serial.printf("Temperature: %.2f C\n", tc);
    } else {
      tempSensorConnected = false;
      currentTemperature = NAN;
      Serial.println("Temperature sensor disconnected");
    }
  } else {
    tempSensorConnected = false;
    currentTemperature = NAN;
  }
}

// ---------------- Motor / PWM helpers ----------------
void pwm_init() {
  // channel, freq, resolution
  ledcSetup(LEDC_CHANNEL_0, LEDC_FREQ, 10); // 10-bit resolution
  ledcAttachPin(PWM_GPIO, LEDC_CHANNEL_0);
  pinMode(RPWM_GPIO, OUTPUT);
  pinMode(LPWM_GPIO, OUTPUT);
  digitalWrite(RPWM_GPIO, LOW);
  digitalWrite(LPWM_GPIO, LOW);
}

void motor_forward(uint32_t duty) {
  Serial.printf("[MOTOR] FORWARD duty=%d\n", duty);
  digitalWrite(RPWM_GPIO, HIGH);
  digitalWrite(LPWM_GPIO, LOW);
  ledcWrite(LEDC_CHANNEL_0, duty);
  motorRunning = true;
  currentDirection = MOTOR_FORWARD;
  motorStartMillis = millis();
  publishStatus(); // Publish immediately
}

void motor_backward(uint32_t duty) {
  Serial.printf("[MOTOR] BACKWARD duty=%d\n", duty);
  digitalWrite(RPWM_GPIO, LOW);
  digitalWrite(LPWM_GPIO, HIGH);
  ledcWrite(LEDC_CHANNEL_0, duty);
  motorRunning = true;
  currentDirection = MOTOR_BACKWARD;
  motorStartMillis = millis();
  publishStatus(); // Publish immediately
}

void motor_stop() {
  Serial.println("[MOTOR] STOP");
  digitalWrite(RPWM_GPIO, LOW);
  digitalWrite(LPWM_GPIO, LOW);
  ledcWrite(LEDC_CHANNEL_0, 0);
  motorRunning = false;
  currentDirection = MOTOR_STOPPED;
  publishStatus(); // Publish immediately
}

// Temperature sensor code removed

void readFloatSwitch() {
  // Đọc trạng thái hai float switch (INPUT_PULLUP): LOW = circuit closed = water present
  int highState = digitalRead(FLOAT_SWITCH_HIGH_PIN);
  int lowState = digitalRead(FLOAT_SWITCH_LOW_PIN);

  floatHighTriggered = (highState == LOW); // tank is full when HIGH float is pressed/closed
  floatLowTriggered = (lowState == LOW);   // minimum level present when LOW float is closed

  // overall waterLevelOK = true when at least low float is triggered
  waterLevelOK = floatLowTriggered;

  Serial.printf("Float HIGH: %s (raw %d), Float LOW: %s (raw %d)\n",
                floatHighTriggered ? "TRIGGERED" : "open",
                highState,
                floatLowTriggered ? "TRIGGERED" : "open",
                lowState);
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== ESP32-S3 Aquarium Monitor with WiFi ===");

  // Cấu hình chân float switches
  Serial.printf("Float HIGH pin: %d\n", FLOAT_SWITCH_HIGH_PIN);
  Serial.printf("Float LOW pin: %d\n", FLOAT_SWITCH_LOW_PIN);
  pinMode(FLOAT_SWITCH_HIGH_PIN, INPUT_PULLUP);
  pinMode(FLOAT_SWITCH_LOW_PIN, INPUT_PULLUP);

  // Init motor PWM
  pwm_init();

  // Temperature sensor removed

  // Khởi động WiFi và Web Server
  setupWiFi();
  // Web server removed per request
  
  // Đọc trạng thái ban đầu của float switch
  readFloatSwitch();

  // MQTT init
  mqttClient.setServer(mqtt_server, mqtt_port);
  mqttClient.setCallback(mqttCallback);
  if (WiFi.status() == WL_CONNECTED) mqttReconnect();

  Serial.println("Setup completed!");
}

void loop() {
  // Đọc float switches mỗi 2 giây
  static unsigned long lastRead = 0;
  if (millis() - lastRead > 2000) {
    readFloatSwitch();  // Đọc trạng thái các float switch
    lastRead = millis();
  }
  
  // Kiểm tra WiFi connection
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi disconnected, attempting to reconnect...");
    setupWiFi();
  }

  // Motor control logic (AUTO mode only):
  if (autoMode) {
    // If level below minimum -> start pump forward
    if (!floatLowTriggered && !motorRunning && reverseEndMillis == 0) {
      Serial.println("[AUTO] Water below minimum: starting pump forward...");
      motor_forward(currentDuty);
    }

    // If high float triggered -> run backward briefly to reduce level
    if (floatHighTriggered && reverseEndMillis == 0) {
      Serial.println("[AUTO] High float triggered: running pump backward briefly to reduce level");
      motor_backward(currentDuty);
      reverseEndMillis = millis() + 2000; // run backward for 2s
    }

    // If currently in reverse burst and time elapsed -> stop motor
    if (reverseEndMillis != 0 && millis() >= reverseEndMillis) {
      Serial.println("[AUTO] Reverse burst complete: stopping motor");
      motor_stop();
      reverseEndMillis = 0;
    }
    
    // Safety timeout for AUTO mode
    if (motorRunning && (millis() - motorStartMillis > MOTOR_MAX_RUN_MS)) {
      Serial.println("[AUTO] Motor safety timeout reached -> stopping motor");
      motor_stop();
    }
  }
  
  // MANUAL mode: Only respond to MQTT commands (handled in mqttCallback)
  // Safety timeout for MANUAL mode
  if (!autoMode && motorRunning && (millis() - motorStartMillis > MOTOR_MAX_RUN_MS)) {
    Serial.println("[MANUAL] Motor safety timeout reached -> stopping motor");
    motor_stop();
  }

  // MQTT client loop and reconnect
  if (WiFi.status() == WL_CONNECTED) {
    if (!mqttClient.connected()) mqttReconnect();
    mqttClient.loop();
    // read temperature periodically
    static unsigned long lastTempMillis = 0;
    if (millis() - lastTempMillis > TEMP_READ_INTERVAL) {
      readTemperature();
      lastTempMillis = millis();
    }

    if (millis() - lastStatusPublish > STATUS_PUBLISH_INTERVAL) {
      publishStatus();
      lastStatusPublish = millis();
    }
  }

  delay(100);
}
