import { BOSS_MODEL_ASSETS } from '../../src/content/bossAssets.ts';

/** Sample the final GLBs in Three.js, including skinning and game-scale transforms. */
export async function sampleBossGrounding(qa) {
  await qa.lineup();
  const curves={}, report=[];
  for (const [id,rig] of qa.engine.dungeonEnemyRigs) {
    const bossId=id.replace('qa_','');
    if (BOSS_MODEL_ASSETS[bossId].floating) continue;
    const animator=rig.bossRig.visualAnimator,model=rig.bodyGroup.children[0],baseY=model.userData.restY;
    if(!Number.isFinite(baseY))throw new Error('Reload the QA page before sampling the current assetLoader');
    curves[bossId]={};
    for(const [name,action] of Object.entries(animator.actions)) {
      animator.mixer.stopAllAction();
      action.reset().setEffectiveWeight(1).setEffectiveTimeScale(0).play();action.enabled=true;
      const duration=action.getClip().duration, samples=[];
      let worst=0;
      const steps=Math.max(2,Math.ceil(duration*120));
      for(let i=0;i<=steps;i++) {
        const t=duration*i/steps;
        action.time=Math.min(t,duration-.00001);animator.mixer.update(0);model.position.y=baseY;rig.root.updateMatrixWorld(true);
        let floor=Infinity;
        model.traverse(o=>{
          if(!o.isMesh || /Trident|_Crest_|^Mushroom\d/.test(o.name))return;
          if(o.isSkinnedMesh)o.computeBoundingBox();else o.geometry.computeBoundingBox();
          const box=(o.isSkinnedMesh?o.boundingBox:o.geometry.boundingBox).clone().applyMatrix4(o.matrixWorld);
          floor=Math.min(floor,box.min.y);
        });
        const offset=Math.max(0,-floor);
        if(!Number.isFinite(offset))throw new Error(`Invalid skin bounds: ${bossId}/${name}`);
        worst=Math.max(worst,offset);samples.push([+t.toFixed(5),+offset.toFixed(5)]);
      }
      curves[bossId][name]=samples;
      report.push({id:bossId,clip:name,duration,worstPenetration:worst});
    }
    animator.mixer.stopAllAction();animator.actions.Idle.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    animator.mixer.update(0);model.position.y=baseY;
  }
  return {curves,report};
}

export function validateBossGrounding(qa) {
  const report=[];
  for(const [id,rig] of qa.engine.dungeonEnemyRigs) {
    if(BOSS_MODEL_ASSETS[id.replace('qa_','')].floating)continue;
    const a=rig.bossRig.visualAnimator,model=rig.bodyGroup.children[0];
    for(const [clip,action] of Object.entries(a.actions)) {
      a.mixer.stopAllAction();action.reset().setEffectiveWeight(1).setEffectiveTimeScale(0).play();
      const duration=action.getClip().duration,steps=Math.ceil(duration*60);let min=Infinity;
      for(let i=0;i<=steps;i++) {
        action.time=Math.min(duration*i/steps,duration-.00001);a.mixer.update(0);a.ground();rig.root.updateMatrixWorld(true);
        model.traverse(o=>{if(!o.isMesh || /Trident|_Crest_|^Mushroom\d/.test(o.name))return;
          if(o.isSkinnedMesh)o.computeBoundingBox();else o.geometry.computeBoundingBox();
          min=Math.min(min,(o.isSkinnedMesh?o.boundingBox:o.geometry.boundingBox).clone().applyMatrix4(o.matrixWorld).min.y);
        });
      }
      report.push({id:id.replace('qa_',''),clip,minY:min});
    }
  }
  return report;
}
