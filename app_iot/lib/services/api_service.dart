import 'package:http/http.dart' as http;
import 'dart:convert';
import 'config.dart';
import '../models/telemetry.dart';

/// API Service cho Smart Aquarium
/// Giao tiếp với backend Spring Boot qua REST API

class ApiService {
  /// Lấy dữ liệu telemetry mới nhất từ backend
  static Future<AquariumTelemetry> fetchLatestTelemetry() async {
    final response = await http.get(
      Uri.parse("${Config.baseUrl}/control/status/latest"),
    );

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return AquariumTelemetry.fromJson(data);
    } else {
      throw Exception("Không thể tải dữ liệu telemetry");
    }
  }

  /// Đổi mode AUTO <-> MANUAL
  static Future<void> setMode(String mode) async {
    final response = await http.post(
      Uri.parse("${Config.baseUrl}/control/mode?mode=$mode"),
    );

    if (response.statusCode != 200) {
      throw Exception("Không thể đổi mode");
    }
  }

  /// Điều khiển motor thủ công (FORWARD, BACKWARD, STOP)
  static Future<void> controlMotor(String command) async {
    final response = await http.post(
      Uri.parse("${Config.baseUrl}/control/motor?cmd=$command"),
    );

    if (response.statusCode != 200) {
      throw Exception("Không thể điều khiển motor");
    }
  }

  /// Lấy danh sách telemetry gần đây (cho biểu đồ)
  static Future<List<AquariumTelemetry>> fetchRecentTelemetry() async {
    final response = await http.get(
      Uri.parse("${Config.baseUrl}/telemetry/recent"),
    );

    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((json) => AquariumTelemetry.fromJson(json)).toList();
    } else {
      throw Exception("Không thể tải lịch sử telemetry");
    }
  }
}
