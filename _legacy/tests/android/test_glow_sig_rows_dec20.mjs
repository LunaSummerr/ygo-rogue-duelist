// Dec 20: activation glow option A (white-yellow) and two-row signature cards when a character has more than 4.
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('./web/mobile.css',import.meta.url),'utf8');
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}};
ok(/--act-glow:#fff0b8/.test(css),'white-yellow glow colour');
// The 2-step blink is now the act-dim class (act-glow-blink.js) instead of a box-shadow animation (perf, Dec 25).
ok(/\.duel \.zone\.selectable[^{]*\{[^}]*0 0 38px 10px/.test(css),'option A rim on selectable zones');
ok(/\.act-dim \.duel \.zone\.selectable[^{]*\{[^}]*0 0 15px 3px/.test(css),'option A softer blink state');
ok(/compatibility-mode \.duel :is\([^)]*\)[^{]*\{animation:none!important/.test(css),'still glow in Compatibility Mode');
ok(/\.signature-cards\.two-rows\{display:grid/.test(css),'two-row grid');
for(const f of ['mobile.js','draft-character-select.js','tag-ui.js']){
  const s=readFileSync(new URL('./web/'+f,import.meta.url),'utf8');
  ok(/class="signature-cards\$\{[^}]*\.length>4\?' two-rows':''\}" style="--sig-cols:\$\{Math\.ceil\(/.test(s),'two rows in '+f);
}
console.log('glow + signature rows dec20: ok');
