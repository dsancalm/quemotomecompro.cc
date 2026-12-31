import { WHEEL } from '~/bike/scale';

interface Props {
  wheelbase: number;
  seat: number | undefined;
}

/**
 * Medidas de una moto cuya foto no sirve para la escala: la distancia entre los ejes y la altura del asiento,
 * con sus cotas. No tiene forma de moto, para que no se confunda con ella.
 */
export default function Elevation({ wheelbase, seat = 0 }: Props) {
  const ground = Math.max(seat, WHEEL * 2);
  const axle = ground - WHEEL;
  const front = wheelbase + WHEEL;
  // El asiento queda entre los ejes, algo más cerca de la rueda trasera.
  const saddle = WHEEL + wheelbase * 0.4;
  return (
    <svg
      viewBox={`0 0 ${wheelbase + WHEEL * 2} ${ground}`}
      aria-hidden="true"
      className="elevation"
    >
      {[WHEEL, front].map((x) => (
        <g key={x}>
          <circle cx={x} cy={axle} r={WHEEL - 4} />
          <circle cx={x} cy={axle} r={WHEEL - 90} />
        </g>
      ))}
      <path
        d={`M${WHEEL} ${axle}H${front}M${WHEEL} ${axle - 60}v120M${front} ${axle - 60}v120`}
      />
      {seat > 0 && (
        <>
          <path d={`M${saddle} ${ground - seat}V${ground}m-60 0h120`} />
          <path
            className="saddle"
            d={`M${saddle - 330} ${ground - seat}h660v70h-660z`}
          />
        </>
      )}
    </svg>
  );
}
