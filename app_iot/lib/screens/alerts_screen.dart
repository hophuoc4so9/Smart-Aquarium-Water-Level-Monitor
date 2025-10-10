import 'package:flutter/material.dart';
import '../widgets/alerts_panel.dart';
import '../models/alert.dart';
import 'package:intl/intl.dart'; 

class AlertsScreen extends StatelessWidget {
  const AlertsScreen({super.key});

  // Hàm lấy thời gian hiện tại dạng "HH:mm:ss"
  String _getCurrentTime() {
    return DateFormat('HH:mm:ss').format(DateTime.now());
  }

  @override
  Widget build(BuildContext context) {
    final alerts = [
      Alert(message: "pH quá cao", time: _getCurrentTime()),
      Alert(message: "Nhiệt độ cao", time: _getCurrentTime()),
      Alert(message: "Mực nước thấp", time: _getCurrentTime()),
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text("Cảnh báo"),
        backgroundColor: Colors.blue,
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: AlertsPanel(alerts: alerts),
      ),
    );
  }
}
