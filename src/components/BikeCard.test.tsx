// @vitest-environment happy-dom
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Credit } from './BikeCard';

// Lo exigen las licencias de Commons, y la foto puede no ser de esa generación.
it('acredita al autor y su licencia, y avisa si la foto sirve a varias fichas', () => {
  const { container } = render(
    <Credit
      bike={{
        id: 'x',
        brand: 'Yamaha',
        model: 'X',
        yearFrom: 2015,
        yearTo: 2018,
        fuel: 'gasoline',
        specs: {},
        photo: {
          file: 'x.webp',
          author: 'User:Ana',
          license: 'CC-BY-SA-4.0',
          isShared: true,
        },
      }}
    />,
  );
  expect(container.textContent).toBe(
    'Foto: Ana, CC BY-SA 4.0. Puede ser de otra generación o versión',
  );
});
