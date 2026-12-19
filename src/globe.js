import {Matrix3, Matrix4, Vector3} from 'three';

export const radius=1500000;

// Each band of equal height on a sphere covers the same area.
export function randomOrigin(random=Math.random){
  const longitude=(2*random()-1)*Math.PI;
  const latitude=Math.asin(2*random()-1);
  return {x:longitude*radius,z:-latitude*radius};
}

// Map east/up/south into the Earth texture's reference frame. Rotate
// along a great circle so crossing a pole never flips the entire view.
export function globeFrame(){
  const axis=new Vector3(),rotation=new Matrix4(),arc=new Matrix4();
  const matrix=new Matrix3();
  return (flight)=>{
    const {origin,east,south}=flight;
    rotation.makeRotationY(origin.x/radius);
    rotation.multiply(arc.makeRotationX(Math.PI/2+origin.z/radius));
    if(east||south){
      axis.set(south,0,-east).normalize();
      rotation.multiply(arc.makeRotationAxis(axis,Math.hypot(east,south)/radius));
    }
    return matrix.setFromMatrix4(rotation);
  };
}

export function coordinates(frame){
  // The second column points straight up from the location under the diver.
  const [,,,x,y,z]=frame.elements;
  const latitude=Math.atan2(y,Math.hypot(x,z));
  const longitude=Math.atan2(x,z);
  const degrees=a=>(Math.abs(a)*180/Math.PI).toFixed(2)+'°';
  return degrees(latitude)+(latitude<0?'S':'N')+'  '+degrees(longitude)+(longitude<0?'W':'E');
}

// The local flight plane uses the exponential map at the launch point.
// These two functions also map terrain samples and picked landmarks.
export function launchFrame(origin){
  return globeFrame()({origin,east:0,south:0});
}

export function directionAt(frame,east,south,out=new Vector3()){
  const d=Math.hypot(east,south);
  const k=d?Math.sin(d/radius)/d:1/radius;
  return out.set(east*k,Math.cos(d/radius),south*k).applyMatrix3(frame);
}

export function flightPoint(origin,normal){
  const p=normal.clone().applyMatrix3(launchFrame(origin).transpose());
  const length=Math.hypot(p.x,p.z);
  const k=length?radius*Math.atan2(length,p.y)/length:radius;
  return {x:origin.x+p.x*k,z:origin.z+p.z*k};
}
