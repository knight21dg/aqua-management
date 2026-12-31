import '../data/repository.dart';

// Pond visits: which days a plan asks for, and what became of each. The website
// has the same rules in packages/farm-ts/src/visits.ts.

enum VisitState { done, today, missed, planned }

typedef VisitDay = ({
  String date,
  VisitState state,
  Map<String, dynamic>? done,
});

/// Every day a plan asks for, first to last.
List<String> visitDates(String startDate, int days, int every) {
  final start = DateTime.parse('${startDate}T00:00:00Z');
  return [
    for (var day = 0; day < days; day += every)
      dateOf(start.add(Duration(days: day))),
  ];
}

/// The days of a plan. Once it is closed, the days that were still ahead are
/// left out.
List<VisitDay> visitDays(Map<String, dynamic> plan, String today) {
  final done = {
    for (final d in plan['done'] as List)
      (d as Map)['date'] as String: d.cast<String, dynamic>(),
  };
  final closedOn = plan['closedOn'] as String?;
  return [
    for (final date in visitDates(
      plan['startDate'] as String,
      plan['days'] as int,
      plan['every'] as int,
    ))
      if (done[date] case final visit?)
        (date: date, state: VisitState.done, done: visit)
      else if (closedOn == null || date.compareTo(closedOn) < 0)
        (
          date: date,
          state: date.compareTo(today) < 0
              ? VisitState.missed
              : date == today && plan['status'] == 'open'
              ? VisitState.today
              : VisitState.planned,
          done: null,
        ),
  ];
}

/// All its days are over, so someone must say whether the problem is solved.
bool visitsOver(Map<String, dynamic> plan, String today) =>
    plan['status'] == 'open' &&
    visitDays(
      plan,
      today,
    ).every((d) => d.state == VisitState.done || d.state == VisitState.missed);

/// Plans that ask this person to visit today, and are not done yet.
List<Map<String, dynamic>> myVisitsToday(FarmRepository repo) => [
  for (final plan in repo.visits)
    if (repo.isMe(plan['personId'] as String) &&
        plan['status'] == 'open' &&
        visitDays(plan, repo.today).any((d) => d.state == VisitState.today))
      plan,
];

/// Plans someone must close or make longer. Only for those who plan visits.
List<Map<String, dynamic>> visitsToDecide(FarmRepository repo) => [
  if (repo.can('visit.manage'))
    for (final plan in repo.visits)
      if (visitsOver(plan, repo.today)) plan,
];
