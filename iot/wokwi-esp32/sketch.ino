/*
  Autonexis ESP32/Wokwi telemetry simulator.

  This sketch represents the IoT layer in the monitoring architecture:
  ESP32/Wokwi -> MQTT broker -> Go backend MQTT consumer -> PostgreSQL.

  Wokwi can connect to public or otherwise reachable MQTT brokers over WiFi.
  A local Docker broker on "localhost" is normally not reachable from Wokwi.
*/

#include <WiFi.h>
#include <PubSubClient.h>

const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASSWORD = "";

// For Wokwi demo mode, use a public or otherwise reachable broker.
// For local Docker validation, use backend README instructions with mosquitto_pub.
const char* MQTT_SERVER = "broker.hivemq.com";
const int MQTT_PORT = 1883;
const char* MQTT_CLIENT_ID = "autonexis-wokwi-esp32-demo";

const char* DEVICE_UID = "esp32-demo-001";
const char* MQTT_TOPIC = "autonexis/devices/esp32-demo-001/telemetry";

const unsigned long PUBLISH_INTERVAL_MS = 5000;

WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

unsigned long lastPublishAt = 0;
unsigned long messageCounter = 0;

void setup() {
  Serial.begin(115200);
  delay(200);

  Serial.println("Autonexis ESP32 telemetry simulator starting...");
  connectWiFi();

  mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
  connectMQTT();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (!mqttClient.connected()) {
    connectMQTT();
  }

  mqttClient.loop();

  unsigned long now = millis();
  if (now - lastPublishAt >= PUBLISH_INTERVAL_MS) {
    lastPublishAt = now;
    publishTelemetry();
  }
}

void connectWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("WiFi connected, IP address: ");
  Serial.println(WiFi.localIP());
}

void connectMQTT() {
  while (!mqttClient.connected()) {
    Serial.print("Connecting to MQTT broker ");
    Serial.print(MQTT_SERVER);
    Serial.print(":");
    Serial.print(MQTT_PORT);
    Serial.print(" ... ");

    String clientId = String(MQTT_CLIENT_ID) + "-" + String(random(0xffff), HEX);
    if (mqttClient.connect(clientId.c_str())) {
      Serial.println("connected");
    } else {
      Serial.print("failed, rc=");
      Serial.print(mqttClient.state());
      Serial.println("; retrying in 2 seconds");
      delay(2000);
    }
  }
}

void publishTelemetry() {
  messageCounter++;

  float engineTemperature = 88.0 + (messageCounter % 8) * 1.9;
  float batteryVoltage = 13.8 - (messageCounter % 5) * 0.08;
  float vibrationLevel = 1.2 + (messageCounter % 7) * 0.23;
  int rpm = 2100 + (messageCounter % 6) * 180;
  float speed = 55.0 + (messageCounter % 9) * 3.5;
  float fuelLevel = 70.0 - (messageCounter % 20) * 0.6;

  char measuredAt[32];
  buildMeasuredAt(measuredAt, sizeof(measuredAt), messageCounter);

  char payload[384];
  snprintf(
    payload,
    sizeof(payload),
    "{\"measured_at\":\"%s\",\"engine_temperature\":%.1f,\"battery_voltage\":%.1f,\"vibration_level\":%.1f,\"rpm\":%d,\"speed\":%.1f,\"fuel_level\":%.1f}",
    measuredAt,
    engineTemperature,
    batteryVoltage,
    vibrationLevel,
    rpm,
    speed,
    fuelLevel
  );

  bool published = mqttClient.publish(MQTT_TOPIC, payload);

  Serial.print("Device UID: ");
  Serial.println(DEVICE_UID);
  Serial.print("Topic: ");
  Serial.println(MQTT_TOPIC);
  Serial.print("Payload: ");
  Serial.println(payload);
  Serial.print("Publish result: ");
  Serial.println(published ? "success" : "failed");
  Serial.println();
}

void buildMeasuredAt(char* buffer, size_t bufferSize, unsigned long counter) {
  unsigned long seconds = (counter * PUBLISH_INTERVAL_MS) / 1000;
  unsigned long totalSeconds = 14UL * 3600UL + 30UL * 60UL + seconds;
  unsigned int hour = (totalSeconds / 3600UL) % 24UL;
  unsigned int minute = (totalSeconds / 60UL) % 60UL;
  unsigned int second = totalSeconds % 60UL;

  // Fixed demonstration date keeps the payload readable for diploma defense.
  snprintf(buffer, bufferSize, "2026-06-15T%02u:%02u:%02u+03:00", hour, minute, second);
}
