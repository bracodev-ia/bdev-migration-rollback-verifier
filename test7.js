const fs = require('fs');
const content = fs.readFileSync('/tmp/migration-tests/valid_migration.php', 'utf-8');

function extractMethodBody(content, methodName) {
    const methodPattern = new RegExp(`public\\s+function\\s+${methodName}\\s*\\(\\s*\\)\\s*\\{`);
    const match = methodPattern.exec(content);
    if (!match) return null;
    
    let braceCount = 1;
    let pos = match.index + match[0].length;
    
    while (pos < content.length && braceCount > 0) {
        if (content[pos] === '{') braceCount++;
        else if (content[pos] === '}') braceCount--;
        pos++;
    }
    
    return content.substring(match.index + match[0].length, pos - 1);
}

const downBody = extractMethodBody(content, 'down');
console.log('DOWN BODY RAW:', JSON.stringify(downBody));
console.log();

// Test different regex patterns
const patterns = [
    '/->dropIfExists/',
    '/->drop/',
    '/users/',
    '/Schema/',
    '/Schema::drop/',
    /Schema\.drop/
];

patterns.forEach((regex, i) => {
    console.log(`Pattern ${i}:`, regex, '=> test:', regex.test(downBody));
});

// Let's try escaping differently
console.log('\n--- Tests with escaped dots ---');
const r1 = /Schema::dropIfExists/;
console.log('Schema::dropIfExists:', r1.test(downBody));

const r2 = /Schema::drop/;
console.log('Schema::drop:', r2.test(downBody));

// Try includes which is simpler
console.log('\n--- Contains tests ---');
console.log('Contains dropIfExists:', downBody.includes('dropIfExists'));
console.log('Contains drop:', downBody.includes('drop'));
console.log('Contains Schema:', downBody.includes('Schema'));