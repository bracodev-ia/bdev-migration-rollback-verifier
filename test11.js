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

// Trim it
const trimmed = downBody.trim();
console.log('Trimmed:', JSON.stringify(trimmed));

// Try with trimmed
const r = /->dropIfExists\(['"](.+?)['"]/g;
console.log('On trimmed:', [...trimmed.matchAll(r)]);

// Let me check position 18 which is where d starts
console.log('\nPositions:');
for (let i = 0; i < 30; i++) {
    console.log(`  ${i}: '${downBody[i]}' = ${downBody.charCodeAt(i)}`);
}

// Maybe strip the newlines
const stripped = downBody.replace(/^\s+/gm, '');
console.log('\nStripped:', JSON.stringify(stripped));
console.log('Match stripped:', [...stripped.matchAll(r)]);