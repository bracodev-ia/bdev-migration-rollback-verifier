const str = "\n        Schema::dropIfExists('users');\n    ";

const r1 = /->dropIfExists\(['"](.+?)['"]/g;
console.log('Original:', r1.source);
console.log('Match:', str.match(r1));

const r2 = /->dropIfExists\('.+?'\)/g;
console.log('\nSingle quotes only:', r2.source);
console.log('Match:', str.match(r2));

const r3 = /->dropIfExists\(.'(.+?).'/;
console.log('\nUsing . any:', r3.source);
console.log('Match:', str.match(r3));

const r4 = /->dropIfExists\(([^)]+)\)/;
console.log('\nSimple parens:', r4.source);
console.log('Match:', str.match(r4));