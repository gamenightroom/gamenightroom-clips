'use client';
import {useId,type SVGProps} from 'react';
import artwork from '@/lib/player-avatar-artwork.json';

/** The approved character family, with separate shadow, body and face layers. */
export default function PlayerCharacter({index,privateEyes=false,...props}:SVGProps<SVGSVGElement>&{index:number;privateEyes?:boolean}){
 const shape=artwork.shapes[Math.max(0,index)%artwork.shapes.length],id='player-character-'+useId().replace(/:/g,'');
 const face=artwork.faces[shape.expression as keyof typeof artwork.faces];
 return <svg {...props} className={`player-character ${props.className??''}`} viewBox="0 0 160 190" aria-hidden="true" focusable="false">
  <defs><radialGradient id={id} cx=".3" cy=".2" r=".9"><stop stopColor={shape.light}/><stop offset=".53" stopColor={shape.color}/><stop offset="1" stopColor={shape.deep}/></radialGradient></defs>
  <g data-layer="shadow"><ellipse cx="80" cy="177" rx="48" ry="9" fill={shape.color} opacity=".16"/></g>
  <g data-layer="body"><path d={shape.path} fill={`url(#${id})`}/></g>
  <g data-layer="face" transform={`translate(0 ${shape.faceY})`} fill={artwork.navy} color={artwork.navy}>
   <g dangerouslySetInnerHTML={{__html:privateEyes?artwork.faces['private-closed']:face}}/>
  </g>
 </svg>;
}
