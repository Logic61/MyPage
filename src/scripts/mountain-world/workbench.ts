import * as THREE from 'three';
import { plateKey, readStudy, type Study } from './cabinet-maths';
import { drawPlate } from './study-plate';
import type { Furnishings,WorldUI } from './types';

/** The packed model and the procedural one register the same brass sphere
 * and inclined chart. Give the latter a separate destination before picking. */
export function setOutChart(furniture:Furnishings,ui:WorldUI,en:boolean) {
  const desk=furniture.interactions.find(i=>i.id==='projects');
  const board=desk?.meshes.find(o=>o.name==='ProjectChart'||o.name.startsWith('Framed star chart'));
  if(!desk||!board)return;
  board.updateWorldMatrix(true,true);
  desk.meshes=desk.meshes.filter(part=>part!==board);
  const position=new THREE.Box3().setFromObject(board,true).getCenter(new THREE.Vector3());
  const approach=desk.approach.clone();
  approach.x+=.26;approach.z=position.z;
  furniture.interactions.push({id:'chart',kind:'instrument',position,approach,meshes:[board],
    label:'在图板上演算',labelEn:'Try the mathematics',radius:2.56,activate:()=>ui.openCabinet('study')});
  // Edit the same canvas that supplied the ink. Its GLB texture is a clone
  // retaining the UV transform and the original texture's source.
  const labels=new Set<THREE.Texture>();
  board.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    for(const mat of Array.isArray(object.material)?object.material:[object.material]){
      const map=mat.map;
      if(map?.image instanceof HTMLCanvasElement&&map.image.width===768&&map.image.height===552)labels.add(map);
    }
  });
  function inscribe(state:Study) {
    for(const map of labels) {
      const ctx=map.image.getContext('2d');
      if(!ctx)continue;
      drawPlate(ctx,state,en);map.needsUpdate=true;
    }
  }
  try{if(localStorage.getItem(plateKey))inscribe(readStudy());}catch{}
  return inscribe;
}
