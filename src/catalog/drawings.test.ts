import { describe, expect, it } from 'vitest';
import { drawingFor } from './drawings';

describe('drawingFor', () => {
  it('dibuja la silueta del tipo de moto', () => {
    expect(drawingFor({ category: 'classic', fuel: 'gasoline' })).toBe(
      'naked.svg',
    );
  });

  it('sin tipo conocido no se inventa una silueta', () => {
    expect(drawingFor({ fuel: 'gasoline' })).toBe('covered.svg');
  });

  it('no dibuja motor ni escape a una eléctrica, salvo que sea scooter', () => {
    expect(drawingFor({ category: 'naked', fuel: 'electric' })).toBe(
      'covered.svg',
    );
    expect(drawingFor({ category: 'scooter', fuel: 'electric' })).toBe(
      'scooter.svg',
    );
  });
});
