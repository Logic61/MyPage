import test from 'node:test';
import assert from 'node:assert/strict';
import { readableMath, formatInlineMath } from '../src/utils/readable-math.ts';

test('readableMath converts negated and standard relations without losing symbols', () => {
  assert.equal(readableMath('\\not \\approx'), '≉');
  assert.equal(readableMath('\\not\\approx'), '≉');
  assert.equal(readableMath('\\napprox'), '≉');
  assert.equal(readableMath('A\\approx B'), 'A ≈ B');
  assert.equal(readableMath('M \\neq M^T'), 'M ≠ M^T');
  assert.equal(readableMath('x \\not \\in f(x)'), 'x ∉ f(x)');
  assert.equal(readableMath('a \\ge b'), 'a ≥ b');
  assert.equal(readableMath('a \\leq b'), 'a ≤ b');
});

test('readableMath converts common sets, greek letters, wrappers and fractions', () => {
  assert.equal(readableMath('\\mathbb{Q}[x]'), 'ℚ[x]');
  assert.equal(readableMath('\\Phi_p(x)'), 'Φ_p(x)');
  assert.equal(readableMath('\\text{ch } K \\neq 2'), 'ch K ≠ 2');
  assert.equal(readableMath('\\varepsilon-A'), 'ε-A');
  assert.equal(readableMath('U \\otimes V'), 'U ⊗ V');
  assert.equal(readableMath('\\frac{a}{b}'), 'a/b');
  assert.equal(readableMath('\\frac{\\sin(ax)}{x}'), '(sin(ax))/x');
  assert.equal(readableMath('真空球形鸡'), '真空球形鸡');
  assert.equal(readableMath('\\mathrm{d}x'), 'dx');
});

test('formatInlineMath preserves surrounding prose and readable formulas', () => {
  assert.equal(
    formatInlineMath('they are said to be equipotent, denoted as $A\\approx B$.'),
    'they are said to be equipotent, denoted as A ≈ B.',
  );
  assert.equal(
    formatInlineMath('N $\\not \\approx$ R'),
    'N ≉ R',
  );
  assert.equal(
    formatInlineMath('A $\\not \\approx$ P(A)'),
    'A ≉ P(A)',
  );
});
