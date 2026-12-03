const str = "\n        Schema::dropIfExists('users');\n    "; // This has leading newline + spaces

const r1 = /dropIfExists\(.*?\)/;
console.log('String:', JSON.stringify(str));
console.log('r1.test():', r1.test(str));
console.log('r1.match():', str.match(r1));

// Remove leading newline + spaces
const trimmed = str.trim();
console.log('\nTrimmed:', JSON.stringify(trimmed));
console.log('r1.test(trimmed):', r1.test(trimmed));
console.log('r1.match(trimmed):', trimmed.match(r1));

// Replace newlines
const cleaned = str.replace(/[\n\r]/g, ' ');
console.log('\nCleaned:', JSON.stringify(cleaned));
console.log('r1.test(cleaned)::', r1.test(cleaned));