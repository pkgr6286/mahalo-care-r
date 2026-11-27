// Maintainer verification against an explicitly supplied authorized source checkout.
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import assert from "node:assert/strict";
const root=path.resolve(import.meta.dirname,".."),source=process.argv[2];
if(!source)throw Error("Supply the authorized product source directory.");
const read=p=>fs.readFileSync(p,"utf8"),parse=p=>ts.createSourceFile(p,read(p),99,true,4);
const body=p=>parse(p).statements.filter(n=>!ts.isImportDeclaration(n)).map(n=>n.getText()).join("\n");
let count=0;
for(const n of [3,4])for(const family of JSON.parse(read(path.join(root,`docs/references/chunk-${n}-ports.json`))))for(const m of family.modules){
 const original=path.join(source,"src/components/ui",path.basename(m.source));
 assert.equal(body(original),body(path.join(root,m.target)),m.target);count++;
}
for(const [name,ext] of [["use-mobile","tsx"],["use-toast","ts"]]){assert.equal(body(path.join(source,`src/hooks/${name}.${ext}`)),body(path.join(root,`src/hooks/${name}.tsx`)),name);count++;}
const catalog=JSON.parse(read(path.join(root,"docs/references/catalog.json")));
for(const family of catalog.filter(f=>f.kind==="product"&&f.slug!=="dialog")){
 const port=parse(path.join(root,family.modules[0].path));
 const original=family.slug==="brand-identity"?"src/components/brand.tsx":family.slug==="search-trigger"?"src/components/command-palette.tsx":["pagination","advanced-details","key-value"].includes(family.slug)?"src/components/list-tools.tsx":"src/components/kit.tsx";
 const sourceAst=parse(path.join(source,original));
 for(const statement of port.statements){
  if(ts.isImportDeclaration(statement))continue;
  if(family.slug==="confirm-action"&&ts.isTypeAliasDeclaration(statement))continue;
  const name=statement.name?.text??(ts.isVariableStatement(statement)?statement.declarationList.declarations[0].name.getText():null);
  if(!name)continue;
  const same=sourceAst.statements.find(n=>(n.name?.text??(ts.isVariableStatement(n)?n.declarationList.declarations[0].name.getText():null))===name);
  assert.ok(same,"Source declaration exists: "+name);assert.equal(statement.getText(),same.getText(),family.slug+":"+name);count++;
 }
}
assert.equal(body(path.join(source,"src/components/ui/dialog.tsx")),body(path.join(root,"src/components/ui/dialog.tsx")));count++;
const api=parse(path.join(source,"src/lib/api.ts")),err=api.statements.find(s=>s.name?.text==="errMsg");
assert.equal(err.getText(),parse(path.join(root,"src/lib/error-message.tsx")).statements[0].getText());count++;
console.log(`PASS: ${count} original module/declaration comparisons. Only imports, extraction and the documented equivalent private BtnVariant type alias differ.`);
