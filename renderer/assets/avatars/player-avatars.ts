/** Cosmetic character choices. Player IDs, roster order and game scores are separate. */
export const PLAYER_AVATARS=[
 {id:'pink-circle',label:'Pink circle',color:'#FE6DA4'},
 {id:'yellow-square',label:'Yellow square',color:'#FEC84C'},
 {id:'mint-triangle',label:'Mint triangle',color:'#44E5BC'},
 {id:'blue-diamond',label:'Blue diamond',color:'#49A0FF'},
 {id:'yellow-star',label:'Yellow star',color:'#FFD04B'},
 {id:'purple-hexagon',label:'Purple hexagon',color:'#B267F3'},
 {id:'coral-pentagon',label:'Coral pentagon',color:'#FB6388'},
 {id:'sky-capsule',label:'Sky capsule',color:'#5DBCF2'},
 {id:'pink-heart',label:'Pink heart',color:'#FB527E'},
 {id:'green-clover',label:'Green clover',color:'#4CDE91'},
 {id:'orange-rectangle',label:'Orange rectangle',color:'#FFAD58'},
 {id:'purple-dome',label:'Purple dome',color:'#AF69F3'},
] as const;
export type AvatarId=typeof PLAYER_AVATARS[number]['id'];
export type AvatarChoice={avatarId?:AvatarId};
/** Call inside the existing room transaction (or the local serialized queue). */
export function firstFreeAvatar(players:({id:string;active?:boolean;left?:boolean}&AvatarChoice)[],exceptId?:string):AvatarId{
 const taken=new Set(players.filter(p=>p.id!==exceptId&&p.active!==false&&!p.left).map(p=>p.avatarId));
 const free=PLAYER_AVATARS.find(p=>!taken.has(p.id));
 if(!free)throw Error('All twelve avatars are taken.');
 return free.id;
}
export function assignUniqueAvatars<T extends {id:string;active?:boolean;left?:boolean}&AvatarChoice>(players:T[],repairCollisions=true):T[]{
 const seen=new Set<AvatarId>();
 // Keep valid first owners before assigning missing choices.
 const result=players.map(p=>({...p}));
 for(const p of result){if(p.active===false||p.left)continue;if(isAvatarId(p.avatarId)&&(!seen.has(p.avatarId)||!repairCollisions))seen.add(p.avatarId);else delete p.avatarId;}
 for(const p of result){if(p.active===false||p.left||isAvatarId(p.avatarId))continue;p.avatarId=PLAYER_AVATARS.find(a=>!seen.has(a.id))?.id;if(!p.avatarId)throw Error('All twelve avatars are taken.');seen.add(p.avatarId);}
 return result;
}
export function claimAvatar<T extends {id:string;active?:boolean;left?:boolean}&AvatarChoice>(players:T[],id:string,requested:AvatarId){
 const owner=players.find(p=>p.id!==id&&p.active!==false&&!p.left&&p.avatarId===requested);
 const avatarId=owner?firstFreeAvatar(players,id):requested;
 return {avatarId,taken:!!owner,message:owner?'Taken, pick another':undefined};
}
export function isAvatarId(value:unknown):value is AvatarId{return typeof value==='string'&&PLAYER_AVATARS.some(avatar=>avatar.id===value)}
export function playerCharacter(index:number,choice?:unknown){
 const chosen=isAvatarId(choice)?PLAYER_AVATARS.findIndex(avatar=>avatar.id===choice):-1;
 const stable=Number.isFinite(index)?Math.max(0,Math.floor(index)):0;
 return {index:chosen<0?stable%PLAYER_AVATARS.length:chosen,...PLAYER_AVATARS[chosen<0?stable%PLAYER_AVATARS.length:chosen]};
}
/** Add public artwork metadata to a view, never to the engine's player objects. */
export function withPlayerAvatars<T extends {id:string}>(players:T[],members:{id:string;avatarId?:unknown}[]):(T&AvatarChoice)[]{
 return players.map(player=>{const choice=members.find(member=>member.id===player.id)?.avatarId;return isAvatarId(choice)?{...player,avatarId:choice}:player});
}
