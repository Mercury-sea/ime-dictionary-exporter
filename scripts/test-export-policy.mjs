import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const dir=await mkdtemp(join(tmpdir(),'lexicon-export-'));
try{
 const outfile=join(dir,'export-policy.test.mjs');
 await build({entryPoints:[new URL('../tests/export-policy.test.ts',import.meta.url).pathname],outfile,bundle:true,platform:'node',format:'esm'});
 execFileSync(process.execPath,['--test',outfile],{stdio:'inherit'});
}finally{await rm(dir,{recursive:true,force:true});}
