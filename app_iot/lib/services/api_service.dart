import 'package:http/http.dart' as http;
import 'dart:convert';
import 'config.dart';
import '../models/sensor_data.dart';

class ApiService {
  static Future<SensorData> fetchSensorData() async {
    final response = await http.get(Uri.parse("${Config.baseUrl}/sensors/latest"));

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return SensorData(
        waterLevel: data['waterLevel'] ?? 0,
        temperature: data['temperature'] ?? 0,
        pH: data['pH'] ?? 0,
      );
    } else {
      throw Exception("Không thể tải dữ liệu cảm biến");
    }
  }
}
