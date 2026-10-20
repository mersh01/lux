import 'package:flutter_test/flutter_test.dart';
import 'package:lux_customer/main.dart';

void main() {
  testWidgets('Lux app boots', (tester) async {
    await tester.pumpWidget(const LuxCustomerApp(baseUrl: 'http://127.0.0.1:3000'));
    expect(find.byType(LuxCustomerApp), findsOneWidget);
  });
}
