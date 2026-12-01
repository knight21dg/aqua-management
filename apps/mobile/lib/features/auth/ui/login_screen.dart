import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/session_controller.dart';

const _resendWait = 30;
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
      setState(() => _codeStep = true);
    });
  }

  void _verify() {
    if (_code.text.length != 6) {
      setState(() => _error = AppLocalizations.of(context).invalidCode);
      return;
    }
    _run(
      () => ref.read(sessionProvider.notifier).verify(_mobile.text, _code.text),
    );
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
      _error = null;
    });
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
        appBar: AppBar(
          title: Text(text.appTitle),
          actions: const [LanguageButton()],
        ),
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(24),
            children: _codeStep ? _codeFields(text) : _mobileFields(text),
          ),
        ),
      ),
    );
  }

  List<Widget> _mobileFields(AppLocalizations text) => [
    Text(text.signIn, style: Theme.of(context).textTheme.headlineSmall),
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
      style: Theme.of(context).textTheme.headlineSmall,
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
    const SizedBox(height: 24),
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

  List<Widget> _codeFields(AppLocalizations text) => [
    Text(
      text.codeSentTo('+91 ${_mobile.text}'),
      style: Theme.of(context).textTheme.titleMedium,
    ),
    const SizedBox(height: 24),
    TextField(
      key: const Key('code'),
      controller: _code,
      autofocus: true,
      keyboardType: TextInputType.number,
      autofillHints: const [AutofillHints.oneTimeCode],
      inputFormatters: [
        FilteringTextInputFormatter.digitsOnly,
        LengthLimitingTextInputFormatter(6),
      ],
      decoration: InputDecoration(labelText: text.enterCode),
      style: Theme.of(context).textTheme.headlineSmall,
      onSubmitted: (_) => _verify(),
    ),
    ErrorText(_error),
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
    TextButton(
      key: const Key('change-number'),
      onPressed: _busy ? null : _changeNumber,
      child: Text(text.changeNumber),
    ),
  ];
}
