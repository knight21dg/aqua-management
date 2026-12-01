/// Units a farmer may type pond sizes in. The server stores square metres.
enum AreaUnit {
  acre(4046.86),
  cent(40.4686),
  squareMetre(1);

  const AreaUnit(this.squareMetres);

  final double squareMetres;
}

const minPondM2 = 1.0;
const maxPondM2 = 1000000.0;

/// Square metres to two places, or null if the text is not a usable pond size.
double? parseArea(String input, AreaUnit unit) {
  final value = double.tryParse(input.trim().replaceAll(',', '.'));
  if (value == null || !value.isFinite) return null;
  final m2 = (value * unit.squareMetres * 100).round() / 100;
  return m2 >= minPondM2 && m2 <= maxPondM2 ? m2 : null;
}

double toAcres(double m2) => m2 / AreaUnit.acre.squareMetres;
