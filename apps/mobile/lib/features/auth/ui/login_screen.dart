import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api_client.dart';
import '../../../core/theme.dart';
import '../../../core/water.dart';
import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/session_controller.dart';

const _resendWait = 30;
const _codeLength = 6;
final _mobilePattern = RegExp(r'^[6-9]\d{9}$');

/// Mobile number, then the code sent to it.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _mobile = TextEditingController();
  final _code = TextEditingController();
  bool _codeStep = false;
  bool _busy = false;
  bool _resent = false;
  String? _error;
  Timer? _timer;
  int _wait = 0;

  @override
  void dispose() {
    _timer?.cancel();
    _mobile.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _resent = false;
      _error = null;
    });
    try {
      await action();
    } catch (error) {
      if (mounted) setState(() => _error = describeError(context, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _sendCode() {
    if (!_mobilePattern.hasMatch(_mobile.text)) {
      setState(() => _error = AppLocalizations.of(context).invalidMobile);
      return;
    }
    _run(() async {
      await ref.read(sessionProvider.notifier).sendCode(_mobile.text);
      if (!mounted) return;
      _code.clear();
      _startWait();
      setState(() {
        _resent = _codeStep;
        _codeStep = true;
      });
    });
  }

  void _verify() {
    if (_code.text.length != _codeLength) {
      setState(() => _error = AppLocalizations.of(context).invalidCode);
      return;
    }
    _run(() async {
      try {
        await ref
            .read(sessionProvider.notifier)
            .verify(_mobile.text, _code.text);
      } on ApiError {
        // A refused code is cleared, ready to be typed again. Without network
        // the digits stay, to be sent with the button.
        _code.clear();
        rethrow;
      }
    });
  }

  void _startWait() {
    _timer?.cancel();
    _wait = _resendWait;
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() => _wait--);
      if (_wait <= 0) timer.cancel();
    });
  }

  void _changeNumber() {
    _timer?.cancel();
    setState(() {
      _codeStep = false;
      _resent = false;
      _error = null;
    });
  }

  /// The last digit sends the code, so nobody has to find the button.
  void _codeChanged(String value) {
    if (_error != null) setState(() => _error = null);
    if (value.length == _codeLength) _verify();
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    return PopScope(
      canPop: !_codeStep,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _changeNumber();
      },
      child: Scaffold(
        // Quieter than the bar inside the farm: nothing is open yet.
        appBar: AppBar(
          backgroundColor: Aqua.page,
          foregroundColor: Aqua.ink,
          shape: const Border(),
          leading: _codeStep
              ? BackButton(onPressed: _busy ? null : _changeNumber)
              : null,
          actions: const [LanguageButton()],
        ),
        body: Stack(
          children: [
            const Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: 110,
              child: WaterMotion(colour: Aqua.bright, shrimp: true),
            ),
            SafeArea(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  Aqua.gutter,
                  8,
                  Aqua.gutter,
                  120,
                ),
                children: _codeStep ? _codeFields(text) : _mobileFields(text),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _title(String title, String detail) {
    final theme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: theme.headlineSmall),
        const SizedBox(height: 8),
        Text(detail, style: theme.bodyMedium?.copyWith(color: Aqua.soft)),
      ],
    );
  }

  List<Widget> _mobileFields(AppLocalizations text) => [
    const BrandLogo(),
    const SizedBox(height: 32),
    _title(text.signIn, text.signInHelp),
    const SizedBox(height: 24),
    TextField(
      key: const Key('mobile'),
      controller: _mobile,
      autofocus: true,
      keyboardType: TextInputType.phone,
      autofillHints: const [AutofillHints.telephoneNumberNational],
      inputFormatters: [
        FilteringTextInputFormatter.digitsOnly,
        LengthLimitingTextInputFormatter(10),
      ],
      decoration: InputDecoration(
        labelText: text.mobileNumber,
        prefixText: '+91 ',
      ),
      style: Theme.of(context).textTheme.titleLarge,
      onSubmitted: (_) => _sendCode(),
    ),
    ErrorText(_error),
    const SizedBox(height: 16),
    BusyButton(
      key: const Key('send'),
      label: text.sendCode,
      busy: _busy,
      onPressed: _sendCode,
    ),
    const SizedBox(height: 20),
    const Divider(),
    const SizedBox(height: 20),
    OutlinedButton.icon(
      key: const Key('demo'),
      style: OutlinedButton.styleFrom(minimumSize: const Size(48, 52)),
      onPressed: _busy
          ? null
          : () => ref.read(sessionProvider.notifier).startDemo(),
      icon: const Icon(Icons.science_outlined),
      label: Text(text.tryDemo),
    ),
  ];

  List<Widget> _codeFields(AppLocalizations text) {
    final theme = Theme.of(context).textTheme;
    final quiet = theme.titleSmall?.copyWith(color: Aqua.soft);
    return [
      _title(text.enterCodeTitle, text.codeSentTo('+91 ${_mobile.text}')),
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: TextButton(
          key: const Key('change-number'),
          style: TextButton.styleFrom(padding: EdgeInsets.zero),
          onPressed: _busy ? null : _changeNumber,
          child: Text(text.changeNumber),
        ),
      ),
      const SizedBox(height: 12),
      CodeBoxes(
        controller: _code,
        label: text.enterCode,
        wrong: _error != null,
        onChanged: _codeChanged,
        onSubmitted: _verify,
      ),
      ErrorText(_error),
      if (_busy || _resent)
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Semantics(
            liveRegion: true,
            child: Text(
              _busy ? text.checkingCode : text.newCodeSent,
              style: theme.titleSmall?.copyWith(color: Aqua.goodInk),
            ),
          ),
        ),
      const SizedBox(height: 16),
      BusyButton(
        key: const Key('verify'),
        label: text.signIn,
        busy: _busy,
        onPressed: _verify,
      ),
      const SizedBox(height: 8),
      TextButton(
        key: const Key('resend'),
        onPressed: _wait > 0 || _busy ? null : _sendCode,
        child: Text(_wait > 0 ? text.resendIn(_wait) : text.resendCode),
      ),
      const SizedBox(height: 12),
      Text(text.codeRules, style: quiet, textAlign: TextAlign.center),
    ];
  }
}

/// Six boxes over one field, so that typing, pasting and filling from a
/// message all behave as for any text field.
class CodeBoxes extends StatelessWidget {
  const CodeBoxes({
    super.key,
    required this.controller,
    required this.label,
    required this.wrong,
    required this.onChanged,
    required this.onSubmitted,
  });

  final TextEditingController controller;

  /// Read out by a screen reader; the boxes carry no words.
  final String label;
  final bool wrong;
  final ValueChanged<String> onChanged;
  final VoidCallback onSubmitted;

  @override
  Widget build(BuildContext context) {
    final error = Theme.of(context).colorScheme.error;
    return SizedBox(
      height: 64,
      child: Stack(
        children: [
          Positioned.fill(
            child: ExcludeSemantics(
              child: ValueListenableBuilder(
                valueListenable: controller,
                builder: (context, value, _) => Row(
                  children: [
                    for (var i = 0; i < _codeLength; i++) ...[
                      if (i > 0) const SizedBox(width: 8),
                      Expanded(
                        child: _box(
                          context,
                          i < value.text.length ? value.text[i] : '',
                          wrong
                              ? error
                              : i == value.text.length
                              ? Aqua.main
                              : Aqua.edge,
                          wrong || i == value.text.length ? 2 : 1,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
          Positioned.fill(
            child: Semantics(
              label: label,
              child: TextField(
                key: const Key('code'),
                controller: controller,
                autofocus: true,
                expands: true,
                maxLines: null,
                showCursor: false,
                keyboardType: TextInputType.number,
                autofillHints: const [AutofillHints.oneTimeCode],
                inputFormatters: [
                  FilteringTextInputFormatter.digitsOnly,
                  LengthLimitingTextInputFormatter(_codeLength),
                ],
                style: const TextStyle(color: Colors.transparent, fontSize: 1),
                decoration: const InputDecoration(
                  filled: false,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                ),
                onChanged: onChanged,
                onSubmitted: (_) => onSubmitted(),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _box(BuildContext context, String digit, Color edge, double width) =>
      Container(
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(Aqua.radius),
          border: Border.all(color: edge, width: width),
        ),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(digit, style: Theme.of(context).textTheme.headlineMedium),
        ),
      );
}
