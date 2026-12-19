// A compressed lunar flyby in the same east/up/south coordinates as Flight.
// The Moon crosses the initial northbound glide path about 11 seconds in.
export const moon = {x:83000, y:328000, z:-136000, vx:-7730, radius:12800};

export function relativeMoon(s) {
  return {
    x:moon.x + moon.vx*s.elapsed - s.east,
    y:moon.y - s.alt,
    z:moon.z - s.south
  };
}

// Earliest intersection along a relative displacement, including tangencies.
// A swept test keeps even a fast, glancing pass from skipping the surface.
export function contactFraction(p,dx,dy,dz) {
  const c=p.x*p.x+p.y*p.y+p.z*p.z-moon.radius**2;
  if(c<=0)return 0;
  const b=p.x*dx+p.y*dy+p.z*dz;
  if(b>=0)return Infinity;
  const a=dx*dx+dy*dy+dz*dz;
  const disc=b*b-a*c;
  return disc<0?Infinity:c/(-b+Math.sqrt(disc));
}

export function moonApproach(s) {
  const p=relativeMoon(s);
  const range=Math.hypot(p.x,p.y,p.z)-moon.radius;
  const impact=contactFraction(p,moon.vx-s.vx,s.speed,-s.vz);
  return {range,impact};
}
