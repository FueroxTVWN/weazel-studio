const [maj,min,rev]=JSON.parse((await import('fs')).readFileSync('app/package.json')).version.split('.').map(Number);
import * as R from 'resedit'; import fs from 'fs';
const f='out/app/Weazel Studio.exe', exe=R.NtExecutable.from(fs.readFileSync(f),{ignoreCert:true}), res=R.NtExecutableResource.from(exe);
const ico=R.Data.IconFile.from(fs.readFileSync('icon.ico')), g=R.Resource.IconGroupEntry.fromEntries(res.entries);
for(const x of g) R.Resource.IconGroupEntry.replaceIconsForResource(res.entries,x.id,x.lang,ico.icons.map(i=>i.data));
const v=R.Resource.VersionInfo.fromEntries(res.entries)[0]; v.setFileVersion(maj,min,rev,0,1033); v.setProductVersion(maj,min,rev,0,1033);
v.setStringValues({lang:1033,codepage:1200},{ProductName:'Weazel Studio',FileDescription:'Weazel Studio',CompanyName:'',LegalCopyright:'',OriginalFilename:'Weazel Studio.exe',InternalName:'Weazel Studio'}); v.outputToResourceEntries(res.entries);
res.outputResource(exe); fs.writeFileSync(f,Buffer.from(exe.generate())); console.log('icone ok',g.length);
