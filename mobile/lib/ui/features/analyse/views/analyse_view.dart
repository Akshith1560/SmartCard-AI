import 'package:flutter/material.dart';
import '../view_models/analyse_view_model.dart';
import '../../../core/theme/smartcard_theme.dart';

class AnalyseView extends StatefulWidget {
  const AnalyseView({super.key, required this.viewModel});

  final AnalyseViewModel viewModel;

  @override
  State<AnalyseView> createState() => _AnalyseViewState();
}

class _AnalyseViewState extends State<AnalyseView> {
  final _amountCtrl = TextEditingController(text: '25000');
  final _merchantCtrl = TextEditingController(text: 'Amazon India');

  @override
  void dispose() {
    _amountCtrl.dispose();
    _merchantCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.viewModel,
      builder: (context, _) {
        return ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Smart Pay Optimiser',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _amountCtrl,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      decoration: const InputDecoration(labelText: 'Purchase Amount (₹)'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _merchantCtrl,
                      decoration: const InputDecoration(labelText: 'Merchant (e.g. Amazon India, Swiggy)'),
                    ),
                    const SizedBox(height: 14),
                    FilledButton.icon(
                      onPressed: widget.viewModel.isLoading
                          ? null
                          : () {
                              final amt = double.tryParse(_amountCtrl.text.trim()) ?? 1000.0;
                              widget.viewModel.runAnalysis(
                                amount: amt > 0 ? amt : 1000.0,
                                merchant: _merchantCtrl.text.trim(),
                              );
                            },
                      icon: const Icon(Icons.auto_awesome),
                      label: Text(widget.viewModel.isLoading ? 'Calculating...' : 'Find Smartest Way to Pay'),
                    ),
                  ],
                ),
              ),
            ),
            if (widget.viewModel.usedOfflineFallback)
              const Padding(
                padding: EdgeInsets.only(top: 10),
                child: Text(
                  'Offline preview shown because live FastAPI server is unreachable.',
                  style: TextStyle(fontSize: 12, color: SmartCardTheme.warningAmber),
                ),
              ),
            const SizedBox(height: 12),
            ...widget.viewModel.options.map((opt) => Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: ListTile(
                    title: Text(
                      '#${opt.rank} ${opt.railLabel}',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      'Payable ₹${opt.finalPayableAmount.toStringAsFixed(2)} • ${opt.confidenceLevel}\n${opt.explanation ?? opt.dataSource}',
                    ),
                    trailing: Text(
                      '+₹${opt.netBenefit.toStringAsFixed(2)}',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: SmartCardTheme.accentEmerald,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                  ),
                )),
          ],
        );
      },
    );
  }
}
