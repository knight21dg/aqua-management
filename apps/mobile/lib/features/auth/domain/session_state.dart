class Company {
  const Company({
    required this.tenantId,
    required this.name,
    required this.role,
  });

  factory Company.fromJson(Map<String, dynamic> json) => Company(
    tenantId: json['tenantId'] as String,
    name: json['name'] as String,
    role: json['role'] as String,
  );

  final String tenantId;
  final String name;
  final String role;

  Map<String, dynamic> toJson() => {
    'tenantId': tenantId,
    'name': name,
    'role': role,
  };
}

/// A company asking this person to join.
class Invite {
  const Invite(this.id, this.company, this.role);

  factory Invite.fromJson(Map<String, dynamic> json) => Invite(
    json['id'] as String,
    json['company'] as String,
    json['role'] as String,
  );

  final String id;
  final String company;
  final String role;
}

sealed class SessionState {
  const SessionState();
}

class SessionLoading extends SessionState {
  const SessionLoading();
}

class SignedOut extends SessionState {
  const SignedOut();
}

class NeedsCompany extends SessionState {
  const NeedsCompany([this.invites = const []]);

  final List<Invite> invites;
}

class ChooseCompany extends SessionState {
  const ChooseCompany(this.companies, [this.invites = const []]);

  final List<Company> companies;
  final List<Invite> invites;
}

class Ready extends SessionState {
  const Ready({
    required this.userId,
    required this.company,
    required this.companies,
    this.name,
    this.mobile,
    this.offline = false,
  });

  final String userId;

  /// Null until the person gives it.
  final String? name;
  final String? mobile;
  final Company company;
  final List<Company> companies;

  /// True when the server could not be reached on opening.
  final bool offline;
}

/// ACC-09: a sample farm on the phone, with no account and no network.
class DemoSession extends SessionState {
  const DemoSession();
}

/// What pages show about the person who is signed in.
({String? name, String? mobile, String role}) personOf(SessionState state) =>
    switch (state) {
      Ready(:final name, :final mobile, :final company) => (
        name: name,
        mobile: mobile,
        role: company.role,
      ),
      _ => (name: null, mobile: null, role: 'owner'),
    };

/// Signed in, but nothing could be loaded and nothing is saved on the phone.
class LoadFailed extends SessionState {
  const LoadFailed();
}
