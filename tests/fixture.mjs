import {readFile} from 'node:fs/promises';

export const label=(pt,en=pt)=>({pt,en});
export async function example() {
  const {files}=JSON.parse(await readFile('content/corrida-espacial/package.json','utf8'));
  const subject={title:label('Teste de extensão','Extension test'),body:label('Dados sintéticos.','Synthetic data.'),sources:['fonte']};
  return {narrative:{
    version:1,id:'fixture-temporaria',title:subject.title,summary:subject.body,scope:subject.body,cover:'capa',
    themes:[label('Teste','Test')],regions:[label('Teste','Test')],
    categories:[{id:'teste',title:label('Teste','Test')}],
    periods:[{id:'p',title:label('Período','Period'),start:-10,end:10}],
    sources:[{id:'fonte',title:'Fixture',publisher:'Historia tests',url:'https://example.com/'}],
    resources:[{id:'capa',title:subject.title,description:subject.body,kind:'diagram',creator:'Fixture',credit:'Fixture',license:'Fixture',sources:subject.sources,file:files[0].name}],
    events:[
      {id:'d1',...subject,start:{year:-4,month:2,day:28},end:{year:-3},approximate:true,category:'teste',certainty:'estimate'},
      {id:'d2',...subject,start:{year:-4,month:2,day:28},category:'teste',certainty:'documented'},
      {id:'d3',...subject,start:{year:1},category:'teste',certainty:'documented',places:['l1']}
    ],
    places:[{id:'l1',title:label('Ponto','Point'),coordinate:[0,0],sources:subject.sources}],
    territories:[
      {id:'t1',...subject,boundary:'approximate',start:-10,end:-2,geometry:[[[0,0],[2,1],[3,0]]]},
      {id:'t2',...subject,boundary:'documented',start:1,end:9,geometry:[[[0,0],[4,1],[5,0]]]},
      {id:'t3',...subject,boundary:'contemporary',start:10,end:10,geometry:[[[0,0],[6,1],[7,0]]]}
    ]
  },files:[files[0]]};
}
