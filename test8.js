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

// Simple includes tests
console.log('Contains dropIfExists:', downBody.includes('dropIfExists'));
console.log('Contains "Schema":', downBody.includes('Schema'));

// Let's get the actual character codes
console.log('\nCharacter codes:');
for (let i = 0; i < 20; i++) {
    console.log(`  [${i}]: '${downBody[i]}' = ${downBody.charCodeAt(i)}`);
}