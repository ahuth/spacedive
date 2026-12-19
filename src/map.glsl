// At the date line adjacent pixels can be a full turn apart in UV space.
// Use the shortest longitude difference when choosing the texture mip level.
vec4 mapSample(sampler2D atlas,vec2 uv){
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);
  dy.x-=round(dy.x);
  return textureGrad(atlas,uv,dx,dy);
}
