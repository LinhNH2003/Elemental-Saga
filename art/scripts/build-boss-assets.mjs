// Prepare artist-authored bodies and clips for the Blender MCP finishing pass.
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { buildEnemy } from './build-enemy-assets.mjs';

const outputDirectory = path.join(os.tmpdir(), 'elemental-saga-boss-build');
const own = (names) => Object.fromEntries(Object.entries(names).map(([name, source]) => [name, ['', source]]));
const flying = own({ Idle:'CharacterArmature|Flying_Idle', Walk:'CharacterArmature|Fast_Flying', Attack:'CharacterArmature|Punch', Cast:'CharacterArmature|Headbutt', Hit:'CharacterArmature|HitReact', Stagger:'CharacterArmature|No', Phase:'CharacterArmature|Yes', Death:'CharacterArmature|Death' });
const monster = own({ Idle:'CharacterArmature|Idle', Walk:'CharacterArmature|Walk', Attack:'CharacterArmature|Punch', Cast:'CharacterArmature|Weapon', Hit:'CharacterArmature|HitReact', Stagger:'CharacterArmature|Duck', Phase:'CharacterArmature|Yes', Death:'CharacterArmature|Death' });
const large = {
  Idle:['Rig_Large_General.glb','Idle_A'], Walk:['Rig_Large_MovementBasic.glb','Walking_A'],
  Attack:['Rig_Large_CombatMelee.glb','Melee_Unarmed_Smash'], Cast:['Rig_Large_CombatMelee.glb','Melee_2H_Slam'],
  Hit:['Rig_Large_General.glb','Hit_A'], Stagger:['Rig_Large_General.glb','Hit_A'],
  Phase:['Rig_Large_General.glb','Idle_B'], Death:['Rig_Large_General.glb','Death_A'],
};
const medium = {
  Idle:['Rig_Medium_General.glb','Idle_A'], Walk:['Rig_Medium_MovementBasic.glb','Walking_A'],
  Attack:['Rig_Medium_CombatRanged.glb','Ranged_Magic_Shoot'], Cast:['Rig_Medium_CombatRanged.glb','Ranged_Magic_Spellcasting_Long'],
  Hit:['Rig_Medium_General.glb','Hit_A'], Stagger:['Rig_Medium_General.glb','Hit_B'],
  Phase:['Rig_Medium_CombatRanged.glb','Ranged_Magic_Summon'], Death:['Rig_Medium_General.glb','Death_A'],
};
const definitions = [
  { id:'boss_aetherion',source:'kaykit_4gtn_forgotten.glb',clips:large,height:3.7,element:'earth',floating:false },
  { id:'boss_sylvanus',source:'bosses/Mushroom_King.glb',clips:monster,height:3.8,element:'nature',floating:false },
  { id:'boss_ignis',source:'bosses/Demon.glb',clips:monster,height:3.7,element:'fire',floating:false },
  { id:'boss_leviatha',source:'bosses/Squidle.glb',clips:flying,height:3.5,element:'water',floating:true },
  { id:'boss_glacieris',source:'kaykit_frost_golem.glb',clips:large,height:3.8,element:'ice',floating:false },
  { id:'boss_voltaris',source:'bosses/Birb.glb',clips:own({Idle:'CharacterArmature|Idle',Walk:'CharacterArmature|Walk',Attack:'CharacterArmature|Bite_Front',Cast:'CharacterArmature|Yes',Hit:'CharacterArmature|HitRecieve',Stagger:'CharacterArmature|No',Phase:'CharacterArmature|Dance',Death:'CharacterArmature|Death'}),height:3.2,element:'lightning',floating:false },
  { id:'boss_zephyra',source:'bosses/Dragon.glb',clips:flying,height:3.4,element:'wind',floating:true },
  { id:'boss_terranos',source:'bosses/Goleling_Evolved.glb',clips:flying,height:3.5,element:'earth',floating:true },
  { id:'boss_solaris',source:'kaykit_paladin.glb',clips:medium,height:3.6,element:'light',floating:false },
  { id:'boss_umbrax',source:'kaykit_skel_mage.glb',clips:own({Idle:'Idle_Combat',Walk:'Walking_A',Attack:'Spellcast_Shoot',Cast:'Spellcast_Long',Hit:'Hit_A',Stagger:'Hit_B',Phase:'Spellcast_Summon',Death:'Death_A'}),height:3.7,element:'dark',floating:false },
  { id:'boss_chaos_prime',source:'bosses/Dragon_Evolved.glb',clips:flying,height:4,element:'dark',floating:true },
];
for (const def of definitions) buildEnemy({ ...def, completePose:true, outputDirectory, outputFile:def.id+'.glb' });
fs.writeFileSync(path.join(outputDirectory,'catalog.json'),JSON.stringify(definitions.map(({clips,...rest})=>rest),null,2));
console.log(`Prepared ${definitions.length} bosses for Blender MCP in ${outputDirectory}`);
