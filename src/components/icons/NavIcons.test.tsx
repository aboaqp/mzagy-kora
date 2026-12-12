import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CheckIcon } from './CheckIcon';
import { ExternalLinkIcon } from './ExternalLinkIcon';
import { InfoIcon } from './InfoIcon';
import { MoonIcon } from './MoonIcon';
import { NavIcon, type NavDestinationId } from './NavIcon';
import { ShieldIcon } from './ShieldIcon';
import { SunIcon } from './SunIcon';

const destinations: readonly NavDestinationId[] = [
  'dashboard',
  'teams',
  'planner',
  'compare',
  'explore',
];

describe('Nav icons', () => {
  for (const id of destinations) {
    it(`${id} renders a decorative currentColor SVG on the shared 24px grid`, () => {
      const { container } = render(<NavIcon id={id} />);
      const svg = container.querySelector('svg');

      expect(svg).not.toBeNull();
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('fill', 'none');
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      expect(svg).toHaveAttribute('stroke-width', '1.8');
      expect(svg).toHaveAttribute('stroke-linecap', 'round');
      expect(svg).toHaveAttribute('stroke-linejoin', 'round');
      expect(svg).toHaveClass('h-5', 'w-5', 'shrink-0');
    });
  }

  it('gives each destination a distinct drawing', () => {
    const drawings = destinations.map((id) => {
      const { container } = render(<NavIcon id={id} />);
      return container.querySelector('svg')?.innerHTML ?? '';
    });

    expect(new Set(drawings).size).toBe(destinations.length);
  });

  it('keeps secondary strokes on currentColor when duotone is off', () => {
    for (const id of destinations) {
      const { container } = render(<NavIcon id={id} />);
      expect(
        container.querySelector('.stroke-neon-a-deep, .stroke-neon-b-deep'),
        id,
      ).toBeNull();
    }
  });

  for (const id of destinations) {
    it(`${id} uses a deep neon secondary stroke when duotone is on`, () => {
      const { container } = render(<NavIcon id={id} duotone />);
      const expectedClass =
        id === 'teams' || id === 'compare' ? '.stroke-neon-b-deep' : '.stroke-neon-a-deep';

      expect(container.querySelector(`svg ${expectedClass}`), id).not.toBeNull();
    });
  }

  for (const [name, Icon] of [
    ['sun', SunIcon],
    ['moon', MoonIcon],
    ['check', CheckIcon],
    ['shield', ShieldIcon],
    ['info', InfoIcon],
    ['external-link', ExternalLinkIcon],
  ] as const) {
    it(`${name} renders a decorative currentColor SVG on the shared 24px grid`, () => {
      const { container } = render(<Icon />);
      const svg = container.querySelector('svg');

      expect(svg).not.toBeNull();
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('stroke', 'currentColor');
      expect(svg).toHaveAttribute('stroke-width', '1.8');
      expect(svg).toHaveClass('h-5', 'w-5', 'shrink-0');
    });
  }

  it('replaces the default size when a className is supplied', () => {
    const { container } = render(<NavIcon id="dashboard" className="h-6 w-6" />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveClass('h-6', 'w-6');
    expect(svg).not.toHaveClass('h-5');
  });
});
